import os
import time
import platform
import subprocess
import random
import re
from pathlib import Path
from typing import Callable, Awaitable, Optional

from rich.prompt import Prompt, Confirm, IntPrompt
from rich.table import Table
from rich.panel import Panel

from main.constants import console, normalize_work_code, RJ_PATTERN, TKINTER_AVAILABLE
from main.context import AppContext
from main.ui.common import clear, draw_header, get_clipboard

if TKINTER_AVAILABLE:
    import tkinter as tk
    from tkinter import filedialog

from main.ui.search import search_online_works
from main.menus.queue import process_queue, queue_manager_loop
from main.menus.system import show_statistics_dashboard, system_utilities_loop
from main.menus.library import library_tools_loop
from main.menus.transcoder import transcoder_menu_loop
from main.menus.player import media_player_loop
from main.aria2_engine import Aria2Engine

def menu_loop(ctx: AppContext, run_job_callback: Callable[[str], Awaitable[Optional[int]]]) -> None:
    """Main application menu loop."""
    while True:
        clear()
        draw_header(ctx)
        
        tips = [
            "💡 Use [cyan]'p'[/cyan] in download prompt to paste from clipboard",
            "💡 Paste [cyan]asmr.one/work/RJ######[/cyan] links directly — codes are auto-extracted",
            "💡 Work codes are [cyan]RJ[/cyan] or [cyan]VJ[/cyan] followed by 6-8 digits",
            "💡 Option [cyan][3][/cyan] searches ASMR.ONE by tag, VA, or circle",
            "💡 You can batch download from a plain text file with option [cyan][2][/cyan]",
            "💡 Library search in [cyan][4][/cyan] supports partial titles and circles",
            "💡 Use [cyan]--dry-run[/cyan] to preview downloads without downloading",
            "💡 Playlists are named [cyan]RJ###### - Title.m3u[/cyan] and saved in the work folder",
        ]
        console.print(f"\n {random.choice(tips)}\n")
        
        console.print("  [bold cyan]\\[1][/bold cyan] Download (Work Codes)")
        console.print("  [bold cyan]\\[2][/bold cyan] Batch Download from File")
        console.print("  [bold cyan]\\[3][/bold cyan] Search ASMR.ONE Online")
        console.print("  [dim]─────────────────────────[/dim]")
        console.print("  [bold cyan]\\[4][/bold cyan] Library Browser")
        console.print("  [bold cyan]\\[5][/bold cyan] Queue Manager")
        console.print("  [bold cyan]\\[6][/bold cyan] Settings")
        console.print("  [bold cyan]\\[7][/bold cyan] Statistics Dashboard")
        console.print("  [bold cyan]\\[8][/bold cyan] System Utilities")
        console.print("  [bold yellow]\\[9][/bold yellow] ★ Favorites")
        console.print("  [bold magenta]\\[10][/bold magenta] 🎵 Media Player")
        console.print("  [bold green]\\[11][/bold green] 📚 Library Tools")
        console.print("  [bold blue]\\[12][/bold blue] 🎛️ Audio Transcoder & Normalizer")
        console.print("  [dim]─────────────────────────[/dim]")
        console.print("  [bold red]\\[X][/bold red] Exit")
        
        choice = Prompt.ask(
            "\nSelect", 
            choices=["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "p", "P", "s", "S", "x", "X"], 
            show_choices=False
        ).lower()
        
        if choice == "3" or choice == "s":
            clear()
            draw_header(ctx)
            console.print("[bold cyan]🔍 ASMR.ONE Online Search[/bold cyan]\n")
            console.print("[1] General Keyword / Title Search")
            console.print("[2] Tag Search (e.g., 耳かき, 睡眠, 膝枕)")
            console.print("[3] Voice Actor / CV Search (e.g., 本渡楓)")
            console.print("[4] Circle Search")
            console.print("[5] Custom Syntax Filter ($tag:, $rate:, $duration:)")
            console.print("[6] Recent Searches")
            console.print("[B] Back to Main Menu\n")
            
            sub_choice = Prompt.ask("Select search type", choices=["1", "2", "3", "4", "5", "6", "b", "B"], show_choices=False).lower()
            if sub_choice == "1":
                query = Prompt.ask("Enter keyword or title (e.g. ASMR)").strip()
                if query: search_online_works(ctx, run_job_callback, query)
            elif sub_choice == "2":
                tag_inp = Prompt.ask("Enter tag(s) (space separated, e.g. 耳かき 睡眠 膝枕)").strip()
                if tag_inp:
                    formatted_query = " ".join(t if t.startswith("$") else f"$tagw:{t}$" for t in tag_inp.split())
                    search_online_works(ctx, run_job_callback, formatted_query)
            elif sub_choice == "3":
                va_inp = Prompt.ask("Enter Voice Actor / CV name (e.g. 陽向葵ゅか)").strip()
                if va_inp:
                    search_online_works(ctx, run_job_callback, f"$va:{va_inp}")
            elif sub_choice == "4":
                circle_inp = Prompt.ask("Enter Circle name (e.g. しあわせの木)").strip()
                if circle_inp:
                    search_online_works(ctx, run_job_callback, f"$circle:{circle_inp}")
            elif sub_choice == "5":
                console.print("\n[bold cyan]Advanced Filters[/bold cyan]")
                subtitled = Confirm.ask("Subtitled works only?", default=False)
                console.print("  [1] Audio only  [2] Video only  [3] All types")
                wtype_map = {"1": "0", "2": "2", "3": ""}
                wtype = wtype_map.get(
                    Prompt.ask("Work type", choices=["1","2","3"], default="3"), ""
                )
                raw_min = Prompt.ask("Min price ¥ (0 = any)", default="0").strip()
                raw_max = Prompt.ask("Max price ¥ (0 = no limit)", default="0").strip()
                min_p = int(raw_min) if raw_min.isdigit() else 0
                max_p = int(raw_max) if raw_max.isdigit() else 0
                query = Prompt.ask("Keyword (blank = browse all)", default="").strip()
                search_online_works(
                    ctx, run_job_callback,
                    query,
                    subtitled_only=subtitled,
                    work_type=wtype,
                    min_price=min_p,
                    max_price=max_p,
                )
            elif sub_choice == "6":
                history = ctx.db.search_history_get(10)
                if not history:
                    console.print("[yellow]No search history yet.[/yellow]")
                    Prompt.ask("[dim]Press Enter...[/dim]", default="")
                else:
                    ht = Table(title="Recent Searches", box=None)
                    ht.add_column("#", style="cyan")
                    ht.add_column("Query")
                    ht.add_column("When", style="dim")
                    for i, row in enumerate(history, 1):
                        ht.add_row(str(i), row["query"], str(row["searched_at"])[:16])
                    console.print(ht)
                    pick = Prompt.ask("Enter # to re-run, or Enter to cancel", default="").strip()
                    if pick.isdigit():
                        idx = int(pick) - 1
                        if 0 <= idx < len(history):
                            search_online_works(ctx, run_job_callback, history[idx]["query"])
            continue
        elif choice == "1":
            inp = Prompt.ask("Enter Work Codes (space separated, e.g. RJ0123456 RJ0123457)").strip()
            if inp.lower() == 'p':
                inp = get_clipboard()
            
            inp = re.sub(
                r'https?://(?:www\.)?asmr\.one/(?:work|works)/',
                '',
                inp,
                flags=re.IGNORECASE,
            )
            
            codes = list(dict.fromkeys(normalize_work_code(m.group("code")) for m in RJ_PATTERN.finditer(inp) if m.group("code")))
            
            if not codes:
                console.print("[yellow]No valid work codes found[/yellow]")
                time.sleep(1)
                continue
            
            final_codes = []
            for code in codes:
                work = ctx.db.get_work(code)
                if work:
                    date_str = work['downloaded_at']
                    date = date_str[:10]
                    if not Confirm.ask(f"[yellow]{code} is already in your library (downloaded on {date}).[/yellow] Re-download anyway?"):
                        continue
                final_codes.append(code)
            
            for code in final_codes:
                ctx.db.queue_add(code)
            console.print(f"[green]Added {len(final_codes)} works to the download queue.[/green]")
            
            if Confirm.ask("Process queue now?"):
                process_queue(ctx, run_job_callback)
        elif choice == "2":
            file_path = Prompt.ask("\nEnter path to text file containing work codes (e.g. list.txt)").strip()
            if not os.path.isfile(file_path):
                console.print("[red]File not found.[/red]")
                time.sleep(1)
                continue
            
            try:
                with open(file_path, "r", encoding="utf-8") as f:
                    file_content = f.read()
                
                file_content = re.sub(
                    r'https?://(?:www\.)?asmr\.one/(?:work|works)/',
                    '',
                    file_content,
                    flags=re.IGNORECASE,
                )
                
                codes = list(dict.fromkeys(normalize_work_code(m.group("code")) for m in RJ_PATTERN.finditer(file_content) if m.group("code")))
                        
                if not codes:
                    console.print("[yellow]No valid work codes found in the file.[/yellow]")
                    time.sleep(1)
                    continue
                    
                final_codes = []
                for code in codes:
                    work = ctx.db.get_work(code)
                    if work:
                        date_str = work['downloaded_at']
                        date = date_str[:10]
                        if not Confirm.ask(f"[yellow]{code} is already in your library (downloaded on {date}).[/yellow] Re-download anyway?"):
                            continue
                    final_codes.append(code)

                for code in final_codes:
                    ctx.db.queue_add(code)
                console.print(f"[green]Successfully loaded {len(final_codes)} work codes into the queue.[/green]")
                time.sleep(1)
                
                if Confirm.ask("Process queue now?"):
                    process_queue(ctx, run_job_callback)
            except Exception as e:
                console.print(f"[red]Failed to read file: {e}[/red]")
                time.sleep(1.5)
                
        elif choice == "4":
            clear()
            draw_header(ctx)
            
            query = Prompt.ask("Search Library (Empty for all, e.g. RJ0123456)").strip()
            results, total = ctx.db.search(query)
            console.print(f"[dim]Showing {len(results)} of {total} works[/dim]")
            
            if not results:
                console.print("[yellow]No results found[/yellow]")
                time.sleep(1)
                continue
            
            table = Table(show_header=True)
            table.add_column("ID", style="cyan")
            table.add_column("Title", style="white")
            table.add_column("Size", justify="right")
            table.add_column("Date", justify="right")
            
            paths = {}
            for row in results:
                rj_id = row['rj_id']
                title = row['title'][:50] + "..." if len(row['title']) > 50 else row['title']
                size = f"{row['size_bytes'] / 1024**3:.2f} GB" if row['size_bytes'] else "N/A"
                date_str = row['downloaded_at']
                date = date_str[:10]
                
                table.add_row(str(rj_id), title, size, date)
                paths[rj_id] = row['local_path']
            
            console.print(table)
            
            action = Prompt.ask(
                "Enter code to open, [F <code>] to favorite, [P <code>] to play, Enter to back",
                default=""
            ).strip()
            if action.upper().startswith("F "):
                code = normalize_work_code(action[2:].strip().upper())
                if code:
                    if ctx.db.is_favorite(code):
                        ctx.db.favorite_remove(code)
                        console.print(f"[yellow]★ Removed {code} from favorites.[/yellow]")
                    else:
                        ctx.db.favorite_add(code)
                        console.print(f"[green]★ Added {code} to favorites![/green]")
                    time.sleep(0.8)
                continue
            elif action.upper().startswith("P "):
                code = normalize_work_code(action[2:].strip().upper())
                if code:
                    work = ctx.db.get_work(code)
                    if work and work['local_path']:
                        p = Path(work['local_path'])
                        if p.exists():
                            audio_files = sorted([f for f in p.rglob('*') if f.is_file() and f.suffix.lower() in ('.mp3', '.flac', '.wav', '.ogg', '.m4a')])
                            if audio_files:
                                media_player_loop(ctx, audio_files)
                            else:
                                console.print("[yellow]No audio files found in work directory.[/yellow]")
                                time.sleep(1)
                continue
            
            selected = normalize_work_code(action)
            if selected and selected in paths:
                try:
                    path = Path(paths[selected])
                    if path.exists():
                        if platform.system() == "Windows":
                            os.startfile(path)
                        elif platform.system() == "Darwin":
                            subprocess.run(["open", path])
                        else:
                            subprocess.run(["xdg-open", path])
                    else:
                        console.print(f"[yellow]Path not found: {path}[/yellow]")
                except Exception as e:
                    console.print(f"[red]Failed to open folder: {e}[/red]")
            
            time.sleep(0.5)
        
        elif choice == "5":
            queue_manager_loop(ctx, run_job_callback)
            
        elif choice == "6":
            audio_langs = ", ".join(getattr(ctx.config, 'audio_language_priority', ['ja-jp', 'en-us', 'zh-cn']))
            tag_langs = ", ".join(getattr(ctx.config, 'tag_language_priority', ['ja-jp', 'en-us', 'zh-cn']))
            throttle_status = f"Enabled ({getattr(ctx.config, 'throttle_active_hours', '09:00-18:00')} @ {getattr(ctx.config, 'throttle_limit_mbps', 2.0)} MB/s)" if getattr(ctx.config, 'throttle_enabled', False) else "Disabled"
            aria2_enabled = getattr(ctx.config, 'use_aria2', True)
            if aria2_enabled:
                aria2_status = "Enabled" if Aria2Engine.is_available() else "Enabled (aria2c not installed - using native)"
            else:
                aria2_status = "Disabled (native engine forced)"
            settings_info = f"""
Directory: {ctx.config.output_dir}
Concurrent Downloads: {ctx.config.max_concurrent}
Aria2 Acceleration: {aria2_status}
Bandwidth Limit: {ctx.config.bandwidth_limit_mbps if ctx.config.bandwidth_limit_mbps > 0 else 'Unlimited'} MB/s
Auto Throttling Schedule: {throttle_status}
Segmented Downloads (>50MB): {getattr(ctx.config, 'segmented_download_chunks', 4)} chunks for >{getattr(ctx.config, 'segmented_download_threshold_mb', 50)} MB
Auto Extract Archives: {'Enabled (.zip, .rar, .7z)' if getattr(ctx.config, 'auto_extract_archives', True) else 'Disabled'}
Proxy: {ctx.config.proxy or 'None'}
Mirror: {ctx.config.mirror}
Audio Tagging: {'Enabled' if ctx.config.tag_audio else 'Disabled'}
Auto-Sort: {'Enabled' if ctx.config.sort_files else 'Disabled'}
Create .M3U Playlist: {'Enabled' if getattr(ctx.config, 'create_playlist', True) else 'Disabled'}
Audio Language Priority: {audio_langs}
Tag Language Priority: {tag_langs}
Timeout: {ctx.config.timeout}s
            """.strip()
            
            console.print(Panel(settings_info, title="Settings"))
            
            if Confirm.ask("Edit settings?"):
                if Confirm.ask("Change download directory?"):
                    if TKINTER_AVAILABLE:
                        root = tk.Tk()
                        root.withdraw()
                        directory = filedialog.askdirectory()
                        root.destroy()
                        if directory:
                            ctx.config.output_dir = Path(directory)
                    else:
                        new_dir = Prompt.ask("Enter directory path (e.g. D:/ASMR)")
                        if new_dir:
                            ctx.config.output_dir = Path(new_dir)
                
                if Confirm.ask("Set proxy?"):
                    proxy_url = Prompt.ask("Proxy URL (e.g., http://proxy:port)", default="")
                    ctx.config.proxy = proxy_url if proxy_url else None
                
                if Confirm.ask(f"Toggle auto-sort (currently: {ctx.config.sort_files})?"):
                    ctx.config.sort_files = not ctx.config.sort_files

                if Confirm.ask(f"Toggle .M3U Playlist generation (currently: {getattr(ctx.config, 'create_playlist', True)})?"):
                    ctx.config.create_playlist = not getattr(ctx.config, 'create_playlist', True)

                if Confirm.ask(f"Toggle Aria2 download acceleration (currently: {'Enabled' if getattr(ctx.config, 'use_aria2', True) else 'Disabled'})?"):
                    ctx.config.use_aria2 = not getattr(ctx.config, 'use_aria2', True)

                if Confirm.ask("Edit Audio Language Priority?"):
                    console.print(f"Current Priority: {audio_langs}")
                    new_audio_lang = Prompt.ask("Enter new order (comma separated, e.g. ja-jp, en-us, zh-cn)")
                    if new_audio_lang:
                        ctx.config.audio_language_priority = [x.strip().lower() for x in new_audio_lang.split(",") if x.strip()]

                if Confirm.ask("Edit Tag Language Priority?"):
                    console.print(f"Current Priority: {tag_langs}")
                    console.print("Available languages: [bold cyan]ja-jp[/bold cyan] (Japanese), [bold cyan]en-us[/bold cyan] (English), [bold cyan]zh-cn[/bold cyan] (Chinese)")
                    new_lang = Prompt.ask("Enter new order (comma separated, e.g. en-us, ja-jp, zh-cn)")
                    if new_lang:
                        ctx.config.tag_language_priority = [x.strip().lower() for x in new_lang.split(",") if x.strip()]
                
                if Confirm.ask(f"Change concurrent downloads (currently: {ctx.config.max_concurrent})?"):
                    new_max = IntPrompt.ask("Number (1-10)", default=ctx.config.max_concurrent)
                    ctx.config.max_concurrent = max(1, min(10, new_max))
                    
                if Confirm.ask(f"Change bandwidth limit (currently: {ctx.config.bandwidth_limit_mbps} MB/s)?"):
                    new_bw = Prompt.ask("Limit in MB/s (0 for unlimited)", default=str(ctx.config.bandwidth_limit_mbps))
                    try:
                        ctx.config.bandwidth_limit_mbps = max(0.0, float(new_bw))
                    except ValueError:
                        console.print("[red]Invalid value. Keeping old limit.[/red]")
                        
                if Confirm.ask("Edit Format Priority list?"):
                    console.print(f"Current Priority: {', '.join(ctx.config.format_priority)}")
                    new_formats = Prompt.ask("Enter new list (comma separated, e.g. flac,wav,mp3)")
                    if new_formats:
                        ctx.config.format_priority = [x.strip().lower() for x in new_formats.split(",") if x.strip()]
                        
                if Confirm.ask(f"Toggle Auto-Extract Archives (currently: {getattr(ctx.config, 'auto_extract_archives', True)})?"):
                    ctx.config.auto_extract_archives = not getattr(ctx.config, 'auto_extract_archives', True)
                    
                if Confirm.ask(f"Toggle Schedule-based Auto-Throttling (currently: {'Enabled' if getattr(ctx.config, 'throttle_enabled', False) else 'Disabled'})?"):
                    ctx.config.throttle_enabled = not getattr(ctx.config, 'throttle_enabled', False)
                    if ctx.config.throttle_enabled:
                        hours = Prompt.ask("Active time window (HH:MM-HH:MM)", default=getattr(ctx.config, 'throttle_active_hours', "09:00-18:00"))
                        limit = Prompt.ask("Speed limit during active hours (MB/s)", default=str(getattr(ctx.config, 'throttle_limit_mbps', 2.0)))
                        try:
                            ctx.config.throttle_active_hours = hours.strip()
                            ctx.config.throttle_limit_mbps = float(limit)
                        except ValueError:
                            console.print("[red]Invalid values. Kept defaults.[/red]")
                        
                ctx.config.save()
                console.print("[green]Settings saved![/green]")

        elif choice == "7":
            show_statistics_dashboard(ctx)
            
        elif choice == "8":
            system_utilities_loop(ctx)
        elif choice == "9":
            clear()
            draw_header(ctx)
            favs = ctx.db.favorite_list()
            if not favs:
                console.print("[yellow]No favorites yet. Use [F <code>] in Library Browser to add.[/yellow]")
                Prompt.ask("[dim]Press Enter...[/dim]", default="")
                continue
            ft = Table(title="★ Favorites", header_style="bold yellow")
            ft.add_column("#", style="cyan", justify="right")
            ft.add_column("Code", style="yellow")
            ft.add_column("Title")
            ft.add_column("Circle", style="green")
            ft.add_column("Added", style="dim")
            fav_map = {}
            for i, row in enumerate(favs, 1):
                ft.add_row(str(i), row["rj_id"], row["title"][:35], row["circle"][:15], str(row["favorited_at"])[:10])
                fav_map[str(i)] = row["rj_id"]
            console.print(ft)
            sel = Prompt.ask("# to queue, [R#] to remove ★, Enter to back", default="").strip().lower()
            if sel.startswith("r") and sel[1:].isdigit():
                code = fav_map.get(sel[1:])
                if code:
                    ctx.db.favorite_remove(code)
                    console.print(f"[yellow]Removed {code} from favorites.[/yellow]")
                    time.sleep(0.8)
            elif sel.isdigit() and sel in fav_map:
                code = fav_map[sel]
                ctx.db.queue_add(code)
                console.print(f"[green]✅ Added {code} to queue.[/green]")
                if Confirm.ask("Process queue now?"):
                    process_queue(ctx, run_job_callback)
        elif choice in ("10", "p"):
            media_player_loop(ctx)
        elif choice == "11":
            library_tools_loop(ctx)
        elif choice == "12":
            transcoder_menu_loop(ctx)
        elif choice == "x":
            console.print("\n[bold cyan]Thanks for using ASMR.ONE Downloader![/bold cyan]")
            console.print("[dim]May your downloads be plentiful and your files organized![/dim]")
            time.sleep(1)
            break
