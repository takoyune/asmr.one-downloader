import pytest
from pathlib import Path
from PIL import Image
from main.ui.art import render_cover_art

def test_render_cover_art(tmp_path):
    img_path = tmp_path / "test.jpg"
    img = Image.new("RGB", (60, 60), color=(255, 0, 0))
    img.save(img_path)
    
    art = render_cover_art(img_path, max_width=20, max_height=10)
    assert art != ""
    assert "\033[" in art  # Contains ANSI escape codes
    assert "▀" in art      # Half-block character

def test_render_cover_art_missing_file():
    art = render_cover_art(Path("non_existent_image.jpg"))
    assert art == ""

