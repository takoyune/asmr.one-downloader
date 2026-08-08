import time
from typing import List
from rich.tree import Tree
from rich.prompt import Prompt

from main.constants import console
from main.models import TrackItem
from main.context import AppContext
from main.ui.common import clear, draw_header
from main.menus.player import media_player_loop

def build_tree_selector(ctx: AppContext, items: List[TrackItem]) -> List[TrackItem]:
    """Interactive tree builder for track selection."""
    tree = Tree("📂 [bold yellow]Root[/bold yellow]")
    selection_map = {}
    index_counter = [1]
    
    def add_nodes(node_list: List[TrackItem], parent_tree: Tree) -> None:
        for item in node_list:
            if item.type == 'folder':
                branch = parent_tree.add(f"📁 [bold]{item.title}[/bold]")
                add_nodes(item.children, branch)
            else:
                idx = index_counter[0]
                icon = "🎵" if item.type == 'audio' else "📄"
                
                status = ""
                try:
                    try:
                        sz = item.save_path.stat().st_size
                    except FileNotFoundError:
                        sz = 0
                        
                    try:
                        tmp_sz = item.save_path.with_name(item.save_path.name + ".tmp").stat().st_size
                    except FileNotFoundError:
                        tmp_sz = 0
                        
                    if sz == item.size:
                        status = "[green]✅[/green] "
                    elif tmp_sz > 0:
                        status = "[yellow]⏳[/yellow] "
                except Exception:
                    pass
                    
                parent_tree.add(
                    f"[bold cyan]{idx}.[/bold cyan] {status}{icon} {item.title} "
                    f"[dim]({item.size/1024/1024:.1f} MB)[/dim]"
                )
                selection_map[idx] = item
                index_counter[0] += 1
    
    def _iter_files(nodes: List[TrackItem]):
        for n in nodes:
            if n.type != 'folder':
                yield n
            yield from _iter_files(n.children)
    
    add_nodes(items, tree)
    console.print(tree)
    
    all_files = [n for n in _iter_files(items)]
    total_count = len(all_files)
    total_mb = sum(n.size for n in all_files) / 1024 / 1024
    
    while True:
        console.print(tree)
        console.print(f"\n[dim]  {total_count} files  •  {total_mb:.1f} MB total[/dim]")
        console.print("[dim]Enter numbers to select (e.g., '1 3-5'). Leave empty for ALL.[/dim]")
        console.print("[dim]Type 'p' or 'play' followed by numbers to preview tracks (e.g. 'p 2-4').[/dim]")
        
        choice = Prompt.ask("Selection", default="").strip()
        choice_lower = choice.lower()
        
        def get_all(nodes: List[TrackItem]) -> List[TrackItem]:
            result = []
            for n in nodes:
                if n.type != 'folder':
                    result.append(n)
                result.extend(get_all(n.children))
            return result
            
        is_preview = False
        if choice_lower.startswith('p ') or choice_lower.startswith('play ') or choice_lower in ('p', 'play'):
            is_preview = True
            choice = choice_lower.replace('play ', '').replace('play', '').replace('p ', '').replace('p', '').strip()
        
        if not choice:
            selected = get_all(items)
        else:
            selected = []
            invalid_parts = []
            for part in choice.split():
                try:
                    if '-' in part:
                        start_str, end_str = part.split('-', 1)
                        start = int(start_str.strip())
                        end = int(end_str.strip())
                        for i in range(start, end + 1):
                            if i in selection_map:
                                selected.append(selection_map[i])
                    else:
                        idx = int(part.strip())
                        if idx in selection_map:
                            selected.append(selection_map[idx])
                        else:
                            invalid_parts.append(part)
                except (ValueError, KeyError):
                    invalid_parts.append(part)
            
            if invalid_parts:
                console.print(f"[red]Invalid selection: {', '.join(invalid_parts)}[/red]")
                console.print("[yellow]Please try again.[/yellow]\n")
                time.sleep(1)
                clear()
                draw_header(ctx)
                continue
        
        if is_preview:
            if not selected:
                console.print("[yellow]No audio tracks found to preview.[/yellow]")
                time.sleep(1)
            else:
                preview_tracks = []
                for t in selected:
                    if getattr(t, 'type', '') == 'audio' or getattr(t, 'url', None):
                        preview_tracks.append({"title": getattr(t, 'title', 'Unknown'), "url": t.url})
                if preview_tracks:
                    media_player_loop(ctx, preview_tracks)
                else:
                    console.print("[yellow]Selected items are not playable audio.[/yellow]")
                    time.sleep(1)
            clear()
            draw_header(ctx)
            continue
            
        return selected
