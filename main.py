import os
os.environ['PYGAME_HIDE_SUPPORT_PROMPT'] = 'hide'
import sys
import time
import json
import asyncio
from pathlib import Path
from typing import List, Optional

if sys.platform == 'win32':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
        sys.stderr.reconfigure(encoding='utf-8')
    except Exception:
        pass

import typer
from rich.console import Console
from rich.panel import Panel
from rich.prompt import Confirm

from main.constants import *
from main.app import Mainframe
from main.network import NetworkDiagnostics, NetworkKernel
from main.orchestrator import Orchestrator
from main.models import WorkMetadata
from main.app import get_track_lookup_id, get_source_code
from main.constants import normalize_work_code, get_circle_name, get_localized_tag_name
from main.logger import setup_logger, logger

app = typer.Typer(help="ASMR.ONE Downloader", no_args_is_help=False, invoke_without_command=True)
console = Console()

def check_for_updates(config) -> None:
    """Checks the GitHub API for a new release tag."""
    import urllib.request
    
    last_checked = getattr(config, 'last_update_check', 0.0)
    if time.time() - last_checked < 86400:
        return
        
    try:
        url = f"https://api.github.com/repos/{GITHUB_REPO}/releases/latest"
        req = urllib.request.Request(url, headers={'User-Agent': 'ASMR-Downloader'})
        with urllib.request.urlopen(req, timeout=3) as response:
            data = json.loads(response.read().decode())
            latest_version = data.get("tag_name", "")
            
            if latest_version:
                config.last_update_check = time.time()
                config.save()
                
                clean_current = APP_VERSION.lstrip('v')
                clean_latest = latest_version.lstrip('v')
                has_update = False
                try:
                    from packaging import version
                    has_update = version.parse(clean_latest) > version.parse(clean_current)
                except Exception:
                    has_update = (clean_latest != clean_current)

                if has_update:
                    console.print(f"\n[bold yellow]⚠ UPDATE AVAILABLE: {latest_version} (Current: {APP_VERSION})[/bold yellow]")
                    console.print(f"[cyan]Download at: https://github.com/{GITHUB_REPO}/releases/latest[/cyan]\n")
                    time.sleep(2)
    except Exception:
        pass

def get_mainframe(
    all_auto: bool = False,
    dry_run: bool = False,
    output: Optional[Path] = None,
    proxy: Optional[str] = None,
    no_playlist: bool = False,
    segmented_threshold: Optional[int] = None,
    segmented_chunks: Optional[int] = None,
    auto_extract: bool = False,
    no_auto_extract: bool = False,
    throttle_schedule: Optional[str] = None,
    throttle_limit: Optional[float] = None
) -> Mainframe:
    app_instance = Mainframe()
    app_instance.auto_all = all_auto
    app_instance.dry_run = dry_run
    
    config_dirty = False
    if output:
        app_instance.config.output_dir = output
        config_dirty = True
        
    if proxy:
        app_instance.config.proxy = proxy
        config_dirty = True

    if no_playlist:
        app_instance.config.create_playlist = False
        config_dirty = True
        
    if segmented_threshold is not None:
        app_instance.config.segmented_download_threshold_mb = segmented_threshold
        config_dirty = True

    if segmented_chunks is not None:
        app_instance.config.segmented_download_chunks = segmented_chunks
        config_dirty = True

    if auto_extract:
        app_instance.config.auto_extract_archives = True
        config_dirty = True
    elif no_auto_extract:
        app_instance.config.auto_extract_archives = False
        config_dirty = True

    if throttle_schedule:
        app_instance.config.throttle_enabled = True
        app_instance.config.throttle_active_hours = throttle_schedule
        config_dirty = True

    if throttle_limit is not None:
        app_instance.config.throttle_limit_mbps = throttle_limit
        config_dirty = True

    if config_dirty:
        app_instance.config.save()
    
    if getattr(app_instance.config, 'dns', None) == "auto":
        fastest_dns = asyncio.run(NetworkDiagnostics.scan_best_dns(app_instance.config.proxy))
        app_instance.config.dns = fastest_dns or ""
        
    return app_instance

