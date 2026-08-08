import os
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
        self.volume: float = 0.8  # 0.0 to 1.0
        self.loop_current: bool = False
        self.current_track_length_ms: int = 0
        self.seek_offset_ms: int = 0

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

    def get_playback_time(self) -> str:
        """Returns the current playback time formatted as MM:SS."""
        if not self.is_initialized:
            return "00:00"
        try:
            pos_ms = pygame.mixer.music.get_pos()
            if pos_ms < 0:
                return "00:00"
                
            pos_ms += self.seek_offset_ms
                
            if self.loop_current and getattr(self, 'current_track_length_ms', 0) > 0:
                pos_ms = pos_ms % self.current_track_length_ms
                
            seconds = pos_ms // 1000
            m, s = divmod(seconds, 60)
            return f"{m:02d}:{s:02d}"
        except Exception:
            return "00:00"

    def seek(self, delta_seconds: float) -> None:
        """Seek forward or backward by delta_seconds."""
        if not self.is_initialized or not self.current_track():
            return
            
        try:
            current_pos_ms = pygame.mixer.music.get_pos()
            if current_pos_ms < 0:
                return
                
            absolute_ms = current_pos_ms + self.seek_offset_ms
            target_sec = max(0.0, (absolute_ms / 1000.0) + delta_seconds)
            
            # If seeking past the end, go to next track
            if self.current_track_length_ms > 0 and target_sec * 1000 >= self.current_track_length_ms:
                self.next_track()
                return
                
            pygame.mixer.music.set_pos(target_sec)
            
            # Since get_pos() continues from 0 after set_pos or keeps its old value (varies by backend),
            # we need to recalibrate our seek offset so that:
            # new_get_pos + new_seek_offset = target_sec * 1000
            # new_seek_offset = (target_sec * 1000) - new_get_pos
            new_pos = pygame.mixer.music.get_pos()
            self.seek_offset_ms = int(target_sec * 1000) - max(0, new_pos)
            
        except Exception as e:
            logging.warning(f"Seeking is not supported for this track format: {e}")

    def toggle_loop(self) -> None:
        """Toggle looping for the current track."""
        self.loop_current = not self.loop_current
        # If currently playing, restart with new loop setting to apply immediately
        if self.is_playing():
            self.play(self.current_index)

    def load_playlist(self, tracks: List[Union[Path, Dict[str, Any]]]) -> None:
        """Load a list of audio files or remote stream dicts into playlist."""
        self.playlist = list(tracks)
        self.current_index = 0 if self.playlist else -1
        self.is_paused = False

    def append_tracks(self, tracks: List[Union[Path, Dict[str, Any]]]) -> None:
        """Append new tracks to the end of playlist."""
        self.playlist.extend(tracks)
        if self.current_index == -1 and self.playlist:
            self.current_index = 0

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

    def play(self, index: Optional[int] = None, retry_count: int = 0) -> bool:
        """Play track at given index (or current index). Auto-skips invalid tracks."""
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
                
            self.current_track_length_ms = 0
            self.seek_offset_ms = 0
            if isinstance(track, Path):
                try:
                    from main.audio import AudioProcessor
                    self.current_track_length_ms = AudioProcessor.get_audio_duration_ms(track)
                except Exception:
                    pass
                
            pygame.mixer.music.load(target)
            pygame.mixer.music.play(loops=-1 if self.loop_current else 0)
            self.is_paused = False
            return True
        except Exception as e:
            logging.error(f"Failed to play {track}: {e}")
            # If we haven't looped through the whole playlist yet, skip to next track
            if retry_count < len(self.playlist):
                logging.warning("Skipping invalid track...")
                self.current_index = (self.current_index + 1) % len(self.playlist)
                return self.play(retry_count=retry_count + 1)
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
