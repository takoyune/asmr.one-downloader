import time
import asyncio
import sys
import logging
from pathlib import Path
from typing import Callable, Optional, Awaitable
from rich.prompt import Prompt, Confirm, IntPrompt
from rich.table import Table

from main.constants import console, normalize_work_code, RJ_PATTERN
from main.context import AppContext
from main.ui.common import clear

def process_queue(ctx: AppContext, run_job_callback: Callable[[str], Awaitable[Optional[int]]]) -> None:
    """Process all pending items in the database queue."""
    while True:
        clear()
        console.print("[bold cyan]▶ Processing Download Queue...[/bold cyan]")
        console.print("Press [yellow]Ctrl+C[/yellow] during a download to safely pause and return to menu.\n")
        
        failed_rjs = []
        
        while True:
            pending = ctx.db.queue_get_pending()
            if not pending:
                console.print("[green]Queue is empty or all downloads completed.[/green]")
                time.sleep(1.5)
                break
                
            rj = pending[0]['rj_id']
            try:
                ctx.db.queue_update_status(rj, 'active')
                failed = asyncio.run(run_job_callback(rj))
                ctx.db.queue_remove(rj)
                if failed and failed > 0:
                    failed_rjs.append(rj)
            except KeyboardInterrupt:
                console.print(f"\n[yellow]Download paused for {rj}. State saved to database.[/yellow]")
                ctx.db.queue_update_status(rj, 'pending')
                if Confirm.ask("\n[yellow]Do you want to clean up in-progress .tmp files for this download?[/yellow]", default=False):
                    cleaned = 0
                    for path in ctx.config.output_dir.rglob("*.tmp"):
                        if str(rj) in str(path) and path.is_file():
                            path.unlink()
                            cleaned += 1
                    console.print(f"[green]Cleaned up {cleaned} .tmp files.[/green]")
                time.sleep(1.5)
                return
            except Exception as e:
                console.print(f"\n[red]Error processing {rj}: {e}[/red]")
                logging.exception(f"Error processing {rj}: {e}")
                ctx.db.queue_remove(rj)
                failed_rjs.append(rj)
                time.sleep(1.5)
                break
                
        if failed_rjs:
            if Confirm.ask(f"\n[yellow]{len(failed_rjs)} work codes had failed downloads. Retry them now?[/yellow]"):
                for rj in failed_rjs:
                    ctx.db.queue_add(rj)
                continue
        
        break

    if sys.platform == 'win32':
        try:
            import winsound
            winsound.MessageBeep(winsound.MB_OK)
        except Exception:
            pass

def queue_manager_loop(ctx: AppContext, run_job_callback: Callable[[str], Awaitable[Optional[int]]]) -> None:
    """Interactive queue manager."""
    while True:
        clear()
        console.print("[bold]📋 Queue Manager[/bold]\n")
        
        items = ctx.db.queue_get_all()
        if not items:
            console.print("[dim]Queue is empty.[/dim]\n")
        else:
            table = Table(show_header=True, header_style="bold blue")
            table.add_column("Work Code")
            table.add_column("Priority")
            table.add_column("Status")
            table.add_column("Added")
            
            for item in items:
                status_color = "yellow" if item['status'] == 'pending' else "cyan" if item['status'] == 'active' else "red"
                table.add_row(
                    str(item['rj_id']),
                    str(item['priority']),
                    f"[{status_color}]{item['status']}[/{status_color}]",
                    item['added_at'][:16]
                )
            console.print(table)
            
        console.print("\n[1] Add to Queue")
        console.print("[2] Remove from Queue")
        console.print("[3] Change Priority")
        console.print("[4] Start Processing Queue")
        console.print("[5] Clear Queue")
        console.print("[red][B] Back[/red]")
        
        choice = Prompt.ask("\nSelect", choices=["1", "2", "3", "4", "5", "b", "B"], show_choices=False).lower()
        
        if choice == "1":
            inp = Prompt.ask("Enter Work Codes (e.g. RJ0123456)").strip()
            codes = {normalize_work_code(m.group("code")) for m in RJ_PATTERN.finditer(inp) if m.group("code")}
            final_codes = []
            for c in codes:
                work = ctx.db.get_work(c)
                if work:
                    date_str = work['downloaded_at']
                    date = date_str[:10]
                    if not Confirm.ask(f"[yellow]{c} is already in your library (downloaded on {date}).[/yellow] Re-download anyway?"):
                        continue
                final_codes.append(c)
            for c in final_codes:
                ctx.db.queue_add(c)
        elif choice == "2":
            rj = Prompt.ask("Enter Work Code to remove (e.g. RJ0123456)").strip()
            work_code = normalize_work_code(rj)
            if work_code:
                ctx.db.queue_remove(work_code)
        elif choice == "3":
            rj = Prompt.ask("Enter Work Code (e.g. RJ0123456)").strip()
            work_code = normalize_work_code(rj)
            if work_code:
                pri = IntPrompt.ask("Enter priority (higher is downloaded first)", default=1)
                ctx.db.queue_update_priority(work_code, pri)
        elif choice == "4":
            process_queue(ctx, run_job_callback)
        elif choice == "5":
            if Confirm.ask("[red]Clear all items from queue?[/red]"):
                ctx.db.queue_clear()
        elif choice == "b":
            break