@app.callback(invoke_without_command=True)
def main_callback(
    ctx: typer.Context,
    verbose: bool = typer.Option(False, "--verbose", help="Enable verbose (DEBUG) logging"),
    update: bool = typer.Option(False, "-u", "--update", help="Check and apply updates from GitHub"),
    check_code: bool = typer.Option(False, "--check-code", help="Run the automated test suite"),
    version: bool = typer.Option(False, "-v", "--version", help="Show version information"),
    resume: bool = typer.Option(False, "--resume", help="Resume pending downloads from queue"),
    daemon: bool = typer.Option(False, "--daemon", help="Run in background daemon mode (polls queue infinitely)")
):
    setup_logger(verbose=verbose)
    if verbose:
        logger.debug("Verbose logging enabled")
        
    if version:
        console.print(f"asmr {APP_VERSION}")
        raise typer.Exit()
        
    if update:
        from main.updater import GitHubUpdater
        updater = GitHubUpdater()
        has_update, latest_ver, notes, zip_url = updater.check_for_updates()
        if has_update:
            console.print(f"[bold green]New update found: {latest_ver} (Current: {APP_VERSION})[/bold green]")
            preview_notes = notes[:300] + ('...' if len(notes) > 300 else '')
            console.print(f"[dim]{preview_notes}[/dim]\n")
            if Confirm.ask("Do you want to update now?"):
                updater.perform_self_update(zip_url)
        else:
            console.print(f"[green]You are running the latest version ({APP_VERSION}).[/green]")
        raise typer.Exit()

    if check_code:
        import verify
        saved_argv = sys.argv[:]
        try:
            sys.argv = [sys.argv[0]]
            verify.main()
        finally:
            sys.argv = saved_argv
        raise typer.Exit()

    if ctx.invoked_subcommand is None:
        app_instance = get_mainframe()
        if not resume:
            check_for_updates(app_instance.config)
            
            fastest_mirror = asyncio.run(NetworkDiagnostics.test_mirrors(app_instance.config.proxy, getattr(app_instance.config, 'dns', None)))
            if not fastest_mirror:
                console.print("\n[bold red][FATAL] All API mirrors are unreachable.[/bold red]")
                msg = (
                    "[bold yellow]ASMR.ONE is actively region-blocked outside of East Asia.[/bold yellow]\n\n"
                    "If you are outside Japan or China, you MUST use a VPN or proxy.\n"
                    "We highly recommend using [bold cyan]Cloudflare WARP[/bold cyan] to bypass this:\n\n"
                    "  1. Download WARP from [u cyan]https://one.one.one.one/[/u cyan]\n"
                    "  2. Open the app settings (gear icon)\n"
                    "  3. Select [bold white]Traffic and DNS (UDP)[/bold white] (not just DNS)\n"
                    "  4. Connect and run this downloader again.\n\n"
                    "[dim]Alternatively, configure a custom proxy in config.json.[/dim]"
                )
                console.print(Panel(msg, title="[bold red]Connection Blocked[/bold red]", border_style="red", expand=False))
                sys.exit(1)
            app_instance.config.mirror = fastest_mirror
            app_instance.config.save()
            time.sleep(1)
            
        if resume:
            app_instance.process_queue()
        elif daemon:
            console.print("[green]Daemon mode started. Polling queue every 10 seconds. Press Ctrl+C to stop.[/green]")
            while True:
                if app_instance.db.queue_get_pending():
                    app_instance.process_queue()
                time.sleep(10)
        else:
            app_instance.menu_loop()


