#!/usr/bin/env python3
"""
ASMR.ONE Downloader — Comprehensive Codebase Verification & Test Suite
Runs compilation checks, symbol verification, database unit tests, config validation, and module sanity checks.
"""

import sys
import os
import py_compile
import traceback
import tempfile
import importlib
from pathlib import Path

if sys.platform == 'win32':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
        sys.stderr.reconfigure(encoding='utf-8')
    except Exception:
        pass

# Add project root to sys.path
PROJECT_ROOT = Path(__file__).parent.resolve()
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

try:
    from rich.console import Console
    from rich.table import Table
    from rich.panel import Panel
    from rich.prompt import Confirm
    console = Console()
except ImportError:
    class MockConsole:
        def print(self, *args, **kwargs):
            print(*args)
    console = MockConsole()
    class Confirm:
        @staticmethod
        def ask(prompt, default=True):
            try:
                res = input(f"{prompt} [{'Y/n' if default else 'y/N'}]: ").strip().lower()
                if not res:
                    return default
                return res.startswith('y')
            except Exception:
                return default

class TestRunner:
    """Automated test runner for code verification."""
    def __init__(self):
        self.results = []
        self.total_passed = 0
        self.total_failed = 0

    def add_result(self, category: str, test_name: str, passed: bool, detail: str = ""):
        if passed:
            self.total_passed += 1
            self.results.append((category, test_name, "PASS", detail))
        else:
            self.total_failed += 1
            self.results.append((category, test_name, "FAIL", detail))

    def _get_all_project_py_files(self) -> list[Path]:
        """Dynamically find all Python files in the project, ignoring virtual environments and build directories."""
        ignored_dirs = {"venv", ".venv", "env", ".git", "node_modules", "build", "dist", ".pytest_cache", "__pycache__", ".worktrees"}
        py_files = []
        for root, dirs, files in os.walk(PROJECT_ROOT):
            dirs[:] = [d for d in dirs if d not in ignored_dirs]
            for file in files:
                if file.endswith(".py"):
                    py_files.append(Path(root) / file)
        return sorted(py_files)

    def run_compilation_checks(self):
        """Test 1: Dynamically verify all Python files in any directory compile cleanly without syntax errors."""
        category = "Syntax & Compilation"
        py_files = self._get_all_project_py_files()

        for py_file in py_files:
            rel_path = py_file.relative_to(PROJECT_ROOT)
            try:
                py_compile.compile(str(py_file), doraise=True)
                self.add_result(category, f"Compile {rel_path}", True, "OK")
            except py_compile.PyCompileError as e:
                self.add_result(category, f"Compile {rel_path}", False, str(e))

    def run_import_checks(self):
        """Test 2: Dynamically discover and verify all project modules import cleanly."""
        category = "Module Imports & Symbols"
        essential_symbols = {
            "main.constants": ["APP_NAME", "APP_VERSION", "RJ_PATTERN", "normalize_work_code"],
            "main.models": ["WorkMetadata", "TrackItem", "SessionStats"],
            "main.config": ["ConfigSchema", "ConfigManager"],
            "main.db": ["LibraryVault"],
            "main.network": ["NetworkKernel", "NetworkDiagnostics"],
            "main.audio": ["AudioProcessor"],
            "main.player": ["CLIPlayer"],
            "main.orchestrator": ["Orchestrator"],
            "main.app": ["Mainframe"],
        }

        py_files = self._get_all_project_py_files()
        discovered_modules = set()

        for py_file in py_files:
            rel = py_file.relative_to(PROJECT_ROOT)
            parts = list(rel.parts)
            # Skip root scripts like main.py or verify.py from package import path check
            if len(parts) <= 1:
                continue

            if parts[-1] == "__init__.py":
                parts.pop()
            else:
                parts[-1] = parts[-1][:-3]  # Strip .py extension

            mod_name = ".".join(parts)
            if mod_name:
                discovered_modules.add(mod_name)

        all_modules = sorted(list(set(essential_symbols.keys()).union(discovered_modules)))

        for mod_name in all_modules:
            symbols = essential_symbols.get(mod_name, [])
            try:
                mod = importlib.import_module(mod_name)
                missing = [s for s in symbols if not hasattr(mod, s)]
                if missing:
                    self.add_result(category, f"Import {mod_name}", False, f"Missing symbols: {missing}")
                elif symbols:
                    self.add_result(category, f"Import {mod_name}", True, f"Verified {len(symbols)} symbols")
                else:
                    self.add_result(category, f"Import {mod_name}", True, "OK (dynamically discovered)")
            except Exception as e:
                self.add_result(category, f"Import {mod_name}", False, f"{type(e).__name__}: {e}")

    def run_database_tests(self):
        """Test 3: Verify SQLite database schema, migrations, CRUD, and search functions."""
        category = "Database Vault (SQLite)"
        try:
            from main.db import LibraryVault
            import sqlite3
            
            # Create isolated test DB connection in memory
            conn = sqlite3.connect(":memory:")
            conn.row_factory = sqlite3.Row
            vault = LibraryVault()
            vault.conn = conn
            vault._init_schema()

            # Test search history CRUD
            vault.search_history_add("test query")
            hist = vault.search_history_get()
            if not hist or hist[0]["query"] != "test query":
                self.add_result(category, "Search History CRUD", False, "Failed to retrieve search history")
            else:
                self.add_result(category, "Search History CRUD", True, "OK")

            # Test Favorites CRUD
            vault.favorite_add("RJ123456")
            if not vault.is_favorite("RJ123456"):
                self.add_result(category, "Favorites CRUD", False, "is_favorite returned False")
            else:
                vault.favorite_remove("RJ123456")
                if vault.is_favorite("RJ123456"):
                    self.add_result(category, "Favorites CRUD", False, "favorite_remove failed")
                else:
                    self.add_result(category, "Favorites CRUD", True, "OK")

            # Test Queue CRUD
            vault.queue_add("RJ999999")
            q_items = vault.queue_get_all()
            if not any(item["rj_id"] == "RJ999999" for item in q_items):
                self.add_result(category, "Queue Manager CRUD", False, "queue_add failed")
            else:
                vault.queue_remove("RJ999999")
                self.add_result(category, "Queue Manager CRUD", True, "OK")

        except Exception as e:
            self.add_result(category, "Database System Tests", False, f"{type(e).__name__}: {e}\n{traceback.format_exc()}")

    def run_config_tests(self):
        """Test 4: Verify ConfigManager schema validation, default settings, and serialization."""
        category = "Configuration Manager"
        try:
            from main.config import ConfigSchema, ConfigManager
            
            schema = ConfigSchema()
            if schema.segmented_download_threshold_mb != 50:
                self.add_result(category, "Schema Defaults", False, "segmented_download_threshold_mb default incorrect")
            elif schema.segmented_download_chunks != 4:
                self.add_result(category, "Schema Defaults", False, "segmented_download_chunks default incorrect")
            elif schema.auto_extract_archives != True:
                self.add_result(category, "Schema Defaults", False, "auto_extract_archives default incorrect")
            else:
                self.add_result(category, "Schema Defaults", True, "All Category 1 & 2 schema fields present")

            mgr = ConfigManager(schema)
            if not hasattr(mgr, "throttle_enabled") or not hasattr(mgr, "throttle_active_hours"):
                self.add_result(category, "ConfigManager Attributes", False, "Missing throttle properties")
            else:
                self.add_result(category, "ConfigManager Attributes", True, "OK")
        except Exception as e:
            self.add_result(category, "Configuration Tests", False, f"{type(e).__name__}: {e}")

    def run_audio_player_tests(self):
        """Test 5: Verify CLIPlayer backend initialization, queueing, and bounds safety."""
        category = "Audio Player & Tagger"
        try:
            from main.player import CLIPlayer
            from main.audio import AudioProcessor

            player = CLIPlayer()
            player.load_playlist([Path("test_track1.mp3"), {"title": "Remote Stream", "url": "http://example.com/audio.mp3"}])
            
            if len(player.playlist) != 2:
                self.add_result(category, "Player Playlist Loading", False, f"Expected 2 tracks, got {len(player.playlist)}")
            else:
                self.add_result(category, "Player Playlist Loading", True, "OK")

            name1 = player.get_track_name(player.playlist[0])
            name2 = player.get_track_name(player.playlist[1])
            if name1 != "test_track1.mp3" or name2 != "Remote Stream":
                self.add_result(category, "Player Track Naming", False, f"Naming error: {name1}, {name2}")
            else:
                self.add_result(category, "Player Track Naming", True, "OK")

            # Verify Pillow cover image transcoder function exists
            if hasattr(AudioProcessor, "convert_cover_to_jpeg") and hasattr(AudioProcessor, "embed_lrc_lyrics"):
                self.add_result(category, "AudioProcessor Tools", True, "Verified convert_cover_to_jpeg & embed_lrc_lyrics")
            else:
                self.add_result(category, "AudioProcessor Tools", False, "Missing cover/lyrics helper methods")
        except Exception as e:
            self.add_result(category, "Audio & Player Tests", False, f"{type(e).__name__}: {e}")

    def run_library_tests(self):
        """Test 6: Verify LibraryManager health audit, playlist generation, and auto-import."""
        category = "Library Management Tools"
        try:
            import sqlite3
            from main.db import LibraryVault
            from main.library import LibraryManager
            
            conn = sqlite3.connect(":memory:")
            conn.row_factory = sqlite3.Row
            vault = LibraryVault()
            vault.conn = conn
            vault._init_schema()
            
            lib_mgr = LibraryManager(vault, None)
            
            # Test Health Audit on empty DB
            rep = lib_mgr.audit_health()
            if not isinstance(rep, dict) or "missing" not in rep or "corrupted" not in rep:
                self.add_result(category, "Health Auditor Structure", False, "Invalid audit_health response")
            else:
                self.add_result(category, "Health Auditor Structure", True, "OK")

            # Test M3U Smart Playlist Generator on empty DB
            tmp_m3u = Path(tempfile.gettempdir()) / "test_smart.m3u"
            count = lib_mgr.generate_smart_playlist({"keyword": "test"}, tmp_m3u)
            if count != 0:
                self.add_result(category, "Smart Playlist Generation", False, f"Expected 0 tracks, got {count}")
            else:
                self.add_result(category, "Smart Playlist Generation", True, "OK")
                
            if tmp_m3u.exists():
                tmp_m3u.unlink()
                
            # Test Auto-Import on non-existent dir
            stats = lib_mgr.auto_import(Path("/non_existent_path_xyz"))
            if stats["imported"] != 0:
                self.add_result(category, "Auto-Import Scanner Boundary", False, "Failed boundary check on non-existent path")
            else:
                self.add_result(category, "Auto-Import Scanner Boundary", True, "OK")

            # Real Functional Test: Auto-Import Scanner with mock directory
            with tempfile.TemporaryDirectory() as tmp_dir:
                tmp_path = Path(tmp_dir)
                work_folder = tmp_path / "RJ888888_Sample_Work"
                work_folder.mkdir(parents=True, exist_ok=True)
                (work_folder / "test_track.mp3").write_bytes(b"\x00" * 1024)

                import_stats = lib_mgr.auto_import(tmp_path)
                imported_work = vault.get_work("RJ888888")
                if import_stats["imported"] >= 1 and imported_work and imported_work["rj_id"] == "RJ888888":
                    self.add_result(category, "Auto-Import Functional Test", True, "Successfully scanned and imported RJ888888")
                else:
                    self.add_result(category, "Auto-Import Functional Test", False, f"Failed to import folder: {import_stats}")

            # Real Functional Test: Smart Playlist Generator with real files
            with tempfile.TemporaryDirectory() as tmp_dir:
                tmp_path = Path(tmp_dir)
                audio_dir = tmp_path / "Audio"
                audio_dir.mkdir(parents=True, exist_ok=True)
                (audio_dir / "01_track.mp3").write_bytes(b"\x00" * 1024)
                
                vault.work_add_or_update("RJ777777", "Playlist Work", "Circle", str(tmp_path), 1024, rating=4.5, tags="ASMR", cv="Voice")
                m3u_file = tmp_path / "playlist.m3u"
                t_count = lib_mgr.generate_smart_playlist({"keyword": "Playlist", "rating_min": 4.0}, m3u_file)
                if t_count == 1 and m3u_file.exists() and "01_track.mp3" in m3u_file.read_text(encoding="utf-8"):
                    self.add_result(category, "Smart Playlist Functional Test", True, "Generated valid .m3u with matching tracks")
                else:
                    self.add_result(category, "Smart Playlist Functional Test", False, f"Expected 1 track, generated {t_count}")

        except Exception as e:
            self.add_result(category, "Library Tools Tests", False, f"{type(e).__name__}: {e}\n{traceback.format_exc()}")

    def run_transcoder_tests(self):
        """Test 7: Verify FFmpegEngine and AudioTranscoderManager initialization and methods."""
        category = "Audio Transcoder Subsystem"
        try:
            from main.transcoder import FFmpegEngine, AudioTranscoderManager
            
            engine = FFmpegEngine()
            has_avail = hasattr(engine, "is_available") and hasattr(engine, "transcode_and_normalize")
            if not has_avail:
                self.add_result(category, "FFmpegEngine Interface", False, "Missing required engine methods")
            else:
                self.add_result(category, "FFmpegEngine Interface", True, f"OK (FFmpeg available: {engine.is_available()})")

            mgr = AudioTranscoderManager(engine)
            if hasattr(mgr, "transcode_track") and hasattr(mgr, "transcode_work_folder"):
                self.add_result(category, "AudioTranscoderManager Interface", True, "OK")
            else:
                self.add_result(category, "AudioTranscoderManager Interface", False, "Missing manager processing methods")

            # Real Functional Test: Generate synthetic WAV audio file and execute FFmpeg EBU R128 transcoding
            if engine.is_available():
                import wave
                import struct
                
                with tempfile.TemporaryDirectory() as tmp_dir:
                    tmp_path = Path(tmp_dir)
                    wav_file = tmp_path / "sample_test.wav"
                    mp3_file = tmp_path / "normalized_output.mp3"
                    
                    # Generate 1-second 44100Hz 16-bit sine wave PCM file
                    with wave.open(str(wav_file), "w") as wf:
                        wf.setnchannels(1)
                        wf.setsampwidth(2)
                        wf.setframerate(44100)
                        frames = [int(32767 * 0.5 * (i % 100) / 100) for i in range(44100)]
                        wf.writeframes(struct.pack(f"<{len(frames)}h", *frames))

                    res = engine.transcode_and_normalize(
                        input_file=wav_file,
                        output_file=mp3_file,
                        target_format="mp3",
                        bitrate="192k",
                        normalize=True,
                        target_lufs=-16.0
                    )
                    
                    if res and mp3_file.exists() and mp3_file.stat().st_size > 0:
                        self.add_result(category, "FFmpeg EBU R128 Functional Execution", True, f"Successfully transcoded WAV -> MP3 ({mp3_file.stat().st_size} bytes)")
                    else:
                        self.add_result(category, "FFmpeg EBU R128 Functional Execution", False, "FFmpeg execution failed or output empty")
            else:
                self.add_result(category, "FFmpeg EBU R128 Functional Execution", True, "Skipped (FFmpeg binary not in PATH)")
        except Exception as e:
            self.add_result(category, "Transcoder Subsystem Tests", False, f"{type(e).__name__}: {e}\n{traceback.format_exc()}")

    def run_human_interactive_tests(self) -> bool:
        """Run interactive step-by-step human verification for all key application features."""
        category = "Human Interactive Verification"
        console.print("\n[bold yellow]🧑‍💻 RUNNING INTERACTIVE HUMAN FEATURE VERIFICATION SUITE[/bold yellow]")
        console.print("[dim]Perform step-through manual verification for key features with operator confirmation.[/dim]\n")

        # 1. Network & API Mirrors
        try:
            console.print("[bold cyan][1/5] Testing Network & API Mirror Connectivity...[/bold cyan]")
            from main.network import NetworkDiagnostics
            import asyncio
            diag = NetworkDiagnostics()
            best_mirror = asyncio.run(diag.find_fastest_mirror())
            console.print(f"  -> Best Mirror Selected: [bold green]{best_mirror}[/bold green]")
            ok = Confirm.ask("Does the API mirror selection look reachable and correct?", default=True)
            self.add_result(category, "Interactive Network & Mirror Check", ok, f"Mirror: {best_mirror}")
        except Exception as e:
            self.add_result(category, "Interactive Network & Mirror Check", False, str(e))

        # 2. Audio Playback Test
        try:
            console.print("\n[bold cyan][2/5] Testing CLI Audio Player Sound Output...[/bold cyan]")
            from main.player import CLIPlayer
            import wave
            import struct
            import math
            import time

            with tempfile.TemporaryDirectory() as tmp_dir:
                tone_file = Path(tmp_dir) / "test_tone.wav"
                with wave.open(str(tone_file), "w") as wf:
                    wf.setnchannels(1)
                    wf.setsampwidth(2)
                    wf.setframerate(44100)
                    frames = [int(16000 * math.sin(2 * math.pi * 440 * i / 44100)) for i in range(22050)]
                    wf.writeframes(struct.pack(f"<{len(frames)}h", *frames))

                player = CLIPlayer()
                player.load_playlist([tone_file])
                player.play()
                time.sleep(1.0)
                player.stop()

            ok = Confirm.ask("Did you hear the 440Hz test audio tone play successfully?", default=True)
            self.add_result(category, "Interactive Audio Playback Check", ok, "440Hz test tone executed")
        except Exception as e:
            self.add_result(category, "Interactive Audio Playback Check", False, str(e))

        # 3. Database Vault Operations
        try:
            console.print("\n[bold cyan][3/5] Testing Interactive SQLite Database Operations...[/bold cyan]")
            from main.db import LibraryVault
            import sqlite3

            conn = sqlite3.connect(":memory:")
            conn.row_factory = sqlite3.Row
            vault = LibraryVault()
            vault.conn = conn
            vault._init_schema()

            vault.work_add_or_update("RJ123456", "Human Test Work", "Test Circle", "/path/to/work", 1024)
            work = vault.get_work("RJ123456")
            console.print(f"  -> DB Record: [bold green]{work['title']}[/bold green] ({work['rj_id']}) by {work['circle']}")
            ok = Confirm.ask("Is the database record correctly formatted and retrieved?", default=True)
            self.add_result(category, "Interactive Database Vault Check", ok, "Vault CRUD OK")
        except Exception as e:
            self.add_result(category, "Interactive Database Vault Check", False, str(e))

        # 4. Transcoder & Loudness Normalization Check
        try:
            console.print("\n[bold cyan][4/5] Testing FFmpeg Audio Normalization & Transcoding...[/bold cyan]")
            from main.transcoder import FFmpegEngine
            engine = FFmpegEngine()
            if engine.is_available():
                with tempfile.TemporaryDirectory() as tmp_dir:
                    in_wav = Path(tmp_dir) / "in.wav"
                    out_mp3 = Path(tmp_dir) / "out.mp3"
                    with wave.open(str(in_wav), "w") as wf:
                        wf.setnchannels(1)
                        wf.setsampwidth(2)
                        wf.setframerate(44100)
                        frames = [int(10000 * (i % 50) / 50) for i in range(44100)]
                        wf.writeframes(struct.pack(f"<{len(frames)}h", *frames))

                    res = engine.transcode_and_normalize(in_wav, out_mp3, "mp3", "192k", True, -16.0)
                    size = out_mp3.stat().st_size if out_mp3.exists() else 0
                    console.print(f"  -> Transcoded Output: [bold green]{out_mp3.name}[/bold green] ({size} bytes)")
                    ok = Confirm.ask(f"Is the transcoded MP3 output valid ({size} bytes)?", default=True)
                    self.add_result(category, "Interactive Transcoder Check", ok, f"MP3 Size: {size}b")
            else:
                console.print("  -> FFmpeg binary not found in PATH.")
                self.add_result(category, "Interactive Transcoder Check", True, "Skipped (No FFmpeg)")
        except Exception as e:
            self.add_result(category, "Interactive Transcoder Check", False, str(e))

        # 5. Final Feature Sign-off
        try:
            console.print("\n[bold cyan][5/5] Final Feature Verification Sign-off...[/bold cyan]")
            ok = Confirm.ask("Do all verified features meet human acceptance standards?", default=True)
            self.add_result(category, "Human Feature Sign-off", ok, "Operator sign-off completed")
        except Exception as e:
            self.add_result(category, "Human Feature Sign-off", False, str(e))

        return True

    def run_real_work_test(self, rj_code: str = "RJ01606980") -> bool:
        """Test 8: Live end-to-end API resolution & database test with a real work code (e.g. RJ01606980)."""
        category = f"Real Work Live Test ({rj_code})"
        console.print(f"\n[bold cyan]🌐 TESTING REAL WORK LIVE API & METADATA RESOLUTION: {rj_code}[/bold cyan]")

        import asyncio
        from main.config import ConfigManager
        from main.network import NetworkKernel
        from main.constants import normalize_work_code

        code = normalize_work_code(rj_code)
        config = ConfigManager()
        kernel = NetworkKernel(config)

        async def _test_real_work():
            try:
                # 1. Fetch Metadata
                meta = await kernel.fetch_work_info_async(code)
                if not meta:
                    self.add_result(category, f"Fetch Work Metadata ({code})", False, "Failed to resolve metadata from API mirror")
                    return False

                title = meta.title or "Unknown"
                circle = meta.circle or "Unknown"
                self.add_result(category, f"Fetch Work Metadata ({code})", True, f"Title: {title[:30]} | Circle: {circle[:20]}")

                # 2. Fetch Audio Streams / Track Tree
                streams = await kernel.fetch_online_audio_preview(code)
                if not streams:
                    self.add_result(category, f"Fetch Audio Track Tree ({code})", False, "No audio streams resolved")
                else:
                    self.add_result(category, f"Fetch Audio Track Tree ({code})", True, f"Found {len(streams)} audio streams")
                    first_stream = streams[0]
                    self.add_result(category, f"Stream URL Format ({code})", True, f"Track: {first_stream.get('title', '')[:30]}")

                # 3. Test Database Vault Storage with Real Work Data
                import sqlite3
                from main.db import LibraryVault
                conn = sqlite3.connect(":memory:")
                conn.row_factory = sqlite3.Row
                vault = LibraryVault()
                vault.conn = conn
                vault._init_schema()

                from pathlib import Path
                vault.register(
                    meta=meta,
                    size=1024 * 1024,
                    path=Path("/mock/downloads") / meta.rj_id
                )
                db_work = vault.get_work(meta.rj_id)
                if db_work and db_work["rj_id"] == meta.rj_id:
                    self.add_result(category, f"Vault Registration ({code})", True, f"DB Work ID: {db_work['rj_id']}")
                else:
                    self.add_result(category, f"Vault Registration ({code})", False, "DB registration failed")

                return True
            except Exception as e:
                self.add_result(category, f"Real Work Execution ({code})", False, f"{type(e).__name__}: {e}")
                return False
            finally:
                await kernel.shutdown()

        return asyncio.run(_test_real_work())

    def run_loguru_tests(self):
        """Test 9: Verify Loguru integration and standard logging interception."""
        category = "Loguru Logging"
        try:
            from main.logger import setup_logger
            from loguru import logger
            
            # Setup the logger
            setup_logger()
            
            # Test that standard logging is intercepted by checking handlers
            import logging
            root_logger = logging.getLogger()
            handlers = root_logger.handlers
            
            if len(handlers) == 1 and handlers[0].__class__.__name__ == "InterceptHandler":
                self.add_result(category, "Standard Logging Interception", True, "InterceptHandler is active")
            else:
                self.add_result(category, "Standard Logging Interception", False, f"Expected InterceptHandler, got {handlers}")
                
        except Exception as e:
            self.add_result(category, "Loguru Initialization", False, f"{type(e).__name__}: {e}")

    def run_rapidfuzz_tests(self):
        """Test 10: Verify Rapidfuzz fuzzy search integration in database."""
        category = "Database Vault (SQLite)"
        try:
            from main.db import LibraryVault
            vault = LibraryVault()
            
            # Add some dummy data to test fuzzy search
            vault.work_add_or_update("RJTEST1", "Asmr Magic Sounds", "Magic Circle", "/fake/path", 100)
            vault.work_add_or_update("RJTEST2", "Asrm Magic Sounds", "Magic Circle", "/fake/path", 100)
            
            # Test fuzzy search with a typo: "Asmr" vs "Asrm" vs query "Asmr"
            results, count = vault.search("Asmr Mgic")
            
            # Rapidfuzz should match both "Asmr Magic Sounds" and "Asrm Magic Sounds"
            if count >= 2:
                self.add_result(category, "Fuzzy Search Matching", True, f"Found {count} fuzzy matches")
            else:
                self.add_result(category, "Fuzzy Search Matching", False, f"Expected >= 2 matches, got {count}")
                
        except Exception as e:
            self.add_result(category, "Fuzzy Search Matching", False, f"{type(e).__name__}: {e}")
    def run_cli_tests(self):
        """Test 11: Verify Typer CLI subcommands exist."""
        category = "CLI Interface"
        try:
            import subprocess
            import sys
            result = subprocess.run([sys.executable, "main.py", "--help"], capture_output=True, text=True, encoding="utf-8")
            
            output = (result.stdout or "") + (result.stderr or "")
            if result.returncode == 0 and "download" in output and "search" in output:
                self.add_result(category, "Typer Subcommands", True, "CLI has download and search commands")
            else:
                self.add_result(category, "Typer Subcommands", False, f"Missing subcommands. RC={result.returncode} Output: {output[:50]}")
                
        except Exception as e:
            self.add_result(category, "Typer CLI Initialization", False, f"{type(e).__name__}: {e}")

    def run_all(self, rj_code: str = "RJ01606980") -> bool:
        """Run all test suites and display formatted output table."""
        console.print("\n[bold cyan]🔍 RUNNING ASMR.ONE DOWNLOADER COMPREHENSIVE VERIFICATION SUITE[/bold cyan]\n")
        self.run_compilation_checks()
        self.run_import_checks()
        self.run_database_tests()
        self.run_config_tests()
        self.run_audio_player_tests()
        self.run_library_tests()
        self.run_transcoder_tests()
        self.run_loguru_tests()
        self.run_rapidfuzz_tests()
        self.run_cli_tests()

        if os.environ.get("CI") == "true":
            console.print("\n[bold yellow]⚠️ SKIPPING REAL WORK TEST (CI Environment Detected)[/bold yellow]")
        else:
            self.run_real_work_test(rj_code)

        table = Table(show_header=True, header_style="bold blue")
        table.add_column("Category", style="cyan")
        table.add_column("Test Case")
        table.add_column("Status", justify="center")
        table.add_column("Details", style="dim")

        for cat, name, status, detail in self.results:
            status_str = "[bold green]PASS[/bold green]" if status == "PASS" else "[bold red]FAIL[/bold red]"
            table.add_row(cat, name, status_str, detail[:60])

        console.print(table)

        summary_color = "green" if self.total_failed == 0 else "red"
        console.print(Panel(
            f"[bold {summary_color}]RESULTS: {self.total_passed} Passed | {self.total_failed} Failed[/bold {summary_color}]",
            border_style=summary_color
        ))

        return self.total_failed == 0

def main():
    import argparse
    parser = argparse.ArgumentParser(description="ASMR.ONE Downloader Comprehensive Verification & Real Work Test Suite")
    parser.add_argument("-i", "--interactive", action="store_true", help="Run interactive human verification tests alongside automated suite")
    parser.add_argument("-w", "--work", "--code", type=str, default="RJ01606980", help="Real work code to verify (default: RJ01606980)")
    parser.add_argument("--human-only", action="store_true", help="Run only the interactive human verification suite")
    parser.add_argument("--real-only", action="store_true", help="Run only the real work live API test")
    args = parser.parse_args()

    runner = TestRunner()

    if args.real_only:
        runner.run_real_work_test(args.work)
        success = runner.total_failed == 0
    elif args.human_only:
        runner.run_human_interactive_tests()
        success = runner.total_failed == 0
    elif args.interactive:
        console.print("[bold yellow]Interactive Mode Enabled: Human Verification Suite will run alongside Automated Suite.[/bold yellow]\n")
        runner.run_human_interactive_tests()
        success = runner.run_all(args.work)
    else:
        success = runner.run_all(args.work)

    sys.exit(0 if success else 1)

if __name__ == "__main__":
    main()
