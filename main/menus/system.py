import time
import asyncio
import importlib.util
from pathlib import Path
from rich.prompt import Prompt, Confirm
from rich.panel import Panel
from rich.table import Table

from main.constants import console, CONFIG_FILE, DB_FILE, APP_VERSION
from main.context import AppContext
from main.ui.common import clear

def show_statistics_dashboard(ctx: AppContext) -> None:
    """Show statistics dashboard."""
    clear()
    cnt, sz = ctx.db.get_summary()
    
    console.print(Panel.fit(
        "[bold cyan]📊 STATISTICS DASHBOARD[/bold cyan]",
        border_style="cyan"
    ))
    
    stats = Table.grid(expand=True)
    stats.add_column()
    stats.add_column(justify="right")
    
    stats.add_row("[cyan]Total Works:[/cyan]", f"[green]{cnt}[/green]")
    stats.add_row("[cyan]Library Size:[/cyan]", f"[green]{sz/1024**3:.2f} GB[/green]")
    stats.add_row("[cyan]Queue Length:[/cyan]", f"[green]{len(ctx.db.queue_get_pending())}[/green]")
    if cnt > 0:
        avg_size = sz / cnt / 1024**2
        stats.add_row("[cyan]Average Work Size:[/cyan]", f"[green]{avg_size:.1f} MB[/green]")
    
    console.print(Panel(stats, border_style="green"))
    
    Prompt.ask("\n[dim]Press Enter to continue...[/dim]")

def run_diagnostic(ctx: AppContext) -> None:
    """Run system diagnostic."""
    console.print("[bold]🔧 Running System Diagnostic...[/bold]\n")
    
    checks = [
        ("Config File", lambda: CONFIG_FILE.exists()),
        ("Database", lambda: DB_FILE.exists()),
        ("Output Directory", lambda: ctx.config.output_dir.exists()),
        ("Audio Tagging", lambda: importlib.util.find_spec("mutagen") is not None),
        ("Network Module", lambda: importlib.util.find_spec("aiohttp") is not None),
    ]
    
    all_pass = True
    for check_name, check_func in checks:
        try:
            result = check_func()
            status = "✓" if result else "✗"
            color = "green" if result else "red"
            console.print(f"  [{color}]{status}[/{color}] {check_name}")
            if not result:
                all_pass = False
            time.sleep(0.2)
        except Exception as e:
            console.print(f"  [red]✗[/red] {check_name} (Error: {e})")
            all_pass = False
    
    if all_pass:
        console.print("\n[green]✓ All systems operational![/green]")
    else:
        console.print("\n[yellow]⚠ Some issues detected. Check logs for details.[/yellow]")

def system_utilities_loop(ctx: AppContext) -> None:
    """Interactive System Utilities."""
    while True:
        clear()
        console.print("[bold cyan]🛠️ System Utilities & GitHub Tools[/bold cyan]\n")
        
        console.print("[1] Run Preflight Diagnostic")
        console.print("[2] Database Repair & Optimize")
        console.print("[3] Cache & Temp File Cleaner")
        console.print("[4] Network Mirror Test")
        console.print("[5] GitHub Self-Update Check")
        console.print("[6] GitHub Release Notes & Open Issues")
        console.print("[red][B] Back[/red]")
        
        choice = Prompt.ask("\nSelect", choices=["1", "2", "3", "4", "5", "6", "b", "B"], show_choices=False).lower()
        
        if choice == "1":
            run_diagnostic(ctx)
            Prompt.ask("\n[dim]Press Enter to continue...[/dim]")
        elif choice == "2":
            console.print("\n[yellow]Running PRAGMA integrity_check and VACUUM...[/yellow]")
            success, msg = ctx.db.repair_database()
            if success:
                console.print(f"[green]✓ {msg}[/green]")
            else:
                console.print(f"[red]✗ {msg}[/red]")
            Prompt.ask("\n[dim]Press Enter to continue...[/dim]")
        elif choice == "3":
            pending = ctx.db.queue_get_pending()
            active = ctx.db.queue_get_active()
            if pending or active:
                console.print("\n[red]⚠ WARNING: You have active or pending downloads in the queue.[/red]")
                if not Confirm.ask("Cleaning cache will wipe their temporary files and selections. Continue?"):
                    continue
            
            console.print("\n[yellow]Scanning for .tmp and selection files...[/yellow]")
            files_to_delete = []
            bytes_freed = 0
            for path in ctx.config.output_dir.rglob("*.tmp"):
                if path.is_file():
                    bytes_freed += path.stat().st_size
                    files_to_delete.append(path)
            cache_dir = Path(".cache")
            if cache_dir.exists():
                for path in cache_dir.glob("*.json"):
                    if path.is_file():
                        bytes_freed += path.stat().st_size
                        files_to_delete.append(path)
            
            if not files_to_delete:
                console.print("[green]✓ No cache files found. Everything is clean![/green]")
            else:
                mb_freed = bytes_freed / 1024 / 1024
                if Confirm.ask(f"[yellow]Found {len(files_to_delete)} temp files ({mb_freed:.2f} MB). Delete?[/yellow]", default=True):
                    for path in files_to_delete:
                        path.unlink()
                    console.print(f"[green]✓ Deleted {len(files_to_delete)} files.[/green]")
            
            Prompt.ask("\n[dim]Press Enter to continue...[/dim]")
        elif choice == "4":
            from main.network import NetworkDiagnostics
            console.print("\n[yellow]Pinging all API mirrors...[/yellow]")
            results = asyncio.run(NetworkDiagnostics.get_all_latencies(ctx.config.proxy, getattr(ctx.config, 'dns', None)))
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
            Prompt.ask("\n[dim]Press Enter to continue...[/dim]")
        elif choice == "5":
            from main.updater import GitHubUpdater
            updater = GitHubUpdater()
            has_update, latest_ver, notes, zip_url = updater.check_for_updates()
            if has_update:
                console.print(f"[bold green]New version available: {latest_ver} (Current: {APP_VERSION})[/bold green]")
                preview_notes = notes[:300] + ('...' if len(notes) > 300 else '')
                console.print(f"[dim]{preview_notes}[/dim]\n")
                if Confirm.ask("Do you want to apply this update now?"):
                    updater.perform_self_update(zip_url)
            else:
                console.print(f"[green]You are running the latest version ({APP_VERSION}).[/green]")
            Prompt.ask("\n[dim]Press Enter to continue...[/dim]")
        elif choice == "6":
            from main.github_cli import GitHubCLIHelper
            gh_helper = GitHubCLIHelper()
            gh_helper.display_latest_release_notes()
            console.print("")
            gh_helper.display_open_issues()
            Prompt.ask("\n[dim]Press Enter to continue...[/dim]")
        elif choice == "b":
            break
