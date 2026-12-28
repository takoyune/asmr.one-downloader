import asyncio
from pathlib import Path
from rich.prompt import Prompt, Confirm
from rich.panel import Panel

from main.constants import console
from main.context import AppContext
from main.network import NetworkKernel
from main.ui.common import clear, draw_header

def library_tools_loop(ctx: AppContext) -> None:
    """Interactive UI for Category 3 Library Management Tools."""
    from main.library import LibraryManager
    created_kernel = ctx.kernel is None
    kernel = ctx.kernel or NetworkKernel(ctx.config)
    lib_mgr = LibraryManager(ctx.db, kernel)
    try:
        _library_tools_menu(ctx, lib_mgr)
    finally:
        if created_kernel and kernel.session and not kernel.session.closed:
            try:
                asyncio.run(kernel.shutdown())
            except Exception:
                pass


def _library_tools_menu(ctx: AppContext, lib_mgr) -> None:
    
    while True:
        clear()
        draw_header(ctx)
        console.print("  [bold cyan]📚 Library Management & Maintenance Tools[/bold cyan]\n")
        console.print("  [bold cyan]\\[1][/bold cyan] Auto-Sync Online Metadata (Pull tags, ratings, CVs)")
        console.print("  [bold cyan]\\[2][/bold cyan] Library Health Auditor (Check missing files, duplicates, empty folders)")
        console.print("  [bold cyan]\\[3][/bold cyan] Generate Dynamic Smart Playlist (.m3u)")
        console.print("  [bold cyan]\\[4][/bold cyan] Local Storage Auto-Import (Scan directory for RJ folders)")
        console.print("  [bold cyan]\\[5][/bold cyan] Check for Lossless / Quality Upgrades (Find FLAC/WAV for existing MP3)")
        console.print("  [bold red]\\[X][/bold red] Return to Main Menu\n")
        
        sub = Prompt.ask("Select", choices=["1", "2", "3", "4", "5", "x", "X"], show_choices=False).lower()
        
        if sub == "x":
            break
            
        elif sub == "1":
            console.print("\n[yellow]Starting online metadata sync for local works...[/yellow]")
            def pg_callback(curr, tot, code):
                console.print(f"Syncing [{curr}/{tot}]: {code}...", end="\r")
            stats = lib_mgr.sync_metadata(progress_callback=pg_callback)
            console.print(f"\n[green]Sync complete![/green] Updated: {stats['updated']} | Failed: {stats['failed']}")
            Prompt.ask("\n[dim]Press Enter to return...[/dim]", default="")
            
        elif sub == "2":
            console.print("\n[yellow]Auditing library health against local disk...[/yellow]")
            rep = lib_mgr.audit_health()
            console.print(Panel(
                f"[red]Missing Work Folders:[/red] {len(rep['missing'])}\n"
                f"[yellow]Empty Audio Folders:[/yellow] {len(rep['corrupted'])}\n"
                f"[magenta]Duplicate Path References:[/magenta] {len(rep['duplicates'])}",
                title="Health Audit Summary"
            ))
            if rep['missing']:
                console.print("\n[bold red]Missing Works:[/bold red]")
                for item in rep['missing'][:5]:
                    console.print(f"  • {item['rj_id']} — {item['title'][:40]}")
                if len(rep['missing']) > 5:
                    console.print(f"  ...and {len(rep['missing']) - 5} more.")
            Prompt.ask("\n[dim]Press Enter to return...[/dim]", default="")
            
        elif sub == "3":
            console.print("\n[bold cyan]Generate Smart Playlist (.m3u)[/bold cyan]")
            kw = Prompt.ask("Search Keyword / Tag / CV filter (leave blank for all)", default="").strip()
            fav_only = Confirm.ask("Include ONLY Favorited works?")
            min_r = Prompt.ask("Minimum rating (0.0 to 5.0, default 0)", default="0").strip()
            out_name = Prompt.ask("Output file path", default="Smart_Collection.m3u").strip()
            
            try:
                r_val = float(min_r)
            except ValueError:
                r_val = 0.0
                
            count = lib_mgr.generate_smart_playlist(
                {"keyword": kw, "favorites_only": fav_only, "rating_min": r_val},
                Path(out_name)
            )
            if count > 0:
                console.print(f"\n[green]Successfully generated '{out_name}' with {count} audio tracks![/green]")
            else:
                console.print("\n[yellow]No matching tracks found for the specified filters.[/yellow]")
            Prompt.ask("\n[dim]Press Enter to return...[/dim]", default="")
            
        elif sub == "4":
            console.print("\n[bold cyan]Local Storage Auto-Import Scanner[/bold cyan]")
            dir_path = Prompt.ask("Enter full directory path containing RJ folders (e.g. D:/ASMR)").strip()
            p = Path(dir_path)
            if p.exists() and p.is_dir():
                console.print("\n[yellow]Scanning directory for RJ codes...[/yellow]")
                stats = lib_mgr.auto_import(p, progress_callback=lambda code: console.print(f"Found & importing {code}...", end="\r"))
                console.print(f"\n[green]Import Finished![/green] Imported: {stats['imported']} | Skipped: {stats['skipped']} | Failed: {stats['failed']}")
            else:
                console.print("[red]Invalid directory path.[/red]")
            Prompt.ask("\n[dim]Press Enter to return...[/dim]", default="")
            
        elif sub == "5":
            console.print("\n[yellow]Scanning local library for lossless/higher-quality upgrades on ASMR.ONE...[/yellow]")
            from rich.table import Table
            
            def upgrade_cb(curr, tot, code):
                console.print(f"Checking [{curr}/{tot}]: {code}...", end="\r")
                
            upgrades = lib_mgr.check_quality_upgrades(progress_callback=upgrade_cb)
            console.print(" " * 60, end="\r")  # clear progress line
            
            if not upgrades:
                console.print("\n[green]All works in your library are already in highest quality or have no lossless versions available![/green]")
            else:
                table = Table(show_header=True, header_style="bold cyan", title=f"Available Upgrades ({len(upgrades)} works)")
                table.add_column("RJ Code", style="bold yellow", width=12)
                table.add_column("Title", style="white")
                table.add_column("Current", style="dim", justify="center")
                table.add_column("Available Lossless", style="bold green", justify="center")
                
                for u in upgrades:
                    table.add_row(
                        u["rj_id"],
                        u["title"][:50],
                        ", ".join(u["current_formats"]),
                        ", ".join(u["available_lossless"]).upper()
                    )
                console.print(table)
                
                if Confirm.ask("\nAdd these works to download queue to upgrade?"):
                    for u in upgrades:
                        ctx.db.queue_add(u["rj_id"])
                    console.print(f"[green]Added {len(upgrades)} works to the download queue![/green]")
            Prompt.ask("\n[dim]Press Enter to return...[/dim]", default="")
