import time
import asyncio
from typing import Callable, Awaitable, Optional

from rich.table import Table
from rich.prompt import Prompt, Confirm

from main.constants import console, normalize_work_code, get_circle_name, get_localized_tag_name
from main.context import AppContext
from main.network import NetworkKernel, build_asmr_search_request
from main.menus.player import media_player_loop
from main.menus.queue import process_queue

def search_online_works(
    ctx: AppContext,
    run_job_callback: Callable[[str], Awaitable[Optional[int]]],
    keyword: str,
    page: int = 1,
    sort: str = "dl_count",
    order: str = "desc",
    min_price: int = 0,
    max_price: int = 0,
    subtitled_only: bool = False,
    work_type: str = "",
) -> None:
    """Search ASMR.ONE online catalog with pagination and sort support."""
    if page == 1 and keyword.strip():
        ctx.db.search_history_add(keyword.strip())

    SORT_OPTIONS = {
        "1": ("dl_count",        "desc", "Most Downloaded"),
        "2": ("rate_average_2dp","desc", "Highest Rated"),
        "3": ("release_date",    "desc", "Newest"),
        "4": ("release_date",    "asc",  "Oldest"),
        "5": ("price",           "asc",  "Cheapest"),
        "6": ("price",           "desc", "Most Expensive"),
    }
    if page == 1:
        console.print("\n[dim]Sort by:[/dim]")
        for k, (_, _, label) in SORT_OPTIONS.items():
            console.print(f"  [bold cyan]\\[{k}][/bold cyan] {label}")
        sc = Prompt.ask("Sort", choices=list(SORT_OPTIONS.keys()), default="1")
        sort, order, _ = SORT_OPTIONS[sc]

    async def do_search():
        kernel = NetworkKernel(ctx.config)
        endpoint, params = build_asmr_search_request(
            keyword=keyword,
            page=page,
            sort=sort,
            order=order,
            subtitled=subtitled_only,
            min_price=min_price,
        )

        try:
            res = await kernel.fetch(endpoint, params=params)
            if not res or 'works' not in res or not res['works']:
                return [], 0
            raw_works = list(res['works'])
            if max_price > 0:
                raw_works = [w for w in raw_works if (w.get('price') or 0) <= max_price]
            if work_type in ("0", "2"):
                want_video = work_type == "2"
                filtered_works = []
                for w in raw_works:
                    attrs = str(w.get('work_attributes') or '').lower()
                    title_str = str(w.get('title') or '').lower()
                    is_video = any(tok in attrs or tok in title_str for tok in ('動画', 'アニメ', 'mp4', 'video'))
                    if is_video == want_video:
                        filtered_works.append(w)
                raw_works = filtered_works
            pagination = res.get('pagination') if isinstance(res.get('pagination'), dict) else {}
            total_count = int(pagination.get('totalCount') or res.get('totalCount') or len(raw_works))
            return raw_works, total_count
        finally:
            await kernel.shutdown()
        
    works, total = asyncio.run(do_search())
    if not works:
        console.print(f"[yellow]No works found on ASMR.ONE for query: '{keyword}'[/yellow]")
        Prompt.ask("\n[dim]Press Enter to continue...[/dim]", default="")
        return

    per_page = 20
    total_pages = max(1, (total + per_page - 1) // per_page)
    console.print(
        f"[dim]Page {page}/{total_pages}  •  {total} total results  •  "
        f"Sort: [cyan]{sort}[/cyan] ({order})[/dim]\n"
    )

    table = Table(show_header=True, header_style="bold cyan", title=f"Search Results for '{keyword}'")
    table.add_column("#", justify="right")
    table.add_column("Work Code", style="yellow")
    table.add_column("Title")
    table.add_column("Circle", style="green")
    table.add_column("CV", style="magenta")
    table.add_column("Tags", style="blue")
    table.add_column("Rating", justify="right")

    work_map = {}
    for idx, item in enumerate(works[:20], 1):
        code = str(item.get('source_id') or item.get('id') or '').upper()
        if not code.startswith(('RJ', 'VJ', 'BJ')):
            code = f"RJ{code}"
        title = item.get('title', 'Unknown')[:30]
        circle = get_circle_name(item)[:15]
        cvs = ", ".join([v['name'] for v in item.get('vas', [])]) or "N/A"
        tags = ", ".join([get_localized_tag_name(t, getattr(ctx.config, 'tag_language_priority', None)) for t in item.get('tags', [])]) or "N/A"
        rating = f"★ {item.get('rate_average_2dp', 0.0):.2f}"
        table.add_row(str(idx), code, title, circle, cvs[:15], tags[:20], rating)
        work_map[str(idx)] = code
        work_map[code.lower()] = code

    console.print(table)
    inp = Prompt.ask("\nEnter numbers to download (e.g. 1 3), [P <num/code>] to preview audio stream, 'all', or Enter to skip").strip().lower()
    if inp.startswith("p "):
        token = inp[2:].strip()
        target_code = work_map.get(token, token.upper())
        target_code = normalize_work_code(target_code) or target_code.upper()
        console.print(f"[cyan]Fetching sample audio streams for {target_code}...[/cyan]")
        async def get_preview():
            kernel = NetworkKernel(ctx.config)
            try:
                return await kernel.fetch_online_audio_preview(target_code)
            finally:
                await kernel.shutdown()
        streams = asyncio.run(get_preview())
        if streams:
            media_player_loop(ctx, streams)
        else:
            console.print(f"[yellow]No online preview audio found for {target_code}[/yellow]")
            time.sleep(1.5)
        return

    if inp:
        selected_codes = []
        if inp == 'all':
            selected_codes = list(dict.fromkeys(work_map.values()))
        else:
            for token in inp.split():
                if token in work_map:
                    selected_codes.append(work_map[token])

        if selected_codes:
            for code in list(dict.fromkeys(selected_codes)):
                ctx.db.queue_add(code)
            console.print(f"[green]Added {len(selected_codes)} work(s) to the queue![/green]")
            time.sleep(1)
            if Confirm.ask("Process queue now?"):
                process_queue(ctx, run_job_callback)
    
    # Pagination navigation
    nav_opts = []
    if page > 1:
        nav_opts.append("[P] Prev")
    if page < total_pages:
        nav_opts.append("[N] Next")
    if nav_opts:
        console.print("  " + "   ".join(nav_opts) + "   [B] Back")
        nav = Prompt.ask("Navigate", default="b").strip().lower()
        if nav == "n" and page < total_pages:
            search_online_works(
                ctx, run_job_callback, keyword, page + 1, sort, order,
                min_price, max_price, subtitled_only, work_type
            )
        elif nav == "p" and page > 1:
            search_online_works(
                ctx, run_job_callback, keyword, page - 1, sort, order,
                min_price, max_price, subtitled_only, work_type
            )
