import time
from pathlib import Path
from rich.prompt import Prompt, Confirm

from main.constants import console
from main.context import AppContext
from main.ui.common import clear, draw_header

def transcoder_menu_loop(ctx: AppContext) -> None:
    """Interactive UI for Audio Transcoder & EBU R128 Loudness Normalizer."""
    from main.transcoder import FFmpegEngine, AudioTranscoderManager
    engine = FFmpegEngine()
    manager = AudioTranscoderManager(engine)
    
    while True:
        clear()
        draw_header(ctx)
        
        ff_status = "[bold green]Available[/bold green]" if engine.is_available() else "[bold red]Not Installed (System FFmpeg required)[/bold red]"
        console.print(f"  [bold cyan]🎛️ Audio Transcoder & Loudness Normalizer Engine[/bold cyan] (FFmpeg: {ff_status})\n")
        console.print(f"  Current Default Format: [cyan]{getattr(ctx.config, 'transcode_format', 'mp3').upper()} ({getattr(ctx.config, 'transcode_bitrate', '320k')})[/cyan]")
        console.print(f"  Loudness Normalization: [cyan]{'Enabled (' + str(getattr(ctx.config, 'target_lufs', -16.0)) + ' LUFS)' if getattr(ctx.config, 'normalize_loudness', True) else 'Disabled'}[/cyan]")
        console.print(f"  Auto Post-Download Run: [cyan]{'Enabled' if getattr(ctx.config, 'auto_transcode_enabled', False) else 'Disabled'}[/cyan]\n")
        
        console.print("  [bold cyan]\\[1][/bold cyan] Transcode & Normalize a Work Directory")
        console.print("  [bold cyan]\\[2][/bold cyan] Transcode & Normalize Single Audio File")
        console.print("  [bold cyan]\\[3][/bold cyan] Configure Transcoder Settings")
        console.print("  [bold red]\\[X][/bold red] Return to Main Menu\n")
        
        sub = Prompt.ask("Select", choices=["1", "2", "3", "x", "X"], show_choices=False).lower()
        
        if sub == "x":
            break
        elif sub == "1":
            if not engine.is_available():
                console.print("[red]FFmpeg is not installed or not in system PATH. Please install FFmpeg first.[/red]")
                Prompt.ask("[dim]Press Enter...[/dim]", default="")
                continue
                
            dir_path = Prompt.ask("\nEnter full directory path containing audio files").strip()
            p = Path(dir_path)
            if p.exists() and p.is_dir():
                fmt = Prompt.ask("Target Format", choices=["mp3", "aac", "flac", "wav"], default=getattr(ctx.config, 'transcode_format', 'mp3'))
                norm = Confirm.ask("Apply EBU R128 Loudness Normalization (-16 LUFS)?", default=getattr(ctx.config, 'normalize_loudness', True))
                del_orig = Confirm.ask("Delete original source files after transcoding?", default=getattr(ctx.config, 'delete_original_after_transcode', False))
                
                console.print("\n[yellow]Processing audio tracks...[/yellow]")
                def pg_cb(curr, tot, name):
                    console.print(f"Transcoding [{curr}/{tot}]: {name}...", end="\r")
                
                stats = manager.transcode_work_folder(
                    folder_path=p,
                    target_format=fmt,
                    bitrate=getattr(ctx.config, 'transcode_bitrate', '320k'),
                    normalize=norm,
                    target_lufs=getattr(ctx.config, 'target_lufs', -16.0),
                    delete_original=del_orig,
                    progress_callback=pg_cb
                )
                console.print(f"\n[green]Transcoding Finished![/green] Processed: {stats['processed']} | Failed: {stats['failed']}")
            else:
                console.print("[red]Invalid directory path.[/red]")
            Prompt.ask("\n[dim]Press Enter to return...[/dim]", default="")
        elif sub == "2":
            if not engine.is_available():
                console.print("[red]FFmpeg is not installed or not in system PATH.[/red]")
                Prompt.ask("[dim]Press Enter...[/dim]", default="")
                continue
                
            file_path = Prompt.ask("\nEnter full path to single audio file").strip()
            f_path = Path(file_path)
            if f_path.exists() and f_path.is_file():
                fmt = Prompt.ask("Target Format", choices=["mp3", "aac", "flac", "wav"], default=getattr(ctx.config, 'transcode_format', 'mp3'))
                norm = Confirm.ask("Apply EBU R128 Loudness Normalization?", default=True)
                out = manager.transcode_track(
                    source_audio=f_path,
                    target_format=fmt,
                    bitrate=getattr(ctx.config, 'transcode_bitrate', '320k'),
                    normalize=norm,
                    target_lufs=getattr(ctx.config, 'target_lufs', -16.0)
                )
                if out:
                    console.print(f"[green]Successfully transcoded to: {out}[/green]")
                else:
                    console.print("[red]Transcoding failed.[/red]")
            else:
                console.print("[red]File not found.[/red]")
            Prompt.ask("\n[dim]Press Enter to return...[/dim]", default="")
        elif sub == "3":
            ctx.config.auto_transcode_enabled = Confirm.ask(f"Enable automatic post-download transcoding (currently: {getattr(ctx.config, 'auto_transcode_enabled', False)})?")
            ctx.config.transcode_format = Prompt.ask("Default format", choices=["mp3", "aac", "flac", "wav"], default=getattr(ctx.config, 'transcode_format', 'mp3'))
            ctx.config.transcode_bitrate = Prompt.ask("Bitrate (for lossy formats)", choices=["320k", "256k", "192k"], default=getattr(ctx.config, 'transcode_bitrate', '320k'))
            ctx.config.normalize_loudness = Confirm.ask("Default normalize loudness (EBU R128)?", default=getattr(ctx.config, 'normalize_loudness', True))
            lufs_str = Prompt.ask("Target LUFS (default: -16.0)", default=str(getattr(ctx.config, 'target_lufs', -16.0)))
            try:
                ctx.config.target_lufs = float(lufs_str)
            except ValueError:
                ctx.config.target_lufs = -16.0
            ctx.config.delete_original_after_transcode = Confirm.ask("Delete original audio files after transcoding?", default=getattr(ctx.config, 'delete_original_after_transcode', False))
            ctx.config.save()
            console.print("[green]Transcoder settings saved successfully![/green]")
            time.sleep(1)
