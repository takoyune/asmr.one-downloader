from __future__ import annotations
import re
import sys
import time
import random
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
from main.aria2_engine import Aria2Engine


class _PermanentHttpError(Exception):
    """Non-retryable upstream HTTP status error (e.g., 403/404/410)."""
    def __init__(self, status: int) -> None:
        self.status = status
        super().__init__(f"HTTP {status}")


class _RateLimitError(Exception):
    """Upstream HTTP 429 rate-limit response carrying optional Retry-After delay."""
    def __init__(self, retry_after: Optional[float] = None, detail: str = "HTTP 429") -> None:
        self.retry_after = retry_after
        super().__init__(detail)


def _parse_retry_after(header_value: Optional[str]) -> Optional[float]:
    if not header_value:
        return None
    try:
        seconds = float(header_value.strip())
    except (TypeError, ValueError):
        return None
    return max(2.0, min(seconds, 120.0))


def _cleanup_incomplete_part(part_path: Path, expected_size: int) -> None:
    try:
        if part_path.exists() and part_path.stat().st_size != expected_size:
            part_path.unlink()
    except OSError:
        pass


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
        self.aria2 = Aria2Engine(config)
        self._rate_limit_until: float = 0.0
        self._aria2_cooldown_until: float = 0.0
        self._rate_limit_streak: int = 0

    @staticmethod
    def _is_aria2_rate_limit(err: Exception) -> bool:
        msg = str(err).lower()
        return "429" in msg or "too many requests" in msg or "code 22" in msg

    def _register_rate_limit(
        self,
        retry_after: Optional[float] = None,
        *,
        from_aria2: bool = False,
    ) -> float:
        self._rate_limit_streak += 1
        backoff = min(5.0 * (2 ** min(self._rate_limit_streak - 1, 4)), 60.0)
        delay = float(retry_after) if retry_after is not None else backoff + random.uniform(0.25, 1.5)
        now = time.monotonic()
        self._rate_limit_until = max(self._rate_limit_until, now + delay)
        # Cool down multi-connection bursts (aria2/segmented) so concurrent workers recover cleanly.
        self._aria2_cooldown_until = max(self._aria2_cooldown_until, now + max(delay, 60.0))
        return delay

    async def _wait_rate_limit_cooldown(self) -> None:
        remaining = self._rate_limit_until - time.monotonic()
        if remaining > 0:
            await asyncio.sleep(remaining)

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
        """Generate save path for a work based on template, constrained inside output_dir."""
        ctx = {
            "rj_id": meta.rj_id,
            "title": self.sanitize(meta.title),
            "circle": self.sanitize(meta.circle),
            "year": meta.release_date[:4] if meta.release_date else ""
        }
        
        try:
            folder = self.config.dir_template.format(**ctx)
        except (KeyError, ValueError, IndexError):
            folder = f"{meta.rj_id} {self.sanitize(meta.title)}"

        folder_clean = self.sanitize(folder.replace("..", "_")) or f"{meta.rj_id} {self.sanitize(meta.title)}"
        out_root = Path(self.config.output_dir)
        candidate = out_root / folder_clean
        try:
            root_resolved = out_root.resolve()
            cand_resolved = candidate.resolve()
            if cand_resolved == root_resolved or root_resolved not in cand_resolved.parents:
                return out_root / f"{meta.rj_id} {self.sanitize(meta.title)}"
        except OSError:
            pass
        return candidate

    def categorize_path(self, root: Path, filename: str, ftype: str, rel_parent: Optional[Path] = None) -> Path:
        """Categorize file into appropriate subdirectory while preserving relative subfolders."""
        sub = (rel_parent / filename) if (rel_parent and str(rel_parent) != ".") else Path(filename)
        if not self.config.sort_files:
            return root / sub
            
        ext = Path(filename).suffix.lower()
        
        if ftype == 'audio' or ext in ['.mp3', '.wav', '.flac', '.m4a', '.ogg', '.opus', '.aac', '.srt', '.vtt', '.lrc']:
            return root / "Audio" / sub
        elif ftype == 'image' or ext in ['.jpg', '.jpeg', '.png', '.webp', '.gif']:
            return root / "Images" / sub
        elif ftype == 'text' or ext in ['.txt', '.pdf', '.doc', '.docx']:
            return root / "Text" / sub
        else:
            return root / "Other" / sub

    _DEDUP_AUDIO_EXTS = {"wav", "flac", "mp3", "m4a", "ogg", "opus", "aac"}
    _LANG_FOLDER_TOKENS = {
        "ja-jp": ("ja", "jp", "jpn", "japanese", "日本語", "日文", "原版"),
        "en-us": ("en", "eng", "english", "英語", "英文"),
        "zh-cn": ("zh-cn", "chs", "sc", "simplified", "简体", "简中", "中文", "汉化"),
        "zh-tw": ("zh-tw", "cht", "tc", "traditional", "繁體", "繁中"),
        "ko-kr": ("ko", "kor", "korean", "한국어", "韓語", "韩语"),
    }

    @staticmethod
    def _matches_lang_token(tok: str, lowered: str) -> bool:
        if tok.isascii():
            return bool(re.search(rf"(?<![a-z0-9]){re.escape(tok)}(?![a-z0-9])", lowered))
        return tok in lowered

    def _language_folder_rank(self, title: str) -> int:
        prio_list = getattr(self.config, "audio_language_priority", None) or []
        if not prio_list:
            return 0
        lowered = title.lower()
        for idx, lang_code in enumerate(prio_list):
            code = str(lang_code).lower().strip()
            tokens = self._LANG_FOLDER_TOKENS.get(code, (code,))
            if any(self._matches_lang_token(tok, lowered) for tok in tokens):
                return idx - len(prio_list)
        return 0

    def parse_hierarchy(self, data: List[dict], root_path: Path, 
                       base_path: Path, level: int = 0,
                       deduplicate: bool = True) -> List[TrackItem]:
        """Parse hierarchical track data into TrackItem objects."""
        items = []
        
        for node in data:
            title = self.sanitize(node.get("title", "Unknown"))
            
            if node.get("type") == "folder":
                folder_save_path = root_path / title
                try:
                    rel_id = folder_save_path.relative_to(base_path).as_posix()
                except ValueError:
                    rel_id = f"{level}:{title}"
                folder_item = TrackItem(
                    id=f"dir:{rel_id}",
                    title=title,
                    type="folder",
                    url="",
                    size=0,
                    save_path=folder_save_path,
                    level=level
                )
                children = node.get("children", [])
                folder_item.children = self.parse_hierarchy(
                    children, 
                    folder_save_path, 
                    base_path, 
                    level + 1,
                    deduplicate=deduplicate,
                )
                items.append(folder_item)
                
            elif "mediaDownloadUrl" in node:
                if self.config.sort_files:
                    try:
                        rel_parent = root_path.relative_to(base_path)
                    except ValueError:
                        rel_parent = None
                    save_path = self.categorize_path(base_path, title, node.get("type", "file"), rel_parent)
                else:
                    save_path = root_path / title
                
                raw_url = node["mediaDownloadUrl"]
                
                track = TrackItem(
                    id=node.get("id") or node.get("hash") or f"file:{level}:{title}",
                    title=title,
                    type=node.get("type", "file"),
                    url=yarl.URL(raw_url, encoded=True),
                    size=node.get("size", 0),
                    save_path=save_path,
                    level=level
                )
                items.append(track)

        if getattr(self.config, "audio_language_priority", None):
            items.sort(key=lambda it: self._language_folder_rank(it.title) if it.type == "folder" else 0)
                
        # Deduplicate competing audio formats (by stem) using format_priority, preserving companion files (.lrc, .vtt, .txt, .jpg, video, etc.)
        if deduplicate and self.config.format_priority:
            deduped = []
            audio_groups = {}
            for item in items:
                if item.type == "folder":
                    deduped.append(item)
                else:
                    ext = Path(item.title).suffix.lstrip('.').lower()
                    if item.type == "audio" or ext in self._DEDUP_AUDIO_EXTS:
                        stem = Path(item.title).stem
                        audio_groups.setdefault(stem, []).append(item)
                    else:
                        deduped.append(item)
            
            for stem, group in audio_groups.items():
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

    def _is_already_downloaded(self, rj_id: str, path: Path, expected_size: int) -> bool:
        db_state = self.db.file_state_get(rj_id, str(path))
        if db_state and db_state['status'] == 'completed' and path.exists():
            return True
        if expected_size > 0 and path.exists() and path.stat().st_size == expected_size:
            return True
        return False

    def _record_permanent_failure(self, track: TrackItem, reason: str, prog: ProgressReporter, file_task: Any) -> None:
        self.stats.failed += 1
        self.stats.failures.append((track.title, reason))
        msg = f"Failed: {track.title} ({reason}) - URL: {track.url}"
        self.log_ui(f"[red]{msg}[/red]")
        logging.error(msg)
        prog.remove_task(file_task)

    async def _finalize_download(self, track: TrackItem, path: Path, meta: WorkMetadata, cover: Path) -> bool:
        if self.config.tag_audio and track.type == 'audio':
            await asyncio.to_thread(AudioProcessor.apply_tags, path, meta, cover)
        extracted_ok = await asyncio.to_thread(self._extract_and_flatten_archive, path)
        if not extracted_ok:
            self.db.file_state_update(meta.rj_id, str(path), track.size, track.size, 'failed')
            self.stats.failed += 1
            self.stats.failures.append((track.title, "Archive extraction failed"))
            return False
        self.db.file_state_update(meta.rj_id, str(path), track.size, track.size, 'completed')
        self.stats.success += 1
        return True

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
            prog.remove_task(file_task)
            return

        # Use prefix \\?\ on Windows for paths > 250 chars
        if sys.platform == "win32" and len(str(path.absolute())) > 250:
            path = Path("\\\\?\\" + str(path.resolve()))
            
        # Check if already completed
        if self._is_already_downloaded(meta.rj_id, path, track.size):
            self.stats.skipped += 1
            logging.debug(f"[{meta.rj_id}] File {track.title} already completed/exists. Skipping.")
            prog.remove_task(file_task)
            return

        # Attempt high-speed aria2 download if enabled, available, and not in 429 cooldown
        if (
            getattr(self.config, 'use_aria2', True)
            and self.aria2.is_available()
            and time.monotonic() >= self._aria2_cooldown_until
        ):
            aria2_bytes = 0
            try:
                await self._wait_rate_limit_cooldown()
                logging.debug(f"[{meta.rj_id}] Downloading {track.title} via aria2 engine")
                self.log_ui(f"[cyan][aria2c][/cyan] {track.title}")
                def on_advance(chunk_len: int):
                    nonlocal aria2_bytes
                    aria2_bytes += chunk_len
                    prog.update_task(main_task, advance=chunk_len)
                    prog.update_task(file_task, advance=chunk_len)
                    self.stats.bytes_downloaded += chunk_len

                effective_mbps = self._get_active_bandwidth_limit()
                max_conc = max(1, int(getattr(self.config, 'max_concurrent', 1) or 1))
                dl_kwargs: dict[str, Any] = {
                    "url": track.url,
                    "dest_path": path,
                    "progress_callback": on_advance,
                }
                if max_conc > 1:
                    eff_conns = max(2, int(getattr(self.config, 'aria2_connections', 16) or 16) // max_conc)
                    eff_split = max(2, int(getattr(self.config, 'aria2_split', 16) or 16) // max_conc)
                    dl_kwargs["connections"] = eff_conns
                    dl_kwargs["split"] = eff_split
                if effective_mbps > 0:
                    dl_kwargs["max_download_limit_mbps"] = effective_mbps / max_conc

                async with self.sem:
                    await self.aria2.download(**dl_kwargs)

                if track.size > 0 and path.exists():
                    actual_size = path.stat().st_size
                    if actual_size != track.size:
                        raise RuntimeError(f"Aria2 file size mismatch: expected {track.size}, got {actual_size}")
                
                self._rate_limit_streak = 0
                await self._finalize_download(track, path, meta, cover)
                prog.remove_task(file_task)
                return
            except Exception as e:
                if aria2_bytes > 0:
                    self.stats.bytes_downloaded = max(0, self.stats.bytes_downloaded - aria2_bytes)
                prog.update_task(file_task, completed=0)
                if self._is_aria2_rate_limit(e):
                    cooldown = self._register_rate_limit(from_aria2=True)
                    logging.warning(
                        f"Aria2 rate-limited/failed for {track.title}: {e}. "
                        f"Cooling down {cooldown:.1f}s before single-stream fallback."
                    )
                else:
                    logging.warning(f"Aria2 download failed for {track.title}: {e}. Falling back to native downloader.")

        tmp_path = Path(str(path) + ".tmp")

        for attempt in range(20):
            try:
                await self._wait_rate_limit_cooldown()
                if self._is_already_downloaded(meta.rj_id, path, track.size):
                    if attempt == 0:
                        self.stats.skipped += 1
                    prog.remove_task(file_task)
                    return

                existing_size = tmp_path.stat().st_size if tmp_path.exists() else 0
                
                if track.size > 0 and existing_size > track.size:
                    existing_size = 0
                    tmp_path.unlink()

                headers = {"Range": f"bytes={existing_size}-"} if existing_size else {}
                if existing_size:
                    logging.debug(f"[{meta.rj_id}] Resuming {track.title} from byte {existing_size}")
                    prog.update_task(file_task, completed=existing_size)
                
                threshold_bytes = getattr(self.config, 'segmented_download_threshold_mb', 50) * 1024 * 1024
                use_segmented = (
                    track.size >= threshold_bytes
                    and track.size > 0
                    and time.monotonic() >= self._aria2_cooldown_until
                )
                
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
                                prog.update_task(file_task, completed=0)
                                raise Exception("HTTP 416 Range Not Satisfiable")
                            if resp.status in (403, 404, 410):
                                self._record_permanent_failure(track, f"HTTP {resp.status}", prog, file_task)
                                return
                            if resp.status == 429:
                                retry_after = _parse_retry_after(getattr(resp, "headers", {}).get("Retry-After"))
                                raise _RateLimitError(retry_after, f"HTTP 429 for {track.title}")
                            if resp.status not in [200, 206]:
                                if attempt == 19:
                                    self._record_permanent_failure(track, f"HTTP {resp.status}", prog, file_task)
                                    return
                                # Bug 3 Fix: Backoff delay for non-2xx/206 status codes
                                await asyncio.sleep(min(2 ** attempt, 10))
                                continue
                            
                            if resp.status == 200 and existing_size > 0:
                                prog.update_task(file_task, completed=0)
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
                
                self._rate_limit_streak = 0
                await self._finalize_download(track, path, meta, cover)
                prog.remove_task(file_task)
                return
                
            except _PermanentHttpError as e:
                self._record_permanent_failure(track, f"HTTP {e.status}", prog, file_task)
                return
            except _RateLimitError as e:
                delay = self._register_rate_limit(e.retry_after)
                logging.warning(
                    f"Attempt {attempt+1}/20 rate-limited (HTTP 429) for {track.title}; cooling down {delay:.1f}s"
                )
                if attempt == 19:
                    self._record_permanent_failure(track, f"RateLimited: {e}", prog, file_task)
                    return
                await self._wait_rate_limit_cooldown()
            except Exception as e:
                logging.warning(f"Attempt {attempt+1}/20 failed for {track.title}: {e}")
                if attempt == 19:
                    self._record_permanent_failure(track, f"{type(e).__name__}: {e}", prog, file_task)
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
                
            written_this_attempt = 0
            try:
                async with self.sem:
                    async with await self.kernel.stream(track.url, headers) as resp:
                        if resp.status in (403, 404, 410):
                            raise _PermanentHttpError(resp.status)
                        if resp.status == 429:
                            retry_after = _parse_retry_after(getattr(resp, "headers", {}).get("Retry-After"))
                            raise _RateLimitError(
                                retry_after,
                                f"Segment {part_index} expected HTTP 206 Partial Content, got 429",
                            )
                        if resp.status != 206:
                            raise Exception(f"Segment {part_index} expected HTTP 206 Partial Content, got {resp.status}")
                            
                        mode = "ab" if existing_part_size > 0 else "wb"
                        async with aiofiles.open(part_path, mode) as f:
                            async with self.stream_context():
                                async for chunk in resp.content.iter_chunked(CHUNK_SIZE):
                                    await self._consume_bandwidth(len(chunk))
                                    await f.write(chunk)
                                    written_this_attempt += len(chunk)
                                    prog.update_task(main_task, advance=len(chunk))
                                    prog.update_task(file_task, advance=len(chunk))
                                    self.stats.bytes_downloaded += len(chunk)
            except BaseException:
                if written_this_attempt > 0:
                    self.stats.bytes_downloaded = max(0, self.stats.bytes_downloaded - written_this_attempt)
                _cleanup_incomplete_part(part_path, part_target_size)
                raise

        # Collect results to handle exceptions without abandoning tasks or wiping valid completed parts
        tasks = [asyncio.create_task(download_part(i, s, e)) for i, s, e in ranges]
        try:
            results = await asyncio.gather(*tasks, return_exceptions=True)
        except BaseException:
            for t in tasks:
                if not t.done():
                    t.cancel()
            await asyncio.gather(*tasks, return_exceptions=True)
            for idx, (_, s_byte, e_byte) in enumerate(ranges):
                _cleanup_incomplete_part(part_paths[idx], e_byte - s_byte + 1)
            raise

        errors = [r for r in results if isinstance(r, BaseException)]
        if errors:
            for t in tasks:
                if not t.done():
                    t.cancel()
            await asyncio.gather(*tasks, return_exceptions=True)
            
            # Clean up only incomplete part files; preserve completed parts for retry resume
            for idx, (_, s_byte, e_byte) in enumerate(ranges):
                _cleanup_incomplete_part(part_paths[idx], e_byte - s_byte + 1)
                    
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

    def _extract_and_flatten_archive(self, file_path: Path) -> bool:
        """Extract ZIP, RAR, or 7Z archive and flatten nested root directory if applicable."""
        if not getattr(self.config, 'auto_extract_archives', True):
            return True
            
        ext = file_path.suffix.lower()
        if ext not in ('.zip', '.rar', '.7z'):
            return True

        out_dir = file_path.parent / file_path.stem
        staging_dir = file_path.parent / f".{file_path.stem}_extract_tmp"
        backup_dir = file_path.parent / f".{file_path.stem}_extract_bak"
        try:
            if staging_dir.exists():
                shutil.rmtree(staging_dir)
            staging_dir.mkdir(parents=True, exist_ok=True)
            self.log_ui(f"[cyan]Extracting {file_path.name}...[/cyan]")
            
            target_root = staging_dir.resolve()

            def _ensure_safe_members(member_names: List[str]) -> None:
                for name in member_names:
                    norm_name = name.replace("\\", "/")
                    parts = Path(norm_name).parts
                    if ".." in parts or norm_name.startswith("/") or ":" in norm_name:
                        raise ValueError(f"Unsafe path traversal entry in archive: {name}")
                    dest_path = (staging_dir / norm_name).resolve()
                    if dest_path != target_root and target_root not in dest_path.parents:
                        raise ValueError(f"Unsafe path traversal entry in archive: {name}")

            if ext == '.zip':
                import zipfile
                with zipfile.ZipFile(file_path, 'r') as zf:
                    for info in zf.infolist():
                        # Reject Unix symlink mode (0o120000) in external_attr
                        if (info.external_attr >> 16) & 0o170000 == 0o120000:
                            raise ValueError(f"Unsafe symlink entry in archive: {info.filename}")
                    _ensure_safe_members(zf.namelist())
                    zf.extractall(staging_dir)
            elif ext == '.rar':
                try:
                    import rarfile
                    with rarfile.RarFile(file_path, 'r') as rf:
                        for info in rf.infolist():
                            is_symlink = getattr(info, "is_symlink", None)
                            mode = getattr(info, "mode", 0) or 0
                            if (callable(is_symlink) and is_symlink()) or ((mode & 0o170000) == 0o120000):
                                raise ValueError(f"Unsafe symlink entry in archive: {info.filename}")
                        _ensure_safe_members(rf.namelist())
                        rf.extractall(staging_dir)
                except ImportError:
                    shutil.rmtree(staging_dir, ignore_errors=True)
                    self.log_ui("[yellow]rarfile library not installed. Skipping .rar extraction.[/yellow]")
                    return True
            elif ext == '.7z':
                try:
                    import py7zr
                    with py7zr.SevenZipFile(file_path, mode='r') as sz:
                        for info in sz.list():
                            if getattr(info, "is_symlink", False):
                                raise ValueError(f"Unsafe symlink entry in archive: {info.filename}")
                        _ensure_safe_members(sz.getnames())
                        sz.extractall(path=staging_dir)
                except ImportError:
                    shutil.rmtree(staging_dir, ignore_errors=True)
                    self.log_ui("[yellow]py7zr library not installed. Skipping .7z extraction.[/yellow]")
                    return True
                    
            # Subfolder flattening logic inside staging_dir: safely handles nested foo/foo/ via temp rename
            sub_items = list(staging_dir.iterdir())
            if len(sub_items) == 1 and sub_items[0].is_dir():
                single_subfolder = staging_dir / "__flatten_root_tmp__"
                sub_items[0].rename(single_subfolder)
                for item in single_subfolder.iterdir():
                    shutil.move(str(item), str(staging_dir / item.name))
                single_subfolder.rmdir()
                logging.debug(f"Flattened nested folder into {out_dir}")

            if backup_dir.exists():
                shutil.rmtree(backup_dir)
            moved_existing = False
            if out_dir.exists():
                shutil.move(str(out_dir), str(backup_dir))
                moved_existing = True
            try:
                shutil.move(str(staging_dir), str(out_dir))
            except Exception:
                if moved_existing and backup_dir.exists() and not out_dir.exists():
                    shutil.move(str(backup_dir), str(out_dir))
                raise
            if backup_dir.exists():
                shutil.rmtree(backup_dir, ignore_errors=True)
            self.log_ui(f"[green]Extracted {file_path.name} successfully![/green]")
            return True
                
        except Exception as e:
            logging.error(f"Archive extraction failed for {file_path}: {e}")
            self.log_ui(f"[yellow]Archive extraction failed: {e}[/yellow]")
            
            # Rollback: Remove only the isolated staging directory so pre-existing out_dir is untouched
            try:
                if staging_dir.exists():
                    shutil.rmtree(staging_dir)
                    self.log_ui(f"[dim]Rolled back: Deleted incomplete staging folder {staging_dir.name}[/dim]")
            except Exception as cleanup_err:
                logging.error(f"Failed to cleanup staging directory after extraction error: {cleanup_err}")
            return False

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
