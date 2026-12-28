"""
ASMR.ONE Downloader — FFmpeg Engine
Handles FFmpeg binary detection, audio stream probing, EBU R128 loudness normalization, and format conversion.
"""

import shutil
import subprocess
import logging
from pathlib import Path
from typing import Optional

logger = logging.getLogger(__name__)

class FFmpegEngine:
    """FFmpeg subprocess wrapper for EBU R128 loudness normalization and audio transcoding."""

    def __init__(self, ffmpeg_path: Optional[str] = None):
        self.ffmpeg_cmd = ffmpeg_path or shutil.which("ffmpeg") or "ffmpeg"

    def is_available(self) -> bool:
        """Check if FFmpeg binary is available on the system."""
        try:
            res = subprocess.run(
                [self.ffmpeg_cmd, "-version"],
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                check=False
            )
            return res.returncode == 0
        except Exception:
            return False

    def transcode_and_normalize(
        self,
        input_file: Path,
        output_file: Path,
        target_format: str = "mp3",
        bitrate: str = "320k",
        normalize: bool = True,
        target_lufs: float = -16.0
    ) -> bool:
        """Transcode audio file and optionally apply EBU R128 loudness normalization."""
        if not self.is_available():
            logger.error("FFmpeg is not installed or available in PATH.")
            return False

        output_file.parent.mkdir(parents=True, exist_ok=True)
        
        cmd = [self.ffmpeg_cmd, "-y", "-i", str(input_file.resolve())]

        # Audio filter graph for EBU R128 loudness normalization
        if normalize:
            cmd.extend(["-af", f"loudnorm=I={target_lufs}:TP=-1.5:LRA=11"])

        # Codec selection based on target format
        fmt = target_format.lower().lstrip(".")
        if fmt == "mp3":
            cmd.extend(["-c:a", "libmp3lame", "-b:a", bitrate])
        elif fmt in ("aac", "m4a"):
            cmd.extend(["-c:a", "aac", "-b:a", bitrate])
        elif fmt == "ogg":
            cmd.extend(["-c:a", "libvorbis", "-b:a", bitrate])
        elif fmt == "opus":
            cmd.extend(["-c:a", "libopus", "-b:a", bitrate])
        elif fmt == "flac":
            cmd.extend(["-c:a", "flac"])
        elif fmt == "wav":
            cmd.extend(["-c:a", "pcm_s16le"])
        elif normalize:
            # Cannot combine -af loudnorm with -c:a copy; re-encode using libmp3lame or aac fallback
            cmd.extend(["-c:a", "aac", "-b:a", bitrate])
        else:
            cmd.extend(["-c:a", "copy"])

        cmd.extend(["-map_metadata", "0", str(output_file.resolve())])

        try:
            res = subprocess.run(
                cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                check=False,
                timeout=600,
            )
            return res.returncode == 0 and output_file.exists() and output_file.stat().st_size > 0
        except Exception as e:
            logger.error(f"Transcoding error for {input_file}: {e}")
            return False
