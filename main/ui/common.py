import os
import logging
from typing import List

from rich import box
from rich.panel import Panel
from rich.table import Table
from rich.text import Text
from rich.tree import Tree

from main.constants import APP_VERSION, console, TKINTER_AVAILABLE
if TKINTER_AVAILABLE:
    import tkinter as tk

from main.models import WorkMetadata, TrackItem
from main.context import AppContext

def clear() -> None:
    """Clear the console."""
    os.system('cls' if os.name == 'nt' else 'clear')

def draw_header(ctx: AppContext) -> None:
    """Draw application header."""
    cnt, sz = ctx.db.get_summary()
    
    grid = Table.grid(expand=True)
    grid.add_column(justify="center", ratio=1)
    
    grid.add_row(Text("ASMR.ONE DOWNLOADER", style="bold white on blue", justify="center"))
    grid.add_row(Text("by Takoyune", style="italic cyan", justify="center"))
    grid.add_row(Text("https://github.com/takoyune", style="dim white", justify="center"))
    
    lib_info = f"[green]📚 {cnt} works  💾 {sz/1024**3:.2f} GB[/green]"
    ver_info = f"[dim white]{APP_VERSION}[/dim white]"
    subtitle = f"{ver_info}  {lib_info}"
    
    ctx.console.print(Panel(
        grid,
        style="blue",
        box=box.HEAVY,
        subtitle=subtitle,
        subtitle_align="right"
    ))

def get_clipboard() -> str:
    """Get text from clipboard safely across environments."""
    if TKINTER_AVAILABLE:
        try:
            root = tk.Tk()
            root.withdraw()
            content = root.clipboard_get()
            root.destroy()
            return content
        except Exception as e:
            logging.debug(f"Clipboard access unavailable: {e}")
    return ""

def print_hierarchy(meta: WorkMetadata, items: List[TrackItem], ctx: AppContext) -> None:
    """Prints the file hierarchy tree for a work code to the console."""
    tree = Tree(f"📁 [bold]{meta.title}[/bold] ({meta.rj_id})")
    
    def add_nodes(node_list: List[TrackItem], parent_tree: Tree) -> None:
        for item in node_list:
            if item.type == 'folder':
                branch = parent_tree.add(f"📁 [bold]{item.title}[/bold]")
                add_nodes(item.children, branch)
            else:
                icon = "🎵" if item.type == 'audio' else "📄"
                parent_tree.add(f"{icon} {item.title} [dim]({item.size/1024/1024:.1f} MB)[/dim]")
                
    add_nodes(items, tree)
    ctx.console.print(tree)
