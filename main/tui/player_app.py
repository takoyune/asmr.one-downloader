from pathlib import Path
from typing import Any, Dict, List, Optional, Union
from textual.app import App, ComposeResult
from textual.containers import Vertical, Horizontal, Container
from textual.widgets import Header, Footer, Tree, Label, ProgressBar
from textual.reactive import reactive
import pygame

from main.player import CLIPlayer

class MediaPlayerApp(App[None]):
    """Textual TUI for the Media Player."""

    CSS = """
    Screen {
        layout: vertical;
    }
    Tree {
        height: 1fr;
        border: solid magenta;
    }
    #player-controls {
        height: 5;
        border: solid cyan;
        padding: 0 1;
        content-align: center middle;
    }
    #track-info {
        text-align: center;
        text-style: bold;
        color: cyan;
    }
    #status-bar {
        text-align: center;
        margin-top: 1;
    }
    ProgressBar {
        width: 100%;
        margin-top: 1;
    }
    """

    BINDINGS = [
        ("q", "quit_app", "Back to Menu"),
        ("space", "toggle_play", "Play/Pause"),
        ("p", "toggle_play", "Play/Pause"),
        ("n", "next", "Next"),
        ("b", "prev", "Prev"),
        ("s", "stop", "Stop"),
        ("r", "toggle_loop", "Loop"),
        ("+", "vol_up", "Vol +"),
        ("-", "vol_down", "Vol -"),
    ]

    def __init__(self, player: CLIPlayer):
        super().__init__()
        self.player = player
        self._update_timer = None

    def compose(self) -> ComposeResult:
        yield Header()
        yield Tree("Playlist")
        
        with Vertical(id="player-controls"):
            yield Label("No Track Loaded", id="track-info")
            yield ProgressBar(total=100, show_eta=False, id="progress-bar")
            yield Label("Status: Stopped | Vol: 80% | Loop: OFF", id="status-bar")
            
        yield Footer()

    def on_mount(self) -> None:
        tree = self.query_one(Tree)
        tree.root.expand()
        
        # Populate tree
        for i, track in enumerate(self.player.playlist):
            name = self.player.get_track_name(track)
            tree.root.add_leaf(f"[{i+1}] {name}")
            
        self._update_timer = self.set_interval(0.5, self.update_ui)
        self.update_ui()

    def update_ui(self) -> None:
        track_info = self.query_one("#track-info", Label)
        status_bar = self.query_one("#status-bar", Label)
        prog_bar = self.query_one(ProgressBar)
        
        curr = self.player.current_track()
        
        if curr:
            name = self.player.get_track_name(curr)
            parent_info = curr.parent.name if isinstance(curr, Path) else "Stream"
            track_info.update(f"Now Playing: {name} ({parent_info})")
            
            # Progress bar
            try:
                # We don't know total length natively via pygame.mixer.music without mutagen or ffprobe
                # For this UI, we'll just show current time if total is unknown
                # Let's just make the progress bar an indeterminate pulse if playing, or 0
                prog_ms = self.player.get_progress() if hasattr(self.player, 'get_progress') else -1
                if prog_ms >= 0:
                    secs = prog_ms // 1000
                    prog_str = f"{secs // 60:02d}:{secs % 60:02d}"
                else:
                    prog_str = "00:00"
                    
                status = "▶ Playing" if self.player.is_playing() else ("⏸ Paused" if self.player.is_paused else "⏹ Stopped")
                vol = int(self.player.volume * 100)
                loop = "ON" if getattr(self.player, 'is_looping', False) else "OFF"
                
                status_bar.update(f"{status} | Time: {prog_str} | Vol: {vol}% | Loop: {loop} | Track: {self.player.current_index + 1}/{len(self.player.playlist)}")
            except Exception:
                pass
        else:
            track_info.update("No Track Loaded")
            status_bar.update(f"Status: Stopped | Playlist size: {len(self.player.playlist)}")

    def action_quit_app(self) -> None:
        self.exit()
        
    def action_toggle_play(self) -> None:
        if not self.player.is_playing() and not self.player.is_paused:
            self.player.play()
        else:
            self.player.toggle_pause()
        self.update_ui()
            
    def action_next(self) -> None:
        self.player.next_track()
        self.update_ui()
        
    def action_prev(self) -> None:
        self.player.prev_track()
        self.update_ui()
        
    def action_stop(self) -> None:
        self.player.stop()
        self.update_ui()
        
    def action_toggle_loop(self) -> None:
        if hasattr(self.player, 'toggle_loop'):
            self.player.toggle_loop()
        self.update_ui()
        
    def action_vol_up(self) -> None:
        self.player.volume = min(1.0, self.player.volume + 0.05)
        if self.player.is_initialized:
            pygame.mixer.music.set_volume(self.player.volume)
        self.update_ui()
        
    def action_vol_down(self) -> None:
        self.player.volume = max(0.0, self.player.volume - 0.05)
        if self.player.is_initialized:
            pygame.mixer.music.set_volume(self.player.volume)
        self.update_ui()
