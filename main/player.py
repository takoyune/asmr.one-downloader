import os
import logging
import tempfile
import urllib.request
from pathlib import Path
from typing import List, Optional, Union, Dict, Any, Tuple
import yarl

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
        self.lyrics: List[Tuple[int, str]] = []
        self._temp_stream_file: Optional[Path] = None

    def _cleanup_temp_stream(self) -> None:
        if self._temp_stream_file and self._temp_stream_file.exists():
            try:
                self._temp_stream_file.unlink()
            except OSError:
                pass
        self._temp_stream_file = None

    def _download_stream_to_temp(self, url_str: str) -> Path:
        self._cleanup_temp_stream()
        suffix = yarl.URL(url_str).suffix or ".mp3"
        fd, tmp_name = tempfile.mkstemp(prefix="asmr_preview_", suffix=suffix)
        os.close(fd)
        tmp_path = Path(tmp_name)
        req = urllib.request.Request(
            url_str,
            headers={
                "User-Agent": "Mozilla/5.0",
                "Referer": "https://asmr.one/",
                "Origin": "https://asmr.one",
            },
        )
        with urllib.request.urlopen(req, timeout=30) as resp, open(tmp_path, "wb") as out:
            while True:
                chunk = resp.read(64 * 1024)
                if not chunk:
                    break
                out.write(chunk)
        self._temp_stream_file = tmp_path
        return tmp_path

    def load_lyrics_file(self, lrc_path: Optional[Union[Path, str]]) -> None:
        """Parse an LRC file into timed lyrics entries [(ms, text), ...]."""
        self.lyrics = []
        if not lrc_path:
            return
        p = Path(lrc_path)
        if not p.is_file():
            return
        try:
            with open(p, "r", encoding="utf-8", errors="replace") as f:
                content = f.read()
            self.load_lyrics_text(content)
        except Exception as e:
            logging.debug(f"Failed to read LRC file {lrc_path}: {e}")

    def load_lyrics_text(self, text: str) -> None:
        """Parse raw LRC text."""
        import re
        self.lyrics = []
        pattern = re.compile(r'\[(\d+):(\d+(?:\.\d+)?)\](.*)')
        entries = []
        for line in text.splitlines():
            m = pattern.match(line.strip())
            if m:
                mins = int(m.group(1))
                secs = float(m.group(2))
                ms = int((mins * 60 + secs) * 1000)
                lyric_text = m.group(3).strip()
                if lyric_text:
                    entries.append((ms, lyric_text))
        entries.sort(key=lambda x: x[0])
        self.lyrics = entries

    def auto_detect_lyrics(self, track_path: Path) -> None:
        """Look for companion .lrc file next to track or in track parent."""
        if not isinstance(track_path, Path) or not track_path.is_file():
            self.lyrics = []
            return
        exact = track_path.with_suffix(".lrc")
        if exact.is_file():
            self.load_lyrics_file(exact)
            return
        double = Path(str(track_path) + ".lrc")
        if double.is_file():
            self.load_lyrics_file(double)
            return
        try:
            for f in track_path.parent.glob("*.lrc"):
                if f.is_file():
                    self.load_lyrics_file(f)
                    return
        except Exception:
            pass
        self.lyrics = []

    def get_lyrics_at_ms(self, pos_ms: int) -> Tuple[Optional[str], Optional[str]]:
        """Return (current_line, next_line) corresponding to playback position in ms."""
        if not self.lyrics:
            return None, None
        curr_line = None
        next_line = None
        for i, (l_ms, l_text) in enumerate(self.lyrics):
            if l_ms <= pos_ms:
                curr_line = l_text
                next_line = self.lyrics[i + 1][1] if i + 1 < len(self.lyrics) else None
            else:
                if curr_line is None:
                    next_line = l_text
                break
        return curr_line, next_line

    def get_current_lyrics(self) -> Tuple[Optional[str], Optional[str]]:
        """Get lyrics for current playback position."""
        if not self.is_initialized:
            return None, None
        try:
            pos_ms = pygame.mixer.music.get_pos()
            if pos_ms < 0:
                return None, None
            pos_ms += self.seek_offset_ms
            if self.loop_current and self.current_track_length_ms > 0:
                pos_ms = pos_ms % self.current_track_length_ms
            return self.get_lyrics_at_ms(pos_ms)
        except Exception:
            return None, None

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

            if self.current_track_length_ms > 0 and target_sec * 1000 >= self.current_track_length_ms:
                self.next_track()
                return

            pygame.mixer.music.set_pos(target_sec)
            new_pos = pygame.mixer.music.get_pos()
            self.seek_offset_ms = int(target_sec * 1000) - max(0, new_pos)
        except Exception as e:
            logging.warning(f"Seeking is not supported for this track format: {e}")

    def toggle_loop(self) -> None:
        """Toggle looping for the current track."""
        self.loop_current = not self.loop_current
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
                self._cleanup_temp_stream()
                try:
                    from main.audio import AudioProcessor
                    self.current_track_length_ms = AudioProcessor.get_audio_duration_ms(track)
                except Exception:
                    pass
                self.auto_detect_lyrics(track)
            else:
                self.lyrics = []
                if str(target).startswith(("http://", "https://")):
                    local_stream = self._download_stream_to_temp(str(target))
                    target = str(local_stream)

            pygame.mixer.music.load(target)
            pygame.mixer.music.play(loops=-1 if self.loop_current else 0)
            self.is_paused = False
            return True
        except Exception as e:
            logging.error(f"Failed to play {track}: {e}")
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
        self._cleanup_temp_stream()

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

    def set_volume(self, vol: float) -> None:
        """Set playback volume (0.0 to 1.0)."""
        self.volume = max(0.0, min(1.0, vol))
        if self.is_initialized:
            pygame.mixer.music.set_volume(self.volume)

    def is_playing(self) -> bool:
        """Check if audio is currently playing or paused."""
        if not self.is_initialized:
            return False
        return pygame.mixer.music.get_busy() or self.is_paused
