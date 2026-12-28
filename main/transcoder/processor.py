"""
ASMR.ONE Downloader — Audio Transcoder Manager
Manages batch directory transcoding, single track processing, and tag preservation.
"""

import logging
from pathlib import Path
from typing import Dict, Optional, Callable
from main.transcoder.ffmpeg_engine import FFmpegEngine

logger = logging.getLogger(__name__)

class AudioTranscoderManager:
    """Manages high-level batch transcoding and loudness normalization for ASMR works."""

    def __init__(self, ffmpeg_engine: Optional[FFmpegEngine] = None):
        self.engine = ffmpeg_engine or FFmpegEngine()

    def transcode_track(
        self,
        source_audio: Path,
        target_format: str = "mp3",
        bitrate: str = "320k",
        normalize: bool = True,
        target_lufs: float = -16.0,
        delete_original: bool = False
    ) -> Optional[Path]:
        """Transcode a single audio file and handle file replacing."""
        if not source_audio.exists():
            return None

        fmt = target_format.lower().lstrip(".")
        ext = f".{fmt}"
        
        # Skip if already in target format and normalization is disabled
        if source_audio.suffix.lower() == ext and not normalize:
            return source_audio

        dest_audio = source_audio.with_suffix(ext)
        marker_file = source_audio.with_suffix(f"{ext}.normalized")

        # Bug 2 Fix: Prevent repeated normalization across runs
        if normalize and marker_file.exists():
            return source_audio if source_audio.suffix.lower() == ext else dest_audio

        temp_dest = source_audio.with_name(f"{source_audio.stem}_temp{ext}")

        success = self.engine.transcode_and_normalize(
            input_file=source_audio,
            output_file=temp_dest,
            target_format=target_format,
            bitrate=bitrate,
            normalize=normalize,
            target_lufs=target_lufs
        )

        if success and temp_dest.exists() and temp_dest.stat().st_size > 0:
            if temp_dest != dest_audio:
                try:
                    if dest_audio.exists():
                        dest_audio.unlink()
                    temp_dest.rename(dest_audio)
                except OSError:
                    import shutil
                    shutil.move(str(temp_dest), str(dest_audio))

            if delete_original and source_audio != dest_audio and source_audio.exists():
                try:
                    source_audio.unlink()
                except Exception as e:
                    logger.warning(f"Could not remove original file {source_audio}: {e}")

            if normalize:
                try:
                    marker_file.touch()
                except Exception as e:
                    logger.warning(f"Could not write marker file {marker_file}: {e}")
            return dest_audio
        else:
            if temp_dest.exists():
                temp_dest.unlink()
            return None

    def transcode_work_folder(
        self,
        folder_path: Path,
        target_format: str = "mp3",
        bitrate: str = "320k",
        normalize: bool = True,
        target_lufs: float = -16.0,
        delete_original: bool = False,
        progress_callback: Optional[Callable[[int, int, str], None]] = None
    ) -> Dict[str, int]:
        """Batch transcode and normalize all audio files in a work folder."""
        stats = {"processed": 0, "failed": 0, "skipped": 0}
        if not folder_path.exists() or not folder_path.is_dir():
            return stats

        supported_exts = {".wav", ".flac", ".mp3", ".m4a", ".ogg", ".opus", ".aac"}
        audio_files = sorted(
            f for f in folder_path.rglob("*")
            if f.is_file()
            and f.suffix.lower() in supported_exts
            and not f.stem.endswith("_temp")
        )

        total = len(audio_files)
        for i, file in enumerate(audio_files):
            if progress_callback:
                progress_callback(i + 1, total, file.name)

            res = self.transcode_track(
                source_audio=file,
                target_format=target_format,
                bitrate=bitrate,
                normalize=normalize,
                target_lufs=target_lufs,
                delete_original=delete_original
            )

            if res:
                stats["processed"] += 1
            else:
                stats["failed"] += 1

        return stats
