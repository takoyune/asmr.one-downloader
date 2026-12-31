from __future__ import annotations
import re
import time
import asyncio
import logging
import json
from pathlib import Path
from typing import List, Optional

from rich.panel import Panel
from rich.table import Table
from rich.prompt import Prompt
from rich.layout import Layout
from rich.live import Live
from rich.progress import Progress, TextColumn, BarColumn, DownloadColumn, TransferSpeedColumn, TimeRemainingColumn

from main.constants import (
    console, normalize_work_code,
    get_circle_name, get_localized_tag_name, TKINTER_AVAILABLE
)

from main.models import WorkMetadata, TrackItem, SessionStats
from main.config import ConfigManager
from main.db import LibraryVault
from main.network import NetworkKernel
from main.orchestrator import Orchestrator
from main.progress import RichProgressReporter
from main.player import CLIPlayer

def get_source_code(meta_raw: dict, fallback: str) -> str:
    """Prefer the original DLsite code, e.g. RJ01304763 or VJ01002074."""
    return str(meta_raw.get('source_id') or fallback).upper()


async def fetch_work_info_with_fallback(kernel: NetworkKernel, work_code: str) -> Optional[dict]:
    """Fetch /api/workInfo trying zero-padded 8-digit, 7-digit, and numeric variants."""
    normalized = str(work_code or "").strip().upper()
    candidates = [normalized]
    match = re.match(r"^(RJ|VJ|BJ)(\d+)$", normalized)
    if match:
        prefix, digits = match.group(1), match.group(2)
        if len(digits) == 7:
            candidates.append(f"{prefix}0{digits}")
        elif len(digits) == 8 and digits.startswith("0"):
            candidates.append(f"{prefix}{digits[1:]}")
        candidates.append(digits)

    for candidate in candidates:
        if not candidate:
            continue
        meta_raw = await kernel.fetch(f"/api/workInfo/{candidate}")
        if meta_raw:
            return meta_raw
    return None

def get_track_lookup_id(meta_raw: dict, fallback: str) -> str:
    """Tracks are keyed by ASMR.ONE's internal numeric work id."""
    numeric_fallback = re.sub(r'^(RJ|VJ|BJ)', '', str(fallback).strip().upper())
    return str(meta_raw.get('id') or numeric_fallback)


