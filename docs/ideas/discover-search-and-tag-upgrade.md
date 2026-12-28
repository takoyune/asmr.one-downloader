# Discover Structured Query Composer & Bilingual Tag Pipeline

## Problem Statement
**How might we** turn ASMR.ONE's `$token:` search syntax and scattered Japanese/Chinese tag metadata into an **English-first, visual query composer** where power filters (`$tag:`, `$tagw:`, `$va:`, `$circle:`, `$rate:`, `$sell:`, `$duration:`, `$age:`, `$lang:`, `$price:`, and `-` exclusions) work seamlessly alongside human-readable tags across Discover and Library?

## Recommended Direction
Combine three tightly scoped upgrades into the existing Discover workspace:

1. **Bidirectional ASMR.ONE Query Composer & Presets**
   - Unify typed syntax and visual controls into one interactive chip pipeline supporting `$tag:` (strict), `$tagw:` (broad), `$va:`, `$circle:`, `$rate:`, `$sell:`, `$duration:`, `$age:`, `$lang:`, `$price:`, and `-` exclusions (`-$...$`).
   - Place advanced numeric/enum filters inside a quiet collapsible **More Filters** strip rather than bloating the top navigation bar.
   - Include starter **Search Recipes** plus user-saved recipes persisted in `localStorage`.
   - Click any active tag chip to flip include/exclude polarity (`+` / `-`) or toggle broad `$tagw:` vs strict `$tag:`.

2. **3-Layer Bilingual Tag Resolution (`JA` + `ZH-CN`/`ZH-TW` -> `EN`)**
   - Expand curated canonical tag metadata in `main/constants.py` and `server/routes/works.py` with Japanese, Simplified Chinese, Traditional Chinese, and English aliases.
   - Deduplicate local DB `works.tags` entries against upstream `i18n` and canonical aliases so variant labels never spawn extra `count: 1` rows in Tag Explorer.
   - Resolve card tags (`_format_search_work` -> `tag_items`) and catalog tags to English-first labels while keeping canonical upstream query names bound to `$tag:` / `$tagw:` searches, with optional Chrome Extension (`Translate Web`) batch fallback for unknown CJK tags.

3. **`/unslop` Discover Polish (Light Slop — Studio-Archival Direction)**
   - **Product:** An English-first audio discovery and offline archiver for ASMR.ONE collectors.
   - **Character:** Quiet, tactile, studio-archival.
   - **World:** Late-night listening desk — deep graphite surfaces, hairline borders, warm brass indicator light, and crisp cover art.
   - **Moments:** Cover artwork and active structured query chips.
   - **Signature:** Monospace RJ/VJ index codes paired with tactile `-` / `+` keycap facet chips.
   - Remove `$token:` jargon from primary tabs, replace tracked uppercase `ACTIVE FILTERS:` with sentence case, replace Tag Box drop shadow with surface step + hairline border, lift Tag Box counts from `10px` to `11px` `tabular-nums`, and apply explicit `lang` + `line-break: strict` styling on CJK tag subtitles.

## Key Assumptions to Validate
- [ ] Active ASMR.ONE mirrors accept standard `$tag:`, `$tagw:`, `$va:`, `$circle:`, `$rate:`, `$sell:`, `$duration:`, `$age:`, `$lang:`, `$price:`, and `-$...$` query syntax on `/api/search/{query}`.
- [ ] Canonical alias deduplication collapses `count: 1` local English/Chinese/Japanese tag duplicates cleanly without hiding unique local tags.
- [ ] English-first card labels backed by raw upstream `name` tokens keep `$tagw:` queries working identically regardless of `tag_language_priority` config.

## MVP Scope
- **Backend:** Canonical JA/ZH-CN/ZH-TW/EN tag alias table in `main/constants.py`, duplicate-free `get_catalog_tags` and enriched `tag_items` on `/api/search` in `server/routes/works.py`, and non-duplicating `$price:` guard in `main/network.py`.
- **Frontend:** Pure query token parser/serializer + recipes module (`web/src/lib/asmrQuery.ts`), extended Discover persistence in `web/src/lib/sessionMemory.ts`, Tag Explorer batch translation option for unmapped CJK tags, and `/unslop` visual cleanup in `web/src/pages/DiscoverPage.tsx`.

## Not Doing (and Why)
- **No floating `$` keystroke autocomplete popup** — collides with CJK IME composition and duplicates the searchable Tag Explorer box.
- **No destructive migration of historical SQLite `works.tags` strings** — normalized non-destructively at `/api/tags` and display time first.
- **No duplicate `Exact Tag Mode` top tab** — `$tag:` vs `$tagw:` lives directly on tag chips as a toggle to keep top navigation clean.
