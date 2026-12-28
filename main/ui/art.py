import io
import sys
import logging
from pathlib import Path
from typing import Union, Optional

try:
    from PIL import Image
    PILLOW_AVAILABLE = True
except ImportError:
    PILLOW_AVAILABLE = False

def render_cover_art(
    source: Union[Path, str, bytes],
    max_width: int = 36,
    max_height: int = 18
) -> str:
    """
    Renders an image in ANSI 24-bit truecolor using unicode upper half blocks (▀).
    Each character cell renders 2 vertical pixels (top pixel fg, bottom pixel bg).
    """
    if not PILLOW_AVAILABLE:
        return ""

    try:
        if isinstance(source, bytes):
            img = Image.open(io.BytesIO(source))
        elif isinstance(source, (str, Path)):
            path = Path(source)
            if not path.is_file():
                return ""
            img = Image.open(path)
        else:
            return ""

        img = img.convert("RGB")
        w, h = img.size

        # Fit within max_width and max_height*2 (since 2 vertical pixels per char row)
        target_h = max_height * 2
        ratio = min(max_width / w, target_h / h)
        new_w = max(1, int(w * ratio))
        new_h = max(2, int(h * ratio))

        # Ensure height is even for pairing
        if new_h % 2 != 0:
            new_h += 1

        img = img.resize((new_w, new_h), Image.Resampling.BILINEAR)
        pixels = img.load()

        lines = []
        for y in range(0, new_h, 2):
            line_parts = []
            for x in range(new_w):
                tr, tg, tb = pixels[x, y]
                br, bg, bb = pixels[x, y + 1] if y + 1 < new_h else (tr, tg, tb)
                # Foreground = top pixel, Background = bottom pixel
                line_parts.append(f"\033[38;2;{tr};{tg};{tb}m\033[48;2;{br};{bg};{bb}m▀")
            line_parts.append("\033[0m")
            lines.append("".join(line_parts))

        return "\n".join(lines)
    except Exception as e:
        logging.debug(f"Failed to render cover art: {e}")
        return ""