class Mainframe:
    """Main application controller."""

    def __init__(self):
        from main.context import AppContext
        self.ctx = AppContext(
            config=ConfigManager.load(),
            db=LibraryVault(),
            console=console,
            player=CLIPlayer()
        )
        
        if not self.ctx.config.output_dir.exists():
            console.print(f"[yellow]Warning: Output directory '{self.ctx.config.output_dir}' does not exist and will be created.[/yellow]")
        if 0 < self.ctx.config.bandwidth_limit_mbps < 0.1:
            console.print("[yellow]Warning: Bandwidth limit is set extremely low (< 100 KB/s). Downloads may timeout.[/yellow]")
            
        self._cleanup_cache()

    @property
    def config(self): return self.ctx.config
    
    @property
    def db(self): return self.ctx.db
    
    @property
    def console(self): return self.ctx.console
    
    @property
    def player(self): return self.ctx.player
    
    @property
    def auto_all(self): return self.ctx.auto_all
    @auto_all.setter
    def auto_all(self, val): self.ctx.auto_all = val
    
    @property
    def dry_run(self): return self.ctx.dry_run
    @dry_run.setter
    def dry_run(self, val): self.ctx.dry_run = val
    
    @property
    def kernel(self): return self.ctx.kernel
    @kernel.setter
    def kernel(self, val): self.ctx.kernel = val
    
    @property
    def orc(self): return self.ctx.orc
    @orc.setter
    def orc(self, val): self.ctx.orc = val
        
    def _cleanup_cache(self) -> None:
        """Deletes .cache/ json files older than 30 days to prevent infinite growth."""
        try:
            cache_dir = Path(".cache")
            if not cache_dir.exists():
                return
            cutoff = time.time() - (30 * 86400)
            for p in cache_dir.glob("*.json"):
                if p.stat().st_mtime < cutoff:
                    try:
                        p.unlink()
                    except Exception:
                        pass
        except Exception as e:
            logging.debug(f"Cache cleanup failed: {e}")

    
    def clear(self) -> None:
        """Clear the console."""
        from main.ui.common import clear
        clear()
    
    def draw_header(self) -> None:
        """Draw application header."""
        from main.ui.common import draw_header
        draw_header(self.ctx)
    
    def get_clipboard(self) -> str:
        """Get text from clipboard safely across environments."""
        from main.ui.common import get_clipboard
        return get_clipboard()
    
    def print_hierarchy(self, meta: WorkMetadata, items: List[TrackItem]) -> None:
        """Prints the file hierarchy tree for a work code to the console."""
        from main.ui.common import print_hierarchy
        print_hierarchy(meta, items, self.ctx)

    def build_tree_selector(self, items: List[TrackItem]) -> List[TrackItem]:
        """Interactive tree builder for track selection."""
        from main.ui.selectors import build_tree_selector
        return build_tree_selector(self.ctx, items)
    

    async def _run_job_safe(self, rj_id: str) -> int:
        """Helper to run a job and safely cleanup the event loop resources."""
        self.kernel = NetworkKernel(self.config)
        self.orc = Orchestrator(self.kernel, self.config, self.db)
        try:
            await self.execute_job(rj_id)
            return self.orc.stats.failed
        finally:
            if self.kernel:
                await self.kernel.shutdown()

    async def execute_job(self, rj_id: str) -> int:
        """Execute a download job for a specific work code."""
        work_code = normalize_work_code(rj_id) or rj_id
        self.orc.log_ui(f"Fetching metadata for {work_code}...")
        
        meta_raw = await fetch_work_info_with_fallback(self.kernel, work_code)
        if not meta_raw:
            self.orc.log_ui(f"[red]Failed to fetch metadata for {work_code}[/red]")
            return 1

        source_code = get_source_code(meta_raw, work_code)
        track_lookup_id = get_track_lookup_id(meta_raw, work_code)
        
        meta = WorkMetadata(
            rj_id=source_code,
            title=meta_raw.get('title', 'Unknown'),
            circle=get_circle_name(meta_raw),
            cv=[v['name'] for v in meta_raw.get('vas', [])],
            tags=[get_localized_tag_name(t, getattr(self.config, 'tag_language_priority', None)) for t in meta_raw.get('tags', [])],
            price=meta_raw.get('price', 0),
            source_url=meta_raw.get('source_url', ''),
            dl_count=meta_raw.get('dl_count', 0),
            rating=meta_raw.get('rate_average_2dp', 0.0),
            release_date=meta_raw.get('release_date', ''),
            cover_url=meta_raw.get('mainCoverUrl', '')
        )
        
        tracks_raw = await self.kernel.fetch(f"/api/tracks/{track_lookup_id}?v=2")
        if not tracks_raw:
            self.orc.log_ui(f"[red]Failed to fetch tracks for {source_code}[/red]")
            return 1
        
        root_path = self.orc.get_save_path(meta)
        hierarchy = self.orc.parse_hierarchy(tracks_raw, root_path, root_path)

        def flatten(nodes: List[TrackItem]) -> List[TrackItem]:
            """Flatten a hierarchy of TrackItems into a flat list of files."""
            result = []
            for n in nodes:
                if n.type != 'folder':
                    result.append(n)
                result.extend(flatten(n.children))
            return result
        
        selection_file = Path(".cache") / f"{source_code}.json"
        
        targets = None
        if selection_file.exists():
            try:
                with open(selection_file, 'r', encoding='utf-8') as f:
                    saved_paths = set(json.load(f))
                    
                all_tracks = flatten(hierarchy)
                saved_targets = [t for t in all_tracks if str(t.save_path.relative_to(root_path).as_posix()) in saved_paths]
                
                if saved_targets:
                    if (len(self.db.queue_get_pending()) + len(self.db.queue_get_active())) > 1 or getattr(self, 'auto_all', False):
                        targets = saved_targets
                    else:
                        self.clear()
                        self.draw_header()
                        console.print(f"[cyan]Found {len(saved_targets)} previously selected files for {source_code}.[/cyan]")
                        choice = Prompt.ask("Resume previous selection? (Press 'n' to change selection)", choices=["y", "n", "Y", "N"], default="y").lower()
                        if choice == 'y':
                            targets = saved_targets
            except Exception:
                pass

        if not targets:
            if (len(self.db.queue_get_pending()) + len(self.db.queue_get_active())) > 1 or self.auto_all:
                targets = flatten(hierarchy)
            else:
                self.clear()
                self.draw_header()
                
                info = Table.grid(expand=True)
                info.add_column()
                info.add_column(justify="right")
                info.add_row(f"[bold]{meta.title}[/bold]", f"⭐ {meta.rating}")
                info.add_row(f"{meta.circle}", f"📥 {meta.dl_count}")
                info.add_row(f"💰 {meta.price} JPY")
                info.add_row(f"📅 {meta.release_date}")
                info.add_row(f"🔗 {meta.source_url}", "")
                info.add_row(f"👥 CV: {', '.join(meta.cv) if meta.cv else 'N/A'}", "")
                info.add_row(f"🏷️ Tags: {', '.join(meta.tags) if meta.tags else 'N/A'}", "")
                
                console.print(Panel(info, title=source_code, border_style="green"))
                targets = self.build_tree_selector(hierarchy)
                
                if targets:
                    try:
                        selection_file.parent.mkdir(parents=True, exist_ok=True)
                        rel_paths = [str(t.save_path.relative_to(root_path).as_posix()) for t in targets]
                        with open(selection_file, 'w', encoding='utf-8') as f:
                            json.dump(rel_paths, f)
                    except Exception:
                        pass
        
        if not targets:
            self.orc.log_ui("[yellow]No tracks selected for download[/yellow]")
            return 0
            
        if self.dry_run:
            total_sz = sum(t.size for t in targets)
            console.print(f"\n[bold cyan][DRY RUN] Would download {len(targets)} files ({total_sz/1024/1024:.2f} MB) for {source_code}[/bold cyan]")
            return 0
            
        self.clear()
        self.draw_header()
        
        cover_path = None
        if meta.cover_url:
            root_path.mkdir(parents=True, exist_ok=True)
            target_cover = root_path / "cover.jpg"
            try:
                async with await self.kernel.stream(meta.cover_url) as resp:
                    if resp.status == 200:
                        data = await resp.read()
                        with open(target_cover, 'wb') as f:
                            f.write(data)
                        cover_path = target_cover
            except Exception:
                cover_path = None
        
        layout = Layout()
        layout.split_column(
            Layout(name="prog", size=10),
            Layout(name="logs", size=5)
        )
        
        prog = Progress(
            TextColumn("[bold cyan]{task.description}", justify="right"),
            BarColumn(bar_width=None),
            "[progress.percentage]{task.percentage:>3.0f}%",
            DownloadColumn(),
            TransferSpeedColumn(),
            TimeRemainingColumn(),
            console=console,
            transient=False,
        )
        
        def get_curr_size(t: TrackItem) -> int:
            try:
                return t.save_path.stat().st_size
            except FileNotFoundError:
                pass
            try:
                return t.save_path.with_name(t.save_path.name + ".tmp").stat().st_size
            except FileNotFoundError:
                return 0

        total_bytes = sum(t.size for t in targets)
        curr_bytes = sum(get_curr_size(t) for t in targets)
        
        main_task = prog.add_task(
            f"Downloading {source_code}",
            total=total_bytes, 
            completed=curr_bytes
        )
        
        self.orc.stats = SessionStats()
        
        with Live(layout, refresh_per_second=10, console=console):
            layout["prog"].update(Panel(prog, border_style="blue"))
            
            async def updater():
                while not prog.finished:
                    log_text = "\n".join(self.orc.logs[-5:])
                    layout["logs"].update(Panel(log_text, title="Log", border_style="dim"))
                    await asyncio.sleep(0.5)
            
            update_task = asyncio.create_task(updater())
            
            reporter = RichProgressReporter(prog)
            coros = [
                self.orc.download_file(t, meta, reporter, main_task, cover_path) 
                for t in targets
            ]
            await asyncio.gather(*coros)
            
            await asyncio.sleep(1.0)
            update_task.cancel()
        
        # Bug 2 Fix: Run auto-transcoding once per work folder after all downloads finish
        if getattr(self.config, 'auto_transcode_enabled', False):
            try:
                from main.transcoder import AudioTranscoderManager
                tm = AudioTranscoderManager()
                tm.transcode_work_folder(
                    folder_path=root_path,
                    target_format=getattr(self.config, 'transcode_format', 'mp3'),
                    bitrate=getattr(self.config, 'transcode_bitrate', '320k'),
                    normalize=getattr(self.config, 'normalize_loudness', True),
                    target_lufs=getattr(self.config, 'target_lufs', -16.0),
                    delete_original=getattr(self.config, 'delete_original_after_transcode', False)
                )
            except Exception as e:
                logging.error(f"Auto-transcode failed for {root_path}: {e}")

        def get_final_size(t: TrackItem) -> int:
            try:
                return t.save_path.stat().st_size
            except FileNotFoundError:
                return 0
                
        final_size = sum(get_final_size(t) for t in targets)
        if self.orc.stats.success > 0 or self.orc.stats.skipped > 0 or self.orc.stats.failed == 0:
            self.db.register(meta, final_size, root_path)
        playlist_path = self.orc.generate_m3u_playlist(root_path, meta)
        try:
            if selection_file.exists():
                selection_file.unlink()
        except Exception:
            pass
        
        self.clear()
        self.draw_header()
        
        sum_tab = Table(show_header=True, header_style="bold magenta")
        sum_tab.add_column("Result")
        sum_tab.add_column("Count")
        sum_tab.add_row("Success", str(self.orc.stats.success))
        
        elapsed_sec = time.time() - self.orc.stats.start_time
        speed = (self.orc.stats.bytes_downloaded / 1024**2) / elapsed_sec if elapsed_sec > 0 else 0
        summary_data = [
            ("Failed", self.orc.stats.failed, "red"),
            ("Skipped", self.orc.stats.skipped, "yellow"),
            ("Time Elapsed", f"{elapsed_sec:.1f}s", "cyan"),
            ("Avg Speed", f"{speed:.2f} MB/s", "cyan"),
            ("Total Data", f"{self.orc.stats.bytes_downloaded / 1024**2:.2f} MB", "cyan")
        ]
        
        for label, value, color in summary_data:
            sum_tab.add_row(f"[{color}]{label}[/{color}]", str(value))
        
        console.print(Panel(sum_tab, title="✅ Session Report", border_style="green"))
        console.print(f"📂 Location: [link={root_path}]{root_path}[/link]")
        if playlist_path:
            console.print(f"🎵 Playlist:  [dim]{playlist_path.name}[/dim]")
        
        if self.orc.stats.failures:
            fail_tab = Table(show_header=True, header_style="bold red", title="Failed Files")
            fail_tab.add_column("#", style="dim", width=4)
            fail_tab.add_column("File", style="bold")
            fail_tab.add_column("Reason", style="red")
            for i, (filename, reason) in enumerate(self.orc.stats.failures, 1):
                fail_tab.add_row(str(i), filename[:60], reason[:80])
            console.print(fail_tab)
        
        if not getattr(self, "auto_all", False) and not self.db.queue_get_pending():
            Prompt.ask("[dim]Press Enter to continue...[/dim]", default="")

    def search_online_works(
        self,
        keyword: str,
        page: int = 1,
        sort: str = "dl_count",
        order: str = "desc",
        min_price: int = 0,
        max_price: int = 0,
        subtitled_only: bool = False,
        work_type: str = "",
    ) -> None:
        """Search ASMR.ONE online catalog with pagination and sort support."""
        from main.ui.search import search_online_works
        search_online_works(
            self.ctx, self._run_job_safe, keyword, page, sort, order,
            min_price, max_price, subtitled_only, work_type
        )
    
    def menu_loop(self) -> None:
        """Main menu loop."""
        from main.menus.main_menu import menu_loop
        menu_loop(self.ctx, self._run_job_safe)

    def library_tools_loop(self) -> None:
        """Interactive UI for Category 3 Library Management Tools."""
        from main.menus.library import library_tools_loop
        library_tools_loop(self.ctx)

    def transcoder_menu_loop(self) -> None:
        """Interactive UI for Audio Transcoder & EBU R128 Loudness Normalizer."""
        from main.menus.transcoder import transcoder_menu_loop
        transcoder_menu_loop(self.ctx)

    def media_player_loop(self, initial_tracks: Optional[List[Path]] = None) -> None:
        """Interactive CLI Media Player UI."""
        from main.menus.player import media_player_loop
        media_player_loop(self.ctx, initial_tracks)
    
    def show_statistics_dashboard(self) -> None:
        """Show statistics dashboard."""
        from main.menus.system import show_statistics_dashboard
        show_statistics_dashboard(self.ctx)

    def process_queue(self) -> None:
        """Process all pending items in the database queue."""
        from main.menus.queue import process_queue
        process_queue(self.ctx, self._run_job_safe)
                
    def queue_manager_loop(self) -> None:
        """Interactive queue manager."""
        from main.menus.queue import queue_manager_loop
        queue_manager_loop(self.ctx, self._run_job_safe)

    def run_diagnostic(self) -> None:
        """Run system diagnostic."""
        from main.menus.system import run_diagnostic
        run_diagnostic(self.ctx)

    def system_utilities_loop(self) -> None:
        """Interactive System Utilities."""
        from main.menus.system import system_utilities_loop
        system_utilities_loop(self.ctx)
