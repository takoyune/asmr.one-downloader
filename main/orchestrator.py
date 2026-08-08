from __future__ import annotations
import re
import sys
import shutil
import asyncio
import logging
import aiofiles
import yarl
from pathlib import Path
from datetime import datetime
from typing import List, Any, Tuple, Optional
import contextlib

from main.progress import ProgressReporter

from main.constants import CHUNK_SIZE
from main.models import WorkMetadata, TrackItem, SessionStats
from main.config import ConfigManager
from main.db import LibraryVault
from main.network import NetworkKernel
from main.audio import AudioProcessor


class Orchestrator:
    """Orchestrates download operations and file management."""
    def __init__(self, kernel: NetworkKernel, config: ConfigManager, db: LibraryVault):
        self.kernel = kernel
        self.config = config
        self.db = db
        self.stats = SessionStats()
        self.sem = asyncio.Semaphore(config.max_concurrent)
        self.logs: List[str] = []  # UI logs

        self.active_streams = 0

    @contextlib.asynccontextmanager
    async def stream_context(self):
        """Context manager to track active streams for fair bandwidth shaping."""
        self.active_streams += 1
        try:
            yield
        finally:
            self.active_streams -= 1

    def _get_active_bandwidth_limit(self) -> float:
        """Calculate effective bandwidth limit considering schedule."""
        if not getattr(self.config, 'throttle_enabled', False):
            return self.config.bandwidth_limit_mbps
            
        hours = getattr(self.config, 'throttle_active_hours', "09:00-18:00")
        try:
            start_str, end_str = hours.split("-")
            start_h, start_m = map(int, start_str.split(":"))
            end_h, end_m = map(int, end_str.split(":"))
            now_dt = datetime.now()
            now_time = now_dt.time()
            from datetime import time as dtime
            start_t = dtime(start_h, start_m)
            end_t = dtime(end_h, end_m)
            
            if start_t <= end_t:
                is_active = start_t <= now_time <= end_t
            else: # overnight schedule e.g. 22:00-06:00
                is_active = now_time >= start_t or now_time <= end_t
                
            if is_active:
                return getattr(self.config, 'throttle_limit_mbps', 2.0)
        except Exception:
            pass
            
        return self.config.bandwidth_limit_mbps

    async def _consume_bandwidth(self, chunk_size: int) -> None:
        """Global fair-share bandwidth throttler."""
        effective_mbps = self._get_active_bandwidth_limit()
        limit_bytes_per_sec = effective_mbps * 1024 * 1024
        if limit_bytes_per_sec <= 0:
            return

        # Fair queueing: divide total available bandwidth evenly among active streams.
        # Sleeping based on the chunk size guarantees we only consume our fair share.
        active = max(1, self.active_streams)
        per_stream_limit = limit_bytes_per_sec / active
        
        sleep_time = chunk_size / per_stream_limit
        if sleep_time > 0:
            await asyncio.sleep(sleep_time)

    def log_ui(self, msg: str) -> None:
        """Add a log message to UI display."""
        timestamp = datetime.now().strftime('%H:%M:%S')
        self.logs.append(f"[{timestamp}] {msg}")
        if len(self.logs) > 10:
            self.logs.pop(0)

    @staticmethod
    def sanitize(name: str) -> str:
        """Sanitize filename by removing invalid characters."""
        name = re.sub(r'[<>:"/\\|?*]', '_', name)
        name = re.sub(r'[\x00-\x1f]', '', name)
        return name.strip()[:200]

    def get_save_path(self, meta: WorkMetadata) -> Path:
        """Generate save path for a work based on template."""
        ctx = {
            "rj_id": meta.rj_id,
            "title": self.sanitize(meta.title),
            "circle": self.sanitize(meta.circle),
            "year": meta.release_date[:4] if meta.release_date else ""
        }
        
        try:
            folder = self.config.dir_template.format(**ctx)
        except KeyError:
            folder = f"{meta.rj_id} {self.sanitize(meta.title)}"
        
        return self.config.output_dir / folder

    def categorize_path(self, root: Path, filename: str, ftype: str) -> Path:
        """Categorize file into appropriate subdirectory."""
        if not self.config.sort_files:
            return root / filename
            
        ext = Path(filename).suffix.lower()
        
        if ftype == 'audio' or ext in ['.mp3', '.wav', '.flac', '.m4a', '.ogg', '.srt', '.vtt', '.lrc']:
            return root / "Audio" / filename
        elif ftype == 'image' or ext in ['.jpg', '.jpeg', '.png', '.webp', '.gif']:
            return root / "Images" / filename
        elif ftype == 'text' or ext in ['.txt', '.pdf', '.doc', '.docx']:
            return root / "Text" / filename
        else:
            return root / "Other" / filename

    def parse_hierarchy(self, data: List[dict], root_path: Path, 
                       base_path: Path, level: int = 0) -> List[TrackItem]:
        """Parse hierarchical track data into TrackItem objects."""
        items = []
        
        for node in data:
            title = self.sanitize(node.get("title", "Unknown"))
            
            if node.get("type") == "folder":
                folder_item = TrackItem(
                    id="dir",
                    title=title,
                    type="folder",
                    url="",
                    size=0,
                    save_path=root_path / title,
                    level=level
                )
                children = node.get("children", [])
                folder_item.children = self.parse_hierarchy(
                    children, 
                    root_path / title, 
                    base_path, 
                    level + 1
                )
                items.append(folder_item)
                
            elif "mediaDownloadUrl" in node:
                if self.config.sort_files:
                    save_path = self.categorize_path(base_path, title, node.get("type", "file"))
                else:
                    save_path = root_path / title
                
                raw_url = node["mediaDownloadUrl"]
                
                track = TrackItem(
                    id=node.get("id", ""),
                    title=title,
                    type=node.get("type", "file"),
                    url=yarl.URL(raw_url, encoded=True),
                    size=node.get("size", 0),
                    save_path=save_path,
                    level=level
                )
                items.append(track)
                
        # Deduplicate identical files (by stem) using format_priority
        if self.config.format_priority:
            deduped = []
            file_groups = {}
            for item in items:
                if item.type == "folder":
                    deduped.append(item)
                else:
                    stem = Path(item.title).stem
                    file_groups.setdefault(stem, []).append(item)
            
            for stem, group in file_groups.items():
                if len(group) == 1:
                    deduped.append(group[0])
                else:
                    # Sort group by priority. If extension not in priority list, treat as lowest priority
                    def get_priority(it: TrackItem) -> int:
                        ext = Path(it.title).suffix.lstrip('.').lower()
                        try:
                            return self.config.format_priority.index(ext)
                        except ValueError:
                            return 999
                    group.sort(key=get_priority)
                    deduped.append(group[0])
                    
            items = deduped

        return items

    async def download_file(self, track: TrackItem, meta: WorkMetadata, 
                           prog: ProgressReporter, main_task: Any, cover: Path) -> None:
        """Download a single file with individual progress tracking."""
        path = track.save_path
        logging.debug(f"[{meta.rj_id}] Starting download loop for {track.title} -> {path}")
        
        # Add an individual progress task for this specific file
        file_task = prog.add_task(f"[cyan]Downloading: {track.title[:30]}[/cyan]", total=track.size)

        # Ensure parent directory exists before applying Windows \\?\ long path prefix
        try:
            path.parent.mkdir(parents=True, exist_ok=True)
        except OSError as e:
            self.log_ui(f"[red]Failed to create directory: {e}[/red]")
            logging.exception(f"Failed to create directory {path.parent} for {track.title}")
            self.stats.failed += 1
            self.stats.failures.append((track.title, f"Directory error: {e}"))
            return

        # Use prefix \\?\ on Windows for paths > 250 chars
        if sys.platform == "win32" and len(str(path.absolute())) > 250:
            path = Path("\\\\?\\" + str(path.resolve()))
            
        tmp_path = Path(str(path) + ".tmp")

        for attempt in range(20):
            try:
                db_state = self.db.file_state_get(meta.rj_id, str(path))
                if db_state and db_state['status'] == 'completed' and path.exists():
                    if attempt == 0:
                        self.stats.skipped += 1
                        logging.debug(f"[{meta.rj_id}] File {track.title} already completed in DB and exists on disk. Skipping.")
                    prog.remove_task(file_task)
                    return

                # If the final file exists and is the correct size, we're done
                if path.exists() and path.stat().st_size == track.size:
                    if attempt == 0:
                        self.stats.skipped += 1
                    prog.remove_task(file_task)
                    return

                existing_size = tmp_path.stat().st_size if tmp_path.exists() else 0
                
                if existing_size > track.size:
                    existing_size = 0
                    tmp_path.unlink()

                headers = {"Range": f"bytes={existing_size}-"} if existing_size else {}
                if existing_size:
                    logging.debug(f"[{meta.rj_id}] Resuming {track.title} from byte {existing_size}")
                    prog.update_task(file_task, completed=existing_size)
                
                threshold_bytes = getattr(self.config, 'segmented_download_threshold_mb', 50) * 1024 * 1024
                use_segmented = track.size >= threshold_bytes and track.size > 0
                
                if use_segmented:
                    logging.debug(f"[{meta.rj_id}] Using segmented chunk downloading for {track.title} ({track.size} bytes)")
                    await self._download_segmented(track, meta, prog, main_task, file_task, tmp_path)
                else:
                    async with self.sem:
                        async with await self.kernel.stream(track.url, headers) as resp:
                            if resp.status == 416:
                                # Range not satisfiable, start over
                                existing_size = 0
                                headers = {}
                                if tmp_path.exists():
                                    tmp_path.unlink()
                                # It will retry on the next attempt loop iteration
                                raise Exception("HTTP 416 Range Not Satisfiable")
                                
                            if resp.status not in [200, 206]:
                                if attempt == 19:
                                    self.stats.failed += 1
                                    reason = f"HTTP {resp.status}"
                                    self.stats.failures.append((track.title, reason))
                                    msg = f"Failed: {track.title} ({reason}) - URL: {track.url}"
                                    self.log_ui(f"[red]{msg}[/red]")
                                    logging.error(msg)
                                # Bug 3 Fix: Backoff delay for non-2xx/206 status codes
                                await asyncio.sleep(min(2 ** attempt, 10))
                                continue
                            
                            mode = "ab" if resp.status == 206 else "wb"
                            async with aiofiles.open(tmp_path, mode) as f:
                                async with self.stream_context():
                                    async for chunk in resp.content.iter_chunked(CHUNK_SIZE):
                                        await self._consume_bandwidth(len(chunk))
                                        await f.write(chunk)
                                        prog.update_task(main_task, advance=len(chunk))
                                        prog.update_task(file_task, advance=len(chunk))
                                        self.stats.bytes_downloaded += len(chunk)
                
                # Verify download completed successfully
                if tmp_path.exists():
                    actual_size = tmp_path.stat().st_size
                    if track.size > 0 and actual_size != track.size:
                        raise Exception(
                            f"File size mismatch. Expected {track.size}, got {actual_size}"
                        )
                    # Rename .tmp -> final path (track.size == 0 means server didn't report size)
                    if path.exists():
                        path.unlink()
                    try:
                        tmp_path.rename(path)
                    except OSError:
                        # Cross-device or locked file fallback
                        shutil.move(str(tmp_path), str(path))
                    logging.debug(f"[{meta.rj_id}] Successfully downloaded {track.title}")
                else:
                    raise Exception(f"Temp file missing after download for {track.title}")
                
                if self.config.tag_audio and track.type == 'audio':
                    await asyncio.to_thread(AudioProcessor.apply_tags, path, meta, cover)
                
                # Automatically extract archive if configured
                self._extract_and_flatten_archive(path)
                
                # Bug 2 Fix: Auto-transcoding block has been moved out of the per-track loop
                
                self.db.file_state_update(meta.rj_id, str(path), track.size, track.size, 'completed')
                self.stats.success += 1
                prog.remove_task(file_task)
                return
                
            except Exception as e:
                logging.warning(f"Attempt {attempt+1}/20 failed for {track.title}: {e}")
                if attempt == 19:
                    self.stats.failed += 1
                    reason = f"{type(e).__name__}: {e}"
                    self.stats.failures.append((track.title, reason))
                    msg = f"Failed: {track.title} ({type(e).__name__})"
                    self.log_ui(f"[red]{msg}[/red]")
                    prog.remove_task(file_task)
                    return
                await asyncio.sleep(1)

    async def _download_segmented(self, track: TrackItem, meta: WorkMetadata,
                                  prog: ProgressReporter, main_task: Any,
                                  file_task: Any, tmp_path: Path) -> None:
        """Download large file using parallel range-request segments."""
        num_chunks = max(1, getattr(self.config, 'segmented_download_chunks', 4))
        total_size = track.size
        chunk_size = total_size // num_chunks
        
        ranges = []
        for i in range(num_chunks):
            start = i * chunk_size
            end = (start + chunk_size - 1) if i < num_chunks - 1 else (total_size - 1)
            ranges.append((i, start, end))
            
        part_paths = [Path(str(tmp_path) + f".part{i}") for i in range(num_chunks)]
        
        async def download_part(part_index: int, start_byte: int, end_byte: int) -> None:
            part_path = part_paths[part_index]
            part_target_size = (end_byte - start_byte + 1)
            
            existing_part_size = part_path.stat().st_size if part_path.exists() else 0
            if existing_part_size > part_target_size:
                existing_part_size = 0
                part_path.unlink()
                
            if existing_part_size == part_target_size:
                prog.update_task(file_task, advance=existing_part_size)
                prog.update_task(main_task, advance=existing_part_size)
                return

            current_start = start_byte + existing_part_size
            headers = {"Range": f"bytes={current_start}-{end_byte}"}
            if existing_part_size > 0:
                prog.update_task(file_task, advance=existing_part_size)
                prog.update_task(main_task, advance=existing_part_size)
                
            async with self.sem:
                async with await self.kernel.stream(track.url, headers) as resp:
                    if resp.status not in (200, 206):
                        raise Exception(f"Segment {part_index} HTTP error {resp.status}")
                        
                    mode = "ab" if existing_part_size > 0 else "wb"
                    async with aiofiles.open(part_path, mode) as f:
                        async with self.stream_context():
                            async for chunk in resp.content.iter_chunked(CHUNK_SIZE):
                                await self._consume_bandwidth(len(chunk))
                                await f.write(chunk)
                                prog.update_task(main_task, advance=len(chunk))
                                prog.update_task(file_task, advance=len(chunk))
                                self.stats.bytes_downloaded += len(chunk)

        # Bug 4 Fix: Collect results to handle exceptions without abandoning tasks
        tasks = [asyncio.create_task(download_part(i, s, e)) for i, s, e in ranges]
        results = await asyncio.gather(*tasks, return_exceptions=True)
        errors = [r for r in results if isinstance(r, Exception)]
        if errors:
            for t in tasks:
                if not t.done():
                    t.cancel()
            await asyncio.gather(*tasks, return_exceptions=True)
            
            # Rollback: Clean up any partial files so they don't leak disk space
            for part_path in part_paths:
                try:
                    if part_path.exists():
                        part_path.unlink()
                except Exception:
                    pass
                    
            raise errors[0]
        
        # Merge parts into tmp_path
        async with aiofiles.open(tmp_path, "wb") as outfile:
            for part_path in part_paths:
                if part_path.exists():
                    async with aiofiles.open(part_path, "rb") as infile:
                        while True:
                            data = await infile.read(64 * 1024)
                            if not data:
                                break
                            await outfile.write(data)
                    try:
                        part_path.unlink()
                    except Exception:
                        pass

    def _extract_and_flatten_archive(self, file_path: Path) -> None:
        """Extract ZIP, RAR, or 7Z archive and flatten nested root directory if applicable."""
        if not getattr(self.config, 'auto_extract_archives', True):
            return
            
        ext = file_path.suffix.lower()
        if ext not in ('.zip', '.rar', '.7z'):
            return

        out_dir = file_path.parent / file_path.stem
        try:
            out_dir.mkdir(parents=True, exist_ok=True)
            self.log_ui(f"[cyan]Extracting {file_path.name}...[/cyan]")
            
            if ext == '.zip':
                import zipfile
                with zipfile.ZipFile(file_path, 'r') as zf:
                    zf.extractall(out_dir)
            elif ext == '.rar':
                try:
                    import rarfile
                    with rarfile.RarFile(file_path, 'r') as rf:
                        rf.extractall(out_dir)
                except ImportError:
                    self.log_ui("[yellow]rarfile library not installed. Skipping .rar extraction.[/yellow]")
                    return
            elif ext == '.7z':
                try:
                    import py7zr
                    with py7zr.SevenZipFile(file_path, mode='r') as sz:
                        sz.extractall(path=out_dir)
                except ImportError:
                    self.log_ui("[yellow]py7zr library not installed. Skipping .7z extraction.[/yellow]")
                    return
                    
            self.log_ui(f"[green]Extracted {file_path.name} successfully![/green]")
            
            # Subfolder flattening logic: if out_dir contains only 1 folder and no files, move contents up
            sub_items = list(out_dir.iterdir())
            if len(sub_items) == 1 and sub_items[0].is_dir():
                single_subfolder = sub_items[0]
                for item in single_subfolder.iterdir():
                    shutil.move(str(item), str(out_dir / item.name))
                single_subfolder.rmdir()
                logging.debug(f"Flattened nested folder {single_subfolder} into {out_dir}")
                
        except Exception as e:
            logging.error(f"Archive extraction failed for {file_path}: {e}")
            self.log_ui(f"[yellow]Archive extraction failed: {e}[/yellow]")
            
            # Rollback: Remove the partially extracted directory
            try:
                if out_dir.exists():
                    shutil.rmtree(out_dir)
                    self.log_ui(f"[dim]Rolled back: Deleted incomplete extraction folder {out_dir.name}[/dim]")
            except Exception as cleanup_err:
                logging.error(f"Failed to cleanup directory after extraction error: {cleanup_err}")

    @staticmethod
    def _natural_sort_key(path: Path) -> Tuple:
        """Key for natural sort: splits path into (text, number) chunks so track2 < track10."""
        parts = []
        # Sort by each path component (folder then filename) to preserve subfolder structure
        for segment in list(path.parts[:-1]) + [path.stem]:
            for chunk in re.split(r'(\d+)', segment):
                parts.append((0, int(chunk)) if chunk.isdigit() else (1, chunk.lower()))
        return tuple(parts)

    def generate_m3u_playlist(self, root_path: Path, meta: WorkMetadata) -> 'Optional[Path]':
        """Generate an enhanced .m3u playlist file for all audio tracks in the folder.
        
        Returns the playlist Path if created, None otherwise.
        """
        if not getattr(self.config, 'create_playlist', True) or not root_path.exists():
            return None

        audio_exts = {'.mp3', '.flac', '.wav', '.m4a', '.ogg', '.opus', '.aac'}
        audio_files = []

        for file_path in root_path.rglob('*'):
            if not file_path.is_file():
                continue
            if file_path.suffix.lower() not in audio_exts:
                continue
            if file_path.name.endswith('.tmp'):
                continue
            try:
                rel_path = file_path.relative_to(root_path)
                audio_files.append(rel_path)
            except ValueError:
                pass

        if not audio_files:
            return None

        # Natural sort: track2.mp3 before track10.mp3, preserving folder structure
        audio_files.sort(key=self._natural_sort_key)

        # Name the playlist after the work so it's identifiable in any file browser
        safe_title = self.sanitize(meta.title)[:60].strip()
        playlist_name = f"{meta.rj_id} - {safe_title}.m3u"
        playlist_path = root_path / playlist_name

        # Build display name: strip leading track numbers/padding for cleaner labels
        def display_name(p: Path) -> str:
            stem = p.stem
            # Remove leading "01 ", "01. ", "01 - " style prefixes
            stem = re.sub(r'^\d+[\s._\-]+', '', stem).strip()
            return stem if stem else p.stem

        cv_str = ', '.join(meta.cv) if meta.cv else 'Unknown'

        try:
            with open(playlist_path, 'w', encoding='utf-8-sig') as f:
                # Extended M3U header with work metadata
                f.write('#EXTM3U\n')
                f.write(f'#PLAYLIST:{meta.rj_id} - {safe_title}\n')
                f.write(f'#EXTART:{cv_str}\n')
                f.write(f'#EXTALB:{safe_title}\n')
                f.write(f'# Circle: {meta.circle}\n')
                f.write(f'# Tracks: {len(audio_files)}\n')
                f.write('\n')
                for rel_p in audio_files:
                    label = display_name(rel_p)
                    f.write(f'#EXTINF:-1,{label}\n')
                    # Use forward slashes for cross-platform compatibility
                    f.write(f'{rel_p.as_posix()}\n')
            logging.debug(f'Generated playlist for {meta.rj_id} at {playlist_path}')
            return playlist_path
        except Exception as e:
            logging.warning(f'Failed to create playlist for {meta.rj_id}: {e}')
            return None
