import time
import asyncio
from pathlib import Path
from typing import List, Optional
from rich.prompt import Prompt
from rich.panel import Panel

from main.constants import console, normalize_work_code
from main.context import AppContext
from main.ui.common import clear, draw_header
from main.network import NetworkKernel

def media_player_loop(ctx: AppContext, initial_tracks: Optional[List[Path]] = None) -> None:
    """Interactive CLI Media Player UI."""
    if initial_tracks:
        ctx.player.load_playlist(initial_tracks)
        ctx.player.play()
        
    while True:
        clear()
        draw_header(ctx)
        console.print("[bold magenta]🎵 CLI Media Player[/bold magenta]\n")
        
        curr = ctx.player.current_track()
        status = "▶ Playing" if ctx.player.is_playing() else ("⏸ Paused" if ctx.player.is_paused else "⏹ Stopped")
        vol_pct = int(ctx.player.volume * 100)
        loop_status = "ON" if getattr(ctx.player, 'loop_current', False) else "OFF"
        playback_time = ctx.player.get_playback_time() if hasattr(ctx.player, 'get_playback_time') else "00:00"
        
        if curr:
            track_title = ctx.player.get_track_name(curr)
            parent_info = curr.parent.name if isinstance(curr, Path) else "ASMR.ONE Stream"
            track_info = f"Track: [bold cyan]{track_title}[/bold cyan]\nLocation: [dim]{parent_info}[/dim]\nStatus: [green]{status}[/green] | Time: {playback_time} | Loop: {loop_status} | Volume: {vol_pct}% ({ctx.player.current_index + 1}/{len(ctx.player.playlist)})"
            
            curr_line, next_line = ctx.player.get_current_lyrics()
            if curr_line:
                track_info += f"\n\n💬 [bold green]\"{curr_line}\"[/bold green]"
                if next_line:
                    track_info += f"\n   [dim]↳ \"{next_line}\"[/dim]"
        else:
            track_info = f"Status: [yellow]{status}[/yellow] | No track loaded\nPlaylist size: {len(ctx.player.playlist)}"
            
        console.print(Panel(track_info, title="Now Playing", border_style="magenta"))
        
        console.print("\n  [bold cyan][P][/bold cyan] Play / Pause")
        console.print("  [bold cyan][N][/bold cyan] Next Track   | [bold cyan][B][/bold cyan] Prev Track")
        console.print("  [bold cyan][>][/bold cyan] Seek +10s    | [bold cyan][<][/bold cyan] Seek -10s")
        console.print("  [bold cyan][S][/bold cyan] Stop         | [bold cyan][+][/bold cyan]/[bold cyan][-][/bold cyan] Volume Up/Down")
        console.print("  [bold magenta][R][/bold magenta] Toggle Loop")
        console.print("  [bold yellow][F][/bold yellow] Search Local Library & Queue Tracks")
        console.print("  [bold yellow][O][/bold yellow] Search Online Preview (ASMR.ONE)")
        console.print("  [bold cyan][L][/bold cyan] Load Work by Code")
        console.print("  [bold red][Q][/bold red] Return to Main Menu")
        
        cmd = Prompt.ask("\nControl", default="").strip().lower()
        if cmd in ("q", "quit", "exit"):
            break
        elif cmd == "p" or cmd == " ":
            if not ctx.player.is_playing() and not ctx.player.is_paused:
                ctx.player.play()
            else:
                ctx.player.toggle_pause()
        elif cmd == "n":
            ctx.player.next_track()
        elif cmd == "b":
            ctx.player.prev_track()
        elif cmd in (">", "."):
            ctx.player.seek(10.0)
        elif cmd in ("<", ","):
            ctx.player.seek(-10.0)
        elif cmd == "s":
            ctx.player.stop()
        elif cmd == "r":
            if hasattr(ctx.player, 'toggle_loop'):
                ctx.player.toggle_loop()
        elif cmd == "f":
            query = Prompt.ask("Search local library").strip()
            results, _ = ctx.db.search(query)
            if results:
                found_tracks = []
                for r in results[:10]:
                    if r['local_path'] and Path(r['local_path']).exists():
                        p = Path(r['local_path'])
                        audio_files = sorted([f for f in p.rglob('*') if f.is_file() and f.suffix.lower() in ('.mp3', '.flac', '.wav', '.ogg', '.m4a')])
                        found_tracks.extend(audio_files)
                if found_tracks:
                    ctx.player.append_tracks(found_tracks)
                    console.print(f"[green]Appended {len(found_tracks)} tracks to queue![/green]")
                    time.sleep(1)
                else:
                    console.print("[yellow]No audio tracks found for search results.[/yellow]")
                    time.sleep(1)
            else:
                console.print("[yellow]No matching works found in library.[/yellow]")
                time.sleep(1)
        elif cmd == "o":
            query = Prompt.ask("Search online ASMR.ONE for preview stream").strip()
            if query:
                async def get_online_preview():
                    from main.network import build_asmr_search_request
                    kernel = NetworkKernel(ctx.config)
                    try:
                        endpoint, params = build_asmr_search_request(keyword=query, page=1)
                        meta_res = await kernel.fetch(endpoint, params=params)
                        works = meta_res.get("works", []) if meta_res else []
                        if works:
                            code = str(works[0].get('source_id') or works[0].get('id')).upper()
                            if not code.startswith(('RJ', 'VJ', 'BJ')): code = f"RJ{code}"
                            return await kernel.fetch_online_audio_preview(code)
                        return []
                    finally:
                        await kernel.shutdown()
                streams = asyncio.run(get_online_preview())
                if streams:
                    ctx.player.append_tracks(streams)
                    console.print(f"[green]Appended {len(streams)} online preview streams to queue![/green]")
                    if not ctx.player.is_playing():
                        ctx.player.play()
                    time.sleep(1)
                else:
                    console.print("[yellow]No online preview audio found.[/yellow]")
                    time.sleep(1)
        elif cmd in ("+", "="):
            ctx.player.set_volume(ctx.player.volume + 0.1)
        elif cmd in ("-", "_"):
            ctx.player.set_volume(ctx.player.volume - 0.1)
        elif cmd == "l":
            code = normalize_work_code(Prompt.ask("Enter Work Code (e.g. RJ123456)").strip().upper())
            if code:
                work = ctx.db.get_work(code)
                if work and work['local_path']:
                    p = Path(work['local_path'])
                    if p.exists():
                        tracks = sorted([f for f in p.rglob('*') if f.is_file() and f.suffix.lower() in ('.mp3', '.flac', '.wav', '.ogg', '.m4a')])
                        if tracks:
                            ctx.player.load_playlist(tracks)
                            ctx.player.play()
                        else:
                            console.print("[yellow]No audio files found for work.[/yellow]")
                            time.sleep(1)
