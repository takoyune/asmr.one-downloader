# Interactive Scrollable Tag & Voice Actor Box (`DiscoverPage`)

## Problem Statement
> **How Might We** turn ASMR.ONE's raw `$tagw:...$` / `-$tagw:...$` / `$va:...$` / `$circle:...$` search syntax into a single scrollable box where users can browse all tags and voice actors in one place, click to Include (`+`) or Exclude (`-`), and remove selected filters with one click?

## Recommended Direction
Provide a **Collapsible Scrollable Tag & VA Box** directly inside the `Discover` search area (automatically opening when the user clicks the `Tag ($tagw:)` or `Voice Actor ($va:)` tab, or via a **"Browse All Tags"** toggle button):
1. **All Tags in One Scrollable Box**: Displays the full ASMR.ONE tag catalog (`/api/tags` + curated bilingual quick-picks + local library tags) and voice actors (`/api/vas`) inside a bounded scrollable container (`max-h-64 overflow-y-auto`) with an instant client-side filter input and category tabs (`All Tags`, `Ear & ASMR`, `Sleep & Healing`, `Roleplay & Character`, `Voice Actors (CV)`).
2. **Tri-State Selection (`+ Include`, `- Exclude`, `× Remove`)**:
   - Clicking a tag in the scrollable box toggles it as an **Included (`+`)** filter (`$tagw:TagName$`).
   - Clicking its **`-`** button (or clicking an included chip to cycle) marks it as **Excluded (`-`)** (`-$tagw:TagName$`).
   - All active included and excluded tags/VAs/circles render in a **Selected Filter Chip Bar** above the search input where each chip can be flipped between `+` and `-` or removed (`×`) with one click.
3. **Interactive Card Pills**: Clicking any tag, CV, or circle badge on a `DiscoverWorkCard` immediately adds or toggles it in the active filter chips and refreshes results.

## Key Assumptions to Validate
- [x] Upstream `/api/tags` and `/api/vas` return full lists of tag/VA objects (`id`, `name`, `count`, `i18n`) that can be cached in memory on the backend (`GET /api/tags`, `GET /api/vas`) with an automatic fallback to a built-in bilingual curated catalog and local SQLite tags.
- [x] `build_asmr_search_request` already routes space-separated `$tagw:...$`, `-$tagw:...$`, `$va:...$`, and `$circle:...$` tokens to `/api/search/{encoded_query}`.

## MVP Scope
- Backend: `GET /api/tags` and `GET /api/vas` in `server/routes/works.py` with 10-minute in-memory caching, bilingual curated fallback tags, and local library tag/CV enrichment.
- Frontend:
  - `api.getCatalogTags()` and `api.getCatalogVas()` in `web/src/lib/api.ts`.
  - Scrollable Tag & VA Box in `web/src/pages/DiscoverPage.tsx` (`max-h-64 overflow-y-auto`), auto-opened when clicking the `Tag ($tagw:)` or `Voice Actor ($va:)` tab.
  - Active Filter Chip Bar (`+ Include` green/accent pill, `- Exclude` red pill, click `+`/`-` to flip, click `×` to remove, `Clear All` button).
  - Clickable tag, CV, and circle badges on every `DiscoverWorkCard`.

## Not Doing (and Why)
- **Not building nested boolean `OR` expression trees**: Upstream ASMR.ONE search uses flat space-separated include (`$tagw:X$`) and exclude (`-$tagw:Y$`) tokens.
- **Not firing a network request on every keystroke inside the tag box filter**: Filtering the 1,000+ tags inside the scrollable box happens instantaneously client-side.
