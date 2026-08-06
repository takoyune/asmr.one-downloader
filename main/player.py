import os
import time
import logging
from pathlib import Path
from typing import List, Optional, Union, Dict, Any

try:
    import pygame
    PYGAME_AVAILABLE = True
except ImportError:
    PYGAME_AVAILABLE = False

class CLIPlayer:
    """CLI Audio Player backend wrapping pygame.mixer supporting local files and remote streams."""
    def __init__(self):
        self.is_initialized = False
        self.playlist: List[Union[Path, Dict[str, Any]]] = []
        self.current_index: int = -1
        self.is_paused: bool = False
        self.is_looping: bool = False
        self.volume: float = 0.8  # 0.0 to 1.0

    def init_mixer(self) -> bool:
        """Initialize pygame mixer."""
        if self.is_initialized:
            return True
        if not PYGAME_AVAILABLE:
            logging.error("pygame is not installed.")
            return False
            
        try:
            os.environ['PYGAME_HIDE_SUPPORT_PROMPT'] = "hide"
            pygame.mixer.init()
            pygame.mixer.music.set_volume(self.volume)
            self.is_initialized = True
            return True
        except Exception as e:
            logging.error(f"Failed to initialize pygame.mixer: {e}")
            return False

    def load_playlist(self, tracks: List[Union[Path, Dict[str, Any]]]) -> None:
        """Load a list of audio files or remote stream dicts into playlist."""
        self.playlist = list(tracks)
        self.current_index = 0 if self.playlist else -1
        self.is_paused = False



    def current_track(self) -> Optional[Union[Path, Dict[str, Any]]]:
        """Return currently loaded track."""
        if 0 <= self.current_index < len(self.playlist):
            return self.playlist[self.current_index]
        return None

    def get_track_name(self, item: Optional[Union[Path, Dict[str, Any]]] = None) -> str:
        """Get friendly name for a track item."""
        if item is None:
            item = self.current_track()
        if not item:
            return "No Track Loaded"
            
        if isinstance(item, Path):
            return item.name
        elif isinstance(item, dict):
            return item.get("title") or item.get("url") or "Remote Stream"
        return str(item)

    def play(self, index: Optional[int] = None) -> bool:
        """Play track at given index (or current index)."""
        if not self.init_mixer() or not self.playlist:
            return False
            
        if index is not None and 0 <= index < len(self.playlist):
            self.current_index = index
            
        track = self.current_track()
        if not track:
            return False
            
        try:
            target = str(track) if isinstance(track, Path) else track.get("url")
            if not target:
                return False
                
            pygame.mixer.music.load(target)
            loops = -1 if self.is_looping else 0
            pygame.mixer.music.play(loops=loops)
            self.is_paused = False
            return True
        except Exception as e:
            logging.error(f"Failed to play {track}: {e}")
            return False

    def pause(self) -> None:
        """Pause playback."""
        if self.is_initialized and pygame.mixer.music.get_busy():
            pygame.mixer.music.pause()
            self.is_paused = True

    def unpause(self) -> None:
        """Resume playback."""
        if self.is_initialized and self.is_paused:
            pygame.mixer.music.unpause()
            self.is_paused = False

    def toggle_pause(self) -> None:
        """Toggle play/pause."""
        if self.is_paused:
            self.unpause()
        else:
            self.pause()

    def stop(self) -> None:
        """Stop playback."""
        if self.is_initialized:
            pygame.mixer.music.stop()
            self.is_paused = False

    def next_track(self) -> bool:
        """Advance to next track."""
        if not self.playlist:
            return False
        self.current_index = (self.current_index + 1) % len(self.playlist)
        return self.play()

    def prev_track(self) -> bool:
        """Move to previous track."""
        if not self.playlist:
            return False
        self.current_index = (self.current_index - 1) % len(self.playlist)
        return self.play()

    def set_volume(self, val: float) -> None:
        """Set volume (0.0 to 1.0)."""
        self.volume = max(0.0, min(1.0, val))
        if self.is_initialized:
            pygame.mixer.music.set_volume(self.volume)

    def is_playing(self) -> bool:
        """Return True if music is currently playing."""
        if not self.is_initialized:
            return False
        return pygame.mixer.music.get_busy() and not self.is_paused

    def toggle_loop(self) -> None:
        """Toggle looping mode on/off."""
        self.is_looping = not self.is_looping
        # To apply looping immediately if playing, we might need to restart play
        if self.is_playing():
            # Pygame doesn't allow changing loops mid-play seamlessly without reloading, 
            # so we just set the state for next time or replay from start.
            pass

    def get_progress(self) -> int:
        """Return playback progress in milliseconds. Returns -1 if not playing."""
        if not self.is_initialized or not self.is_playing():
            return -1
        return pygame.mixer.music.get_pos()
