import logging
import mimetypes
from pathlib import Path
from typing import Optional

try:
    import mutagen
    from mutagen.easyid3 import EasyID3
    from mutagen.id3 import ID3, APIC, USLT
    from mutagen.oggvorbis import OggVorbis
    from mutagen.flac import FLAC, Picture
    from mutagen.mp3 import MP3
    from PIL import Image
    AUDIO_TAGGING_AVAILABLE = True
except ImportError:
    AUDIO_TAGGING_AVAILABLE = False

from main.models import WorkMetadata

class AudioProcessor:
    """Handles audio file tagging with metadata."""
    @staticmethod
    def convert_cover_to_jpeg(cover: Optional[Path]) -> Optional[Path]:
        """Convert cover art (WebP/AVIF/PNG) to JPG format for universal tag compatibility."""
        if not AUDIO_TAGGING_AVAILABLE:
            return cover
            
        if not cover or not cover.exists():
            return None
        if cover.suffix.lower() in ('.jpg', '.jpeg'):
            return cover
            
        try:
            target_jpg = cover.parent / "cover.jpg"
            with Image.open(cover) as img:
                rgb_img = img.convert('RGB')
                
                # Crop to 1:1 square
                width, height = rgb_img.size
                if width != height:
                    min_dim = min(width, height)
                    left = (width - min_dim) // 2
                    top = (height - min_dim) // 2
                    right = (width + min_dim) // 2
                    bottom = (height + min_dim) // 2
                    rgb_img = rgb_img.crop((left, top, right, bottom))
                    
                rgb_img.save(target_jpg, 'JPEG', quality=95)
            logging.debug(f"Converted cover art {cover.name} -> cover.jpg")
            return target_jpg
        except Exception as e:
            logging.warning(f"Failed cover art JPEG conversion: {e}")
            return cover

    @staticmethod
    def embed_lrc_lyrics(path: Path) -> None:
        """Find matching .lrc or .vtt subtitle file and embed synchronized lyrics into tags."""
        if not AUDIO_TAGGING_AVAILABLE or not path.exists():
            return
            
        stem = path.stem
        dir_path = path.parent
        possible_lrc = [
            dir_path / f"{stem}.lrc",
            dir_path / f"{stem}.vtt",
            dir_path / f"{stem}.txt"
        ]
        
        lrc_file = None
        for p in possible_lrc:
            if p.exists():
                lrc_file = p
                break
                
        if not lrc_file:
            return
            
        try:
            with open(lrc_file, 'r', encoding='utf-8', errors='ignore') as f:
                lyrics_text = f.read()
                
            if not lyrics_text.strip():
                return
                
            ext = path.suffix.lower()
            if ext == '.mp3':
                try:
                    audio = MP3(str(path), ID3=ID3)
                    audio.tags.add(USLT(encoding=3, lang='eng', desc='Lyrics', text=lyrics_text))
                    audio.save()
                except Exception:
                    pass
            elif ext == '.flac':
                try:
                    audio = FLAC(str(path))
                    audio['LYRICS'] = lyrics_text
                    audio.save()
                except Exception:
                    pass
            elif ext == '.ogg':
                try:
                    audio = OggVorbis(str(path))
                    audio['LYRICS'] = lyrics_text
                    audio.save()
                except Exception:
                    pass
            logging.debug(f"Embedded synced lyrics from {lrc_file.name} into {path.name}")
        except Exception as e:
            logging.warning(f"Failed to embed lyrics for {path.name}: {e}")

    @staticmethod
    def get_audio_duration_ms(path: Path) -> int:
        """Get audio duration in milliseconds using mutagen."""
        if not AUDIO_TAGGING_AVAILABLE or not path.exists():
            return 0
        try:
            import mutagen
            m = mutagen.File(str(path))
            if m and m.info and hasattr(m.info, 'length'):
                return int(m.info.length * 1000)
        except Exception:
            pass
        return 0

    @staticmethod
    def apply_tags(path: Path, meta: WorkMetadata, cover: Optional[Path]) -> None:
        """Apply metadata tags, cover art, and lyrics to audio file."""
        if not AUDIO_TAGGING_AVAILABLE or not path.exists():
            return
        
        # Convert cover art to JPG if necessary
        jpeg_cover = AudioProcessor.convert_cover_to_jpeg(cover)
        
        try:
            ext = path.suffix.lower()
            if ext == '.mp3':
                AudioProcessor._tag_mp3(path, meta, jpeg_cover)
            elif ext == '.ogg':
                AudioProcessor._tag_ogg(path, meta, jpeg_cover)
            elif ext == '.flac':
                AudioProcessor._tag_flac(path, meta, jpeg_cover)
                
            # Embed synced LRC lyrics if available
            AudioProcessor.embed_lrc_lyrics(path)
        except Exception as e:
            logging.exception(f"Failed to tag {path}: {e}")

    @staticmethod
    def _tag_mp3(path: Path, meta: WorkMetadata, cover: Optional[Path]) -> None:
        """Tag MP3 file with metadata."""
        try:
            tags = EasyID3(str(path))
        except mutagen.id3.ID3NoHeaderError:
            # File has no ID3 header — add one then reload
            audio_id3 = ID3()
            audio_id3.save(str(path))
            tags = EasyID3(str(path))
        except mutagen.MutagenError:
            return
        
        tags['title'] = path.stem
        tags['artist'] = ", ".join(meta.cv) if meta.cv else "Unknown"
        tags['album'] = meta.title
        tags['organization'] = meta.circle
        tags.save(str(path))
        
        if cover and cover.exists():
            try:
                mime = mimetypes.guess_type(str(cover))[0] or 'image/jpeg'
                audio = MP3(str(path), ID3=ID3)
                with open(cover, 'rb') as c:
                    audio.tags.add(APIC(
                        encoding=3,
                        mime=mime,
                        type=3,
                        desc='Cover',
                        data=c.read()
                    ))
                audio.save()
            except Exception:
                pass

    @staticmethod
    def _tag_ogg(path: Path, meta: WorkMetadata, cover: Optional[Path]) -> None:
        """Tag OGG file with metadata."""
        try:
            tags = OggVorbis(str(path))
        except mutagen.MutagenError:
            return
        
        tags['title'] = path.stem
        tags['artist'] = ", ".join(meta.cv) if meta.cv else "Unknown"
        tags['album'] = meta.title
        tags['organization'] = meta.circle
        tags.save(str(path))

    @staticmethod
    def _tag_flac(path: Path, meta: WorkMetadata, cover: Optional[Path]) -> None:
        """Tag FLAC file with metadata."""
        try:
            audio = FLAC(str(path))
            audio['title'] = path.stem
            audio['artist'] = ", ".join(meta.cv) if meta.cv else "Unknown"
            audio['album'] = meta.title
            audio['organization'] = meta.circle
            
            if cover and cover.exists():
                try:
                    mime = mimetypes.guess_type(str(cover))[0] or 'image/jpeg'
                    picture = Picture()
                    picture.type = 3
                    picture.mime = mime
                    with open(cover, 'rb') as c:
                        picture.data = c.read()
                    audio.clear_pictures()
                    audio.add_picture(picture)
                except Exception as e:
                    logging.debug(f"Failed to attach cover to FLAC {path}: {e}")
            
            audio.save()
        except Exception as e:
            logging.warning(f"Failed FLAC tagging for {path}: {e}")
