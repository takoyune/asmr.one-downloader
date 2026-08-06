import asyncio
from typing import Any, Dict, List, Optional
from textual.app import App, ComposeResult
from textual.containers import Vertical, Horizontal
from textual.widgets import (
    Header,
    Footer,
    Input,
    DataTable,
    Button,
    Label,
    Select,
    Checkbox,
)
from textual.message import Message

from main.network import NetworkKernel
from main.config import ConfigManager
from main.db import LibraryVault

SORT_OPTIONS = [
    ("Most Downloaded", "dl_count:desc"),
    ("Highest Rated", "rate_average_2dp:desc"),
    ("Newest", "release_date:desc"),
    ("Oldest", "release_date:asc"),
    ("Cheapest", "price:asc"),
    ("Most Expensive", "price:desc"),
]

SEARCH_TYPES = [
    ("Keyword / Title", "keyword"),
    ("Tag (e.g. 耳かき)", "tag"),
    ("Voice Actor (e.g. 本渡楓)", "va"),
    ("Circle", "circle"),
]

class SearchApp(App[str]):
    """Textual TUI for searching ASMR.ONE."""
    
    CSS = """
    Screen {
        layout: vertical;
    }
    #search-bar {
        height: 3;
        margin: 1 0;
    }
    #filters {
        height: 3;
        margin-bottom: 1;
    }
    DataTable {
        height: 1fr;
        border: solid cyan;
    }
    #pagination {
        height: 3;
        align: center middle;
    }
    .pagination-btn {
        margin: 0 2;
    }
    """

    BINDINGS = [
        ("q", "quit_app", "Back to Menu"),
        ("a", "add_to_queue", "Add to Queue"),
        ("d", "add_and_download", "Queue & Download"),
        ("p", "play_preview", "Play Audio Preview"),
    ]

    def __init__(self, db: LibraryVault, config: ConfigManager, mainframe: Any):
        super().__init__()
        self.db = db
        self.config = config
        self.mainframe = mainframe
        self.current_page = 1
        self.total_pages = 1
        self.total_results = 0
        self.works_data: List[Dict[str, Any]] = []

    def compose(self) -> ComposeResult:
        yield Header()
        with Vertical():
            with Horizontal(id="search-bar"):
                yield Select(SEARCH_TYPES, id="search-type", value="keyword")
                yield Input(placeholder="Search query...", id="search-input")
                yield Button("Search", id="btn-search", variant="primary")
            with Horizontal(id="filters"):
                yield Select(SORT_OPTIONS, id="sort-select", value="dl_count:desc")
                yield Checkbox("Subtitled Only", id="chk-subtitled")
            
            yield Label("", id="status-label")
            yield DataTable(id="results-table")
            
            with Horizontal(id="pagination"):
                yield Button("<< Prev", id="btn-prev", classes="pagination-btn", disabled=True)
                yield Label("Page 1 / 1", id="lbl-page", classes="pagination-btn")
                yield Button("Next >>", id="btn-next", classes="pagination-btn", disabled=True)
        yield Footer()

    def on_mount(self) -> None:
        table = self.query_one(DataTable)
        table.cursor_type = "row"
        table.add_columns("RJ Code", "Title", "Circle", "CVs", "Tags", "Rating")
        self.query_one("#search-input", Input).focus()

    async def _do_search(self) -> None:
        table = self.query_one(DataTable)
        status = self.query_one("#status-label", Label)
        
        inp = self.query_one("#search-input", Input).value.strip()
        if not inp:
            status.update("[red]Enter a search query.[/red]")
            return
            
        search_type = self.query_one("#search-type", Select).value
        sort_val = self.query_one("#sort-select", Select).value
        subtitled = self.query_one("#chk-subtitled", Checkbox).value
        
        # Format query based on type
        formatted_query = inp
        if search_type == "tag":
            formatted_query = " ".join(t if t.startswith("$") else f"$tagw:{t}$" for t in inp.split())
        elif search_type == "va":
            formatted_query = f"$va:{inp}"
        elif search_type == "circle":
            formatted_query = f"$circle:{inp}"

        status.update(f"[cyan]Searching for '{formatted_query}' (Page {self.current_page})...[/cyan]")
        table.clear()
        
        def run_search_sync():
            async def fetch():
                kernel = NetworkKernel(self.config)
                params: dict = {
                    "keyword": formatted_query,
                    "page": str(self.current_page),
                    "subtitle": "1" if subtitled else "0",
                    "order": sort_val,
                }
                try:
                    res = await kernel.fetch("/api/works", params=params)
                    if not res or 'works' not in res or not res['works']:
                        return [], 0
                    return res['works'], res.get('totalCount', len(res['works']))
                except Exception as e:
                    return [], 0
                finally:
                    await kernel.shutdown()
            return asyncio.run(fetch())

        # Run via thread to not block UI
        works, total = await asyncio.to_thread(run_search_sync)
        
        self.works_data = works
        self.total_results = total
        
        if not works:
            status.update("[yellow]No results found.[/yellow]")
            self.total_pages = 1
        else:
            self.total_pages = max(1, (total + 19) // 20)
            status.update(f"[green]Found {total} results.[/green]")
            for item in works:
                code = str(item.get('source_id') or item.get('id') or '').upper()
                if not code.startswith(('RJ', 'VJ', 'BJ')):
                    code = f"RJ{code}"
                
                title = item.get('title', 'Unknown')
                if len(title) > 30: title = title[:27] + "..."
                
                circle = item.get('name', '')
                if not circle and item.get('circle'):
                    circle = item.get('circle', {}).get('name', '')
                circle = circle[:15]
                
                cvs = ", ".join([v['name'] for v in item.get('vas', [])])
                tags = ", ".join([t['name'] for t in item.get('tags', [])])
                rating = f"★ {item.get('rate_average_2dp', 0.0):.2f}"
                
                table.add_row(code, title, circle, cvs[:15], tags[:20], rating, key=code)
        
        # Update pagination
        self.query_one("#lbl-page", Label).update(f"Page {self.current_page} / {self.total_pages}")
        self.query_one("#btn-prev", Button).disabled = self.current_page <= 1
        self.query_one("#btn-next", Button).disabled = self.current_page >= self.total_pages

    async def on_button_pressed(self, event: Button.Pressed) -> None:
        if event.button.id == "btn-search":
            self.current_page = 1
            await self._do_search()
        elif event.button.id == "btn-prev":
            if self.current_page > 1:
                self.current_page -= 1
                await self._do_search()
        elif event.button.id == "btn-next":
            if self.current_page < self.total_pages:
                self.current_page += 1
                await self._do_search()
                
    async def on_input_submitted(self, event: Input.Submitted) -> None:
        if event.input.id == "search-input":
            self.current_page = 1
            await self._do_search()

    def get_selected_code(self) -> Optional[str]:
        table = self.query_one(DataTable)
        if not table.is_valid_row_index(table.cursor_row):
            return None
        row_key = table.coordinate_to_cell_key(table.cursor_coordinate).row_key
        return row_key.value

    def action_quit_app(self) -> None:
        self.exit("quit")
        
    def action_add_to_queue(self) -> None:
        code = self.get_selected_code()
        if code:
            self.db.queue_add(code)
            self.query_one("#status-label", Label).update(f"[bold green]Added {code} to download queue.[/bold green]")
            
    def action_add_and_download(self) -> None:
        code = self.get_selected_code()
        if code:
            self.db.queue_add(code)
            self.exit("process_queue")
            
    def action_play_preview(self) -> None:
        code = self.get_selected_code()
        if code:
            self.exit(f"preview:{code}")
