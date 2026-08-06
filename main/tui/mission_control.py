import asyncio
import time
from typing import List, Dict, Any, Optional
from textual.app import App, ComposeResult
from textual.containers import Horizontal, Vertical
from textual.widgets import Header, Footer, RichLog, Static, Label
from textual.reactive import reactive
from textual import work
from rich.progress import Progress, TextColumn, BarColumn, DownloadColumn, TransferSpeedColumn, TimeRemainingColumn
from rich.panel import Panel
from rich.align import Align

from main.models import SessionStats
from main.config import ConfigManager
from main.db import LibraryVault
import traceback

class Sparkline:
    """Helper to generate an ASCII sparkline."""
    BARS = "  ▂▃▄▅▆▇█"
    
    @staticmethod
    def render(data: List[float], width: int = 40) -> str:
        if not data:
            return " " * width
        
        # Take the last `width` items
        data = data[-width:]
        
        # Pad if necessary
        if len(data) < width:
            data = [0.0] * (width - len(data)) + data
            
        max_val = max(data) if max(data) > 0 else 1
        
        res = []
        for d in data:
            idx = int((d / max_val) * (len(Sparkline.BARS) - 1))
            res.append(Sparkline.BARS[idx])
            
        return "".join(res)


class MissionControlApp(App):
    """Textual App for Batch Downloading."""
    
    CSS = """
    #left-pane {
        width: 60%;
        height: 100%;
        border-right: solid green;
    }
    
    #right-pane {
        width: 40%;
        height: 100%;
    }
    
    #bottom-pane {
        height: 5;
        border-top: solid green;
        content-align: center middle;
    }
    
    RichLog {
        height: 100%;
    }
    """
    
    BINDINGS = [
        ("q", "quit_app", "Quit/Abort"),
    ]

    def __init__(self, db: LibraryVault, config: ConfigManager, main_app_ref: Any):
        super().__init__()
        self.db = db
        self.config = config
        self.main_app_ref = main_app_ref
        
        self.prog = Progress(
            TextColumn("[bold cyan]{task.description}", justify="right"),
            BarColumn(bar_width=None),
            "[progress.percentage]{task.percentage:>3.0f}%",
            DownloadColumn(),
            TransferSpeedColumn(),
            TimeRemainingColumn(),
            expand=True
        )
        
        self.bandwidth_history: List[float] = []
        self.last_bytes = 0
        self.last_time = time.time()
        
        self.aborted = False

    def compose(self) -> ComposeResult:
        yield Header()
        with Vertical():
            with Horizontal():
                yield Static(Panel(self.prog, title="Download Queue", border_style="blue"), id="left-pane")
                yield RichLog(id="right-pane", markup=True, wrap=True)
            yield Static(id="bottom-pane")
        yield Footer()

    def on_mount(self) -> None:
        self.log_widget = self.query_one(RichLog)
        self.prog_widget = self.query_one("#left-pane", Static)
        self.stats_widget = self.query_one("#bottom-pane", Static)
        
        # Start UI update timer
        self.update_timer = self.set_interval(0.5, self.update_ui)
        
        # Start background processing
        self.process_queue()

    @work(thread=True)
    def process_queue(self) -> None:
        """Background thread to process the DB queue."""
        import copy
        
        while not self.aborted:
            pending = self.db.queue_get_pending()
            if not pending:
                self.call_from_thread(self.log_widget.write, "[green]Queue is empty. All downloads completed.[/green]")
                time.sleep(2)
                self.call_from_thread(self.exit)
                break
                
            rj = pending[0]['rj_id']
            self.call_from_thread(self.log_widget.write, f"[bold yellow]Starting work: {rj}[/bold yellow]")
            self.db.queue_update_status(rj, 'active')
            
            try:
                # We need to inject the progress bar into the app temporarily
                # Wait, execute_job does its own Live layout in app.py.
                # We must bypass `execute_job`'s `Live` context.
                failed = self._run_job_headless(rj)
                
                self.db.queue_remove(rj)
                if failed > 0:
                    self.call_from_thread(self.log_widget.write, f"[red]{rj} finished with {failed} errors.[/red]")
                else:
                    self.call_from_thread(self.log_widget.write, f"[green]{rj} completed successfully.[/green]")
            except Exception as e:
                self.call_from_thread(self.log_widget.write, f"[red]Critical error on {rj}: {e}[/red]")
                self.call_from_thread(self.log_widget.write, traceback.format_exc())
                self.db.queue_update_status(rj, 'pending')
                time.sleep(2)
                break

    def _run_job_headless(self, rj_id: str) -> int:
        """Run a job without spawning a rich Live context."""
        import asyncio
        from main.network import NetworkKernel
        from main.orchestrator import Orchestrator
        from main.models import WorkMetadata
        from main.progress import RichProgressReporter
        from main.app import normalize_work_code, get_source_code, get_track_lookup_id, get_circle_name, get_localized_tag_name
        
        kernel = NetworkKernel(self.config)
        orc = Orchestrator(kernel, self.config, self.db)
        
        self._current_orc = orc # For stats pulling
        
        async def do_work():
            work_code = normalize_work_code(rj_id) or rj_id
            meta_raw = await kernel.fetch(f"/api/workInfo/{work_code}")
            if not meta_raw:
                self.call_from_thread(self.log_widget.write, f"[red]Failed to fetch metadata for {work_code}[/red]")
                return 1
                
            source_code = get_source_code(meta_raw, work_code)
            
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
            
            track_lookup_id = get_track_lookup_id(meta_raw, work_code)
            tracks_raw = await kernel.fetch(f"/api/tracks/{track_lookup_id}")
            
            if not tracks_raw:
                return 1
                
            root_path = self.config.output_dir / self.main_app_ref._format_folder_name(meta)
            targets = orc.build_download_list(tracks_raw, root_path, meta)
            
            if not targets:
                return 0
                
            total_bytes = sum(t.size for t in targets)
            
            # Since we modify self.prog from another thread, Textual's timer will naturally refresh it
            main_task = self.prog.add_task(f"Downloading {source_code}", total=total_bytes)
            reporter = RichProgressReporter(self.prog)
            
            coros = [orc.download_file(t, meta, reporter, main_task, root_path / "cover.jpg") for t in targets]
            await asyncio.gather(*coros)
            
            self.prog.remove_task(main_task)
            return orc.stats.failed

        try:
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            failed = loop.run_until_complete(do_work())
            loop.run_until_complete(kernel.shutdown())
            loop.close()
            return failed
        except Exception as e:
            self.call_from_thread(self.log_widget.write, f"[red]Exception in do_work: {e}[/red]")
            return 1

    def update_ui(self) -> None:
        """Called every 500ms by Textual."""
        # Refresh progress bar
        self.prog_widget.update(Panel(self.prog, title="Download Queue", border_style="blue"))
        
        if hasattr(self, '_current_orc'):
            orc = self._current_orc
            
            # Flush orchestrator logs to RichLog
            if orc.logs:
                for log in orc.logs:
                    self.log_widget.write(log)
                orc.logs.clear()
            
            # Calculate Speed
            current_bytes = orc.stats.bytes_downloaded
            now = time.time()
            dt = now - self.last_time
            if dt > 0:
                speed_bps = (current_bytes - self.last_bytes) / dt
                speed_mbps = (speed_bps * 8) / (1024 * 1024)
                self.bandwidth_history.append(speed_mbps)
                if len(self.bandwidth_history) > 40:
                    self.bandwidth_history.pop(0)
            
            self.last_bytes = current_bytes
            self.last_time = now
            
            # Render sparkline
            spark = Sparkline.render(self.bandwidth_history, width=40)
            current_speed_str = f"Speed: {self.bandwidth_history[-1]:.2f} Mbps" if self.bandwidth_history else "Speed: 0.00 Mbps"
            
            stats_text = f"[bold cyan]Aggregate Statistics[/bold cyan]\n" \
                         f"{current_speed_str} | Active Streams: {orc.active_streams}\n" \
                         f"[green]{spark}[/green]"
                         
            self.stats_widget.update(Align.center(stats_text))

    def action_quit_app(self) -> None:
        self.aborted = True
        self.exit()