@app.command("download")
def download_cmd(
    rj_codes: List[str] = typer.Argument(None, help="Directly download specific work codes"),
    batch: Optional[Path] = typer.Option(None, "-b", "--batch", help="Path to a text file containing work codes"),
    all_auto: bool = typer.Option(False, "-a", "--all", help="Download all files automatically"),
    dry_run: bool = typer.Option(False, "--dry-run", help="Show what would be downloaded without actually downloading"),
    aria2: Optional[bool] = typer.Option(None, "--aria2/--no-aria2", help="Force enable or disable aria2 download acceleration"),
):
    """Download specific ASMR works or a batch from a file."""
    app_instance = get_mainframe(all_auto=all_auto, dry_run=dry_run)
    if aria2 is not None:
        app_instance.config.use_aria2 = aria2
    codes = []
    if rj_codes:
        codes.extend(rj_codes)
    if batch:
        try:
            with open(batch, 'r', encoding='utf-8') as f:
                codes.extend([line.strip() for line in f if line.strip()])
        except Exception as e:
            console.print(f"[red]Failed to read batch file: {e}[/red]")
            raise typer.Exit(code=1)
    
    added = 0
    if not all_auto and not batch and rj_codes:
        # Interactive mode
        for code in set(rj_codes):
            work_code = normalize_work_code(code)
            if not work_code:
                continue
            if app_instance.db.get_work(work_code):
                console.print(f"[yellow]Skipping {work_code}: Already in library.[/yellow]")
                continue
            import asyncio
            asyncio.run(app_instance._run_job_safe(work_code))
        return
        
    for code in set(codes):
        work_code = normalize_work_code(code)
        if not work_code:
            continue
        if app_instance.db.get_work(work_code):
            console.print(f"[yellow]Skipping {work_code}: Already in library.[/yellow]")
            continue
        app_instance.db.queue_add(work_code)
        added += 1
    
    if added > 0 or app_instance.db.queue_get_pending():
        app_instance.process_queue()
    else:
        console.print("[yellow]No valid or new work codes found to download.[/yellow]")

@app.command("search")
def search_cmd(
    keyword: Optional[str] = typer.Argument(None, help="Keyword to search"),
    tag: Optional[str] = typer.Option(None, "-t", "--tag", help="Search by tag"),
    va: Optional[str] = typer.Option(None, "--va", help="Search by VA"),
    circle: Optional[str] = typer.Option(None, "--circle", help="Search by Circle")
):
    """Search ASMR.ONE online for works."""
    app_instance = get_mainframe()
    tokens: List[str] = []
    if tag:
        tokens.extend(t if t.startswith("$") else f"$tagw:{t}$" for t in tag.split())
    if va:
        tokens.append(va if va.startswith("$") else f"$va:{va}$")
    if circle:
        tokens.append(circle if circle.startswith("$") else f"$circle:{circle}$")
    if keyword:
        tokens.append(keyword.strip())
    combined = " ".join(t for t in tokens if t).strip()
    if combined:
        app_instance.search_online_works(combined)
    else:
        console.print("[red]Please provide a search term.[/red]")

@app.command("player")
def player_cmd(code_or_path: str = typer.Argument(..., help="RJ code or folder path to play")):
    """Launch CLI audio player for a work code or folder path."""
    app_instance = get_mainframe()
    path_arg = Path(code_or_path)
    if path_arg.exists():
        tracks = sorted([f for f in path_arg.rglob('*') if f.is_file() and f.suffix.lower() in ('.mp3', '.flac', '.wav', '.ogg', '.m4a')])
        if tracks:
            app_instance.media_player_loop(tracks)
        else:
            console.print(f"[yellow]No audio files found in {path_arg}[/yellow]")
    else:
        work_code = normalize_work_code(code_or_path.upper()) or code_or_path.upper()
        work = app_instance.db.get_work(work_code)
        if work and work['local_path']:
            p = Path(work['local_path'])
            if p.exists():
                tracks = sorted([f for f in p.rglob('*') if f.is_file() and f.suffix.lower() in ('.mp3', '.flac', '.wav', '.ogg', '.m4a')])
                if tracks:
                    app_instance.media_player_loop(tracks)
                else:
                    console.print(f"[yellow]No audio files found for work {work_code}[/yellow]")
            else:
                console.print(f"[red]Local folder for {work_code} does not exist.[/red]")
        else:
            console.print(f"[red]Work {work_code} not found in library.[/red]")

