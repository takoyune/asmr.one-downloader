import pytest
from pathlib import Path
from main.player import CLIPlayer

def test_lrc_parsing_and_timing(tmp_path):
    lrc_content = """[00:00.00]First line
[00:02.50]Second line
[00:05.00]Third line"""
    lrc_file = tmp_path / "track.lrc"
    lrc_file.write_text(lrc_content, encoding="utf-8")
    
    player = CLIPlayer()
    player.load_lyrics_file(lrc_file)
    assert len(player.lyrics) == 3
    
    curr, next_l = player.get_lyrics_at_ms(1000)
    assert curr == "First line"
    assert next_l == "Second line"
    
    curr, next_l = player.get_lyrics_at_ms(3000)
    assert curr == "Second line"
    assert next_l == "Third line"

def test_lrc_empty_or_missing():
    player = CLIPlayer()
    player.load_lyrics_file(None)
    assert player.lyrics == []
    curr, next_l = player.get_lyrics_at_ms(1000)
    assert curr is None
    assert next_l is None