@app.command("export")
def export_cmd(file: Path = typer.Argument(..., help="Export to CSV or JSON")):
    """Export the library to a CSV or JSON file."""
    app_instance = get_mainframe()
    ext = file.suffix.lower()
    if ext not in ['.csv', '.json']:
        console.print("[red]Export file must end with .csv or .json[/red]")
        raise typer.Exit(code=1)
    
    if app_instance.db.export_library(file):
        console.print(f"[green]Successfully exported library to {file}[/green]")
    else:
        console.print(f"[red]Failed to export library to {file}[/red]")
        raise typer.Exit(code=1)

@app.command("test")
def test_cmd():
    """Test all API mirrors and display detailed latency and error information."""
    app_instance = get_mainframe()
    console.print("\n[yellow]Pinging all API mirrors...[/yellow]")
    from rich.table import Table
    results = asyncio.run(NetworkDiagnostics.get_all_latencies(app_instance.config.proxy, getattr(app_instance.config, 'dns', None)))
    table = Table(show_header=True, header_style="bold blue")
    table.add_column("Mirror")
    table.add_column("Latency", justify="right")
    table.add_column("Status")
    table.add_column("Global (UptimeRobot)", justify="center")
    
    for mirror, latency, err, global_status in results:
        if latency != float('inf'):
            ms = f"{latency*1000:.0f} ms"
            status = "[green]Online[/green]"
        else:
            ms = "Error"
            status = f"[red]{err}[/red]"
        
        g_status = "-"
        if global_status:
            if "UP" in global_status:
                g_status = f"[green]{global_status}[/green]"
            elif "DOWN" in global_status:
                g_status = f"[red]{global_status}[/red]"
            else:
                g_status = global_status

        table.add_row(mirror, ms, status, g_status)
    console.print(table)

@app.command("list")
def list_cmd(rj_codes: List[str] = typer.Argument(..., help="RJ codes to list tracks for")):
    """Fetch and print track list for a work code without downloading."""
    app_instance = get_mainframe()
    
    async def list_rj(work_code):
        kernel = NetworkKernel(app_instance.config)
        try:
            meta_raw = await kernel.fetch(f"/api/workInfo/{work_code}")
            if not meta_raw:
                console.print(f"[red]Work {work_code} not found on server.[/red]")
                return
            track_lookup_id = get_track_lookup_id(meta_raw, work_code)
            tracks_raw = await kernel.fetch(f"/api/tracks/{track_lookup_id}?v=2")
            if not tracks_raw:
                console.print(f"[red]Failed to fetch tracks for {work_code}[/red]")
                return
            
            orc = Orchestrator(kernel, app_instance.config, app_instance.db)
            source_code = get_source_code(meta_raw, work_code)
            
            meta = WorkMetadata(
                rj_id=source_code,
                title=meta_raw.get('title', 'Unknown'),
                circle=get_circle_name(meta_raw),
                cv=[v['name'] for v in meta_raw.get('vas', [])],
                tags=[get_localized_tag_name(t, getattr(app_instance.config, 'tag_language_priority', None)) for t in meta_raw.get('tags', [])],
                price=meta_raw.get('price', 0),
                source_url=meta_raw.get('source_url', ''),
                dl_count=meta_raw.get('dl_count', 0),
                rating=meta_raw.get('rate_average_2dp', 0.0),
                release_date=meta_raw.get('release_date', ''),
                cover_url=meta_raw.get('mainCoverUrl', '')
            )
            root = orc.get_save_path(meta)
            hierarchy = orc.parse_hierarchy(tracks_raw, root, root)
            from main.ui.art import render_cover_art
            local_cover = root / "cover.jpg"
            if local_cover.is_file():
                art = render_cover_art(local_cover, max_width=32, max_height=16)
                if art:
                    console.print(art)
            app_instance.print_hierarchy(meta, hierarchy)
        finally:
            await kernel.shutdown()
    
    for code in rj_codes:
        work_code = normalize_work_code(code)
        if work_code:
            asyncio.run(list_rj(work_code))

@app.command("web")
def web_cmd(
    port_arg: Optional[int] = typer.Argument(None, help="Optional port to bind the web server (e.g. 8750)"),
    host: str = typer.Option("127.0.0.1", "--host", help="Host interface to bind the web server"),
    port: Optional[int] = typer.Option(None, "-p", "--port", help="Port to bind the web server (default: 8000)"),
    no_open: bool = typer.Option(False, "--no-open", help="Do not open the web UI in a browser automatically"),
):
    """Launch the local web dashboard and API server."""
    resolved_port = port if port is not None else (port_arg if port_arg is not None else 8000)
    if not (1 <= resolved_port <= 65535):
        console.print(f"[red]Invalid port {resolved_port}. Must be between 1 and 65535.[/red]")
        raise typer.Exit(code=2)

    if not (Path("server/main_server.py").is_file() and Path("web").is_dir()):
        console.print("[red]Web Workstation files are not included in this CLI-only package.[/red]")
        console.print("[yellow]Download the '-web.zip' release asset to use the Web UI.[/yellow]")
        raise typer.Exit(code=1)

    try:
        import fastapi  # noqa: F401
        import uvicorn
    except ImportError:
        console.print("[red]Web server dependencies (fastapi, uvicorn) are not installed.[/red]")
        console.print("[yellow]Install them with: pip install -r requirements-optional.txt[/yellow]")
        raise typer.Exit(code=1)

    import threading
    import webbrowser

    open_host = "127.0.0.1" if host in ("0.0.0.0", "::", "") else host
    url = f"http://{open_host}:{resolved_port}"
    timer = None
    if not no_open:
        timer = threading.Timer(1.0, lambda: webbrowser.open(url))
        timer.daemon = True
        timer.start()

    console.print(f"[green]Starting ASMR.ONE web server at {url}[/green]")
    os.environ["ASMR_WEB_HOST"] = host
    os.environ["ASMR_WEB_PORT"] = str(resolved_port)
    try:
        uvicorn.run("server.main_server:app", host=host, port=resolved_port, log_level="info")
    finally:
        if timer is not None:
            timer.cancel()


@app.command("update")
def update_cmd(
    check: bool = typer.Option(False, "--check", help="Check GitHub for a newer release without applying changes"),
    yes: bool = typer.Option(False, "-y", "--yes", help="Install available release without a confirmation prompt"),
    force: bool = typer.Option(False, "--force", help="Re-apply the latest published release even when versions match"),
):
    """Check for or install the latest published GitHub release."""
    from main.updater import GitHubUpdater

    updater = GitHubUpdater()
    console.print(f"[cyan]Checking GitHub releases for {GITHUB_REPO} (current: {APP_VERSION})...[/cyan]")
    has_update, latest_tag, release_notes, zip_url = updater.check_for_updates()

    if not zip_url:
        console.print(
            f"[yellow]No published GitHub release could be fetched for {GITHUB_REPO}. "
            f"Check your internet connection or use `git pull` on cloned installs.[/yellow]"
        )
        raise typer.Exit(code=1)

    if not has_update and not force:
        console.print(f"[green]Already running the latest published release ({latest_tag}).[/green]")
        return

    status_label = f"New release available: {latest_tag}" if has_update else f"Re-applying release: {latest_tag}"
    console.print(Panel(release_notes.strip()[:1200] or "No release notes provided.", title=status_label, border_style="cyan"))

    if check:
        console.print("[dim]Check-only mode enabled; no files were modified.[/dim]")
        return

    if not yes and not Confirm.ask(f"Download and apply {latest_tag} now?", default=True):
        console.print("[yellow]Update cancelled.[/yellow]")
        return

    ok = updater.perform_self_update(zip_url)
    if not ok:
        raise typer.Exit(code=1)


def main():
    try:
        app()
    except KeyboardInterrupt:
        console.print("\n\n[yellow]Interrupt received. Shutting down gracefully...[/yellow]")
        sys.exit(0)
    except Exception as e:
        msg = f"[bold red]An unexpected crash occurred:[/bold red]\n{e}\n\n[dim]Please check singularity.log for the full traceback.[/dim]"
        console.print(Panel(msg, title="[bold red]Application Crash[/bold red]", border_style="red", expand=False))
        sys.exit(1)

if __name__ == "__main__":
    main()
