import asyncio
import html
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Sequence
from urllib.parse import urlparse

import aiohttp

from main.constants import normalize_work_code

_DLSITE_LOCALE_MAP = {
    "en": "en_US",
    "en-us": "en_US",
    "en_us": "en_US",
    "ja": "ja_JP",
    "ja-jp": "ja_JP",
    "ja_jp": "ja_JP",
    "jp": "ja_JP",
    "zh-cn": "zh_CN",
    "zh_cn": "zh_CN",
    "zh-hans": "zh_CN",
    "zh-tw": "zh_TW",
    "zh_tw": "zh_TW",
    "zh-hant": "zh_TW",
    "zh-hk": "zh_TW",
}

_ALLOWED_DLSITE_HOST_SUFFIXES = ("dlsite.jp", "dlsite.com")
_HTML_TAG_RE = re.compile(r"<[^>]+>")
_HTML_LINEBREAK_RE = re.compile(r"<(?:br\s*/?|/p|/div|/li|/h[1-6])>", re.IGNORECASE)
_DESC_BLOCK_RE = re.compile(
    r'<div[^>]+itemprop=["\']description["\'][^>]*>(.*?)</div>\s*(?:</div>|<!--|<section|<div class=["\']work_parts)',
    re.IGNORECASE | re.DOTALL,
)
_SAMPLE_IMAGE_RE = re.compile(
    r'(?:data-src|src)=["\']((?:https?:)?//img\.dlsite\.jp/modpub/images2/work/[^"\']+\.(?:jpg|jpeg|png|webp))["\']',
    re.IGNORECASE,
)


_ERROR_CONTAINER_RE = re.compile(r'class=["\'][^"\']*\berror_container\b', re.IGNORECASE)
_GEO_BLOCK_PHRASE_RE = re.compile(
    r"(not available in your country or region|not available in your region|現在お住まいの地域からはご利用いただけません|お住まいの地域からは購入|ご指定の地域)",
    re.IGNORECASE,
)


class DLsiteGeoBlockedError(Exception):
    """Raised when DLsite serves an HTTP 200 geo-restriction / error container page."""


def is_dlsite_geo_blocked_html(raw_html: Optional[str]) -> bool:
    """Return True when DLsite HTML indicates a geo-restricted or unavailable page."""
    if not raw_html:
        return False
    return bool(_ERROR_CONTAINER_RE.search(raw_html) and (
        _GEO_BLOCK_PHRASE_RE.search(raw_html) or "error_box_inner" in raw_html
    )) or bool(_GEO_BLOCK_PHRASE_RE.search(raw_html))


def normalize_dlsite_locale(raw_locale: Optional[str]) -> str:
    """Map UI or ISO locale tags to DLsite's supported locale codes."""
    key = (raw_locale or "").strip().lower().replace("_", "-")
    if key in _DLSITE_LOCALE_MAP:
        return _DLSITE_LOCALE_MAP[key]
    if key.startswith("zh-tw") or key.startswith("zh-hk") or key.startswith("zh-hant"):
        return "zh_TW"
    if key.startswith("zh"):
        return "zh_CN"
    if key.startswith("en"):
        return "en_US"
    return "ja_JP"


def dlsite_sites_for_code(work_code: str) -> Sequence[str]:
    """Return DLsite storefront sections to try in priority order for a work code."""
    upper = work_code.strip().upper()
    if upper.startswith("VJ"):
        return ("pro", "maniax")
    if upper.startswith("BJ"):
        return ("books", "maniax")
    return ("maniax", "home")


def build_dlsite_store_url(work_code: str, site: str = "maniax", locale: str = "ja_JP") -> str:
    """Build the canonical public DLsite product page URL."""
    dl_locale = normalize_dlsite_locale(locale)
    return f"https://www.dlsite.com/{site}/work/=/product_id/{work_code}.html/?locale={dl_locale}"


def _sanitize_dlsite_url(raw_url: Any) -> str:
    text = str(raw_url or "").strip()
    if not text:
        return ""
    if text.startswith("//"):
        text = f"https:{text}"
    parsed = urlparse(text)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        return ""
    host = parsed.hostname.lower()
    if not any(host == suffix or host.endswith(f".{suffix}") for suffix in _ALLOWED_DLSITE_HOST_SUFFIXES):
        return ""
    return text


def _clean_plain_text(raw_html: Any, *, preserve_breaks: bool = False) -> str:
    text = str(raw_html or "")
    if not text:
        return ""
    if preserve_breaks:
        text = _HTML_LINEBREAK_RE.sub("\n", text)
    text = _HTML_TAG_RE.sub("", text)
    text = html.unescape(text)
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines()]
    cleaned = "\n".join(line for line in lines if line) if preserve_breaks else " ".join(l for l in lines if l)
    return cleaned.strip()


def extract_dlsite_description_from_html(page_html: str) -> str:
    """Extract clean plain-text synopsis paragraphs from a DLsite product page."""
    if not page_html:
        return ""
    match = _DESC_BLOCK_RE.search(page_html)
    if match:
        return _clean_plain_text(match.group(1), preserve_breaks=True)[:2400]
    fallback = re.search(
        r'<meta[^>]+(?:property=["\']og:description["\']|name=["\']description["\'])[^>]+content=["\']([^"\']+)["\']',
        page_html,
        re.IGNORECASE,
    )
    return _clean_plain_text(fallback.group(1), preserve_breaks=True)[:1200] if fallback else ""


def _extract_creator_names(product: Dict[str, Any]) -> List[str]:
    names: List[str] = []
    seen: set[str] = set()
    for container_key in ("cregit", "creators"):
        container = product.get(container_key)
        if not isinstance(container, dict):
            continue
        voice_entries = container.get("voice_by") or container.get("voice") or []
        if not isinstance(voice_entries, list):
            continue
        for entry in voice_entries:
            val = entry.get("name") if isinstance(entry, dict) else entry
            clean = _clean_plain_text(val)
            if clean and clean not in seen:
                seen.add(clean)
                names.append(clean)
    return names


def _extract_image_list(product: Dict[str, Any], page_html: str = "") -> List[str]:
    urls: List[str] = []
    seen: set[str] = set()
    raw_samples = product.get("image_samples")
    if isinstance(raw_samples, list):
        for item in raw_samples:
            candidate = item.get("url") if isinstance(item, dict) else item
            safe = _sanitize_dlsite_url(candidate)
            if safe and safe not in seen:
                seen.add(safe)
                urls.append(safe)
    if not urls and page_html:
        for raw_src in _SAMPLE_IMAGE_RE.findall(page_html):
            safe = _sanitize_dlsite_url(raw_src)
            if safe and safe not in seen and "_img_main" not in safe:
                seen.add(safe)
                urls.append(safe)
                if len(urls) >= 12:
                    break
    return urls


def _to_int(val: Any, default: int = 0) -> int:
    try:
        return int(float(val))
    except (TypeError, ValueError):
        return default


def _to_float(val: Any, default: float = 0.0) -> float:
    try:
        return float(val)
    except (TypeError, ValueError):
        return default


def parse_dlsite_product_payload(
    work_code: str,
    *,
    site: str,
    locale: str,
    product_json: Any = None,
    ajax_json: Any = None,
    page_html: str = "",
) -> Optional[Dict[str, Any]]:
    """Validate and merge DLsite product.json, info/ajax, and optional HTML into a stable dict."""
    product: Dict[str, Any] = {}
    if isinstance(product_json, list) and product_json and isinstance(product_json[0], dict):
        product = product_json[0]
    elif isinstance(product_json, dict):
        product = product_json

    ajax_entry: Dict[str, Any] = {}
    if isinstance(ajax_json, dict):
        raw_entry = ajax_json.get(work_code) or next(iter(ajax_json.values()), None)
        if isinstance(raw_entry, dict):
            ajax_entry = raw_entry

    if not product and not ajax_entry:
        return None

    dl_locale = normalize_dlsite_locale(locale)
    title = _clean_plain_text(ajax_entry.get("work_name") or product.get("work_name"))
    if not title:
        return None

    raw_genres = product.get("genres")
    genres: List[str] = []
    if isinstance(raw_genres, list):
        for g in raw_genres:
            name = _clean_plain_text(g.get("name") if isinstance(g, dict) else g)
            if name and name not in genres:
                genres.append(name)

    image_main = product.get("image_main")
    cover_candidate = image_main.get("url") if isinstance(image_main, dict) else image_main
    if not cover_candidate:
        cover_candidate = ajax_entry.get("work_image")
    cover_url = _sanitize_dlsite_url(cover_candidate)

    raw_date = str(product.get("regist_date") or "").strip()
    release_date = raw_date[:10] if len(raw_date) >= 10 else raw_date

    intro = _clean_plain_text(product.get("intro_s"))
    description = extract_dlsite_description_from_html(page_html) or intro

    price = _to_int(ajax_entry.get("price", product.get("price")))
    official_price = _to_int(ajax_entry.get("official_price", product.get("official_price")), price)
    discount_rate = _to_int(ajax_entry.get("discount_rate", product.get("discount_rate")))

    return {
        "work_code": work_code,
        "locale": dl_locale,
        "site": site,
        "store_url": build_dlsite_store_url(work_code, site=site, locale=dl_locale),
        "title": title,
        "circle": _clean_plain_text(product.get("maker_name") or ajax_entry.get("maker_name")),
        "cv": _extract_creator_names(product),
        "series": _clean_plain_text(product.get("series_name")),
        "genres": genres,
        "age_category": _clean_plain_text(product.get("age_category_string")),
        "work_type": _clean_plain_text(ajax_entry.get("work_type") or product.get("work_type_string")),
        "release_date": release_date,
        "price": price,
        "official_price": official_price,
        "discount_rate": discount_rate,
        "rating": round(_to_float(ajax_entry.get("rate_average_2dp", product.get("rate_average_2dp"))), 2),
        "rate_count": _to_int(ajax_entry.get("rate_count", product.get("rate_count"))),
        "dl_count": _to_int(ajax_entry.get("dl_count", product.get("dl_count"))),
        "intro": intro,
        "description": description,
        "cover_url": cover_url,
        "sample_images": _extract_image_list(product, page_html),
        "file_size": _clean_plain_text(product.get("file_size") or product.get("file_type")),
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "cached": False,
    }


async def _fetch_json(session: aiohttp.ClientSession, url: str, proxy: Optional[str]) -> Any:
    async with session.get(url, proxy=proxy or None, allow_redirects=True) as resp:
        if resp.status != 200:
            return None
        return await resp.json(content_type=None)


async def _fetch_text(session: aiohttp.ClientSession, url: str, proxy: Optional[str]) -> str:
    async with session.get(url, proxy=proxy or None, allow_redirects=True) as resp:
        if resp.status != 200:
            return ""
        return await resp.text(errors="replace")


async def fetch_dlsite_work_info(
    raw_code: str,
    *,
    locale: Optional[str] = None,
    proxy: Optional[str] = None,
    timeout: int = 20,
) -> Optional[Dict[str, Any]]:
    """Fetch official localized work metadata from DLsite public endpoints."""
    work_code = normalize_work_code(raw_code)
    dl_locale = normalize_dlsite_locale(locale)
    client_timeout = aiohttp.ClientTimeout(total=max(5, int(timeout or 20)))
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Accept-Language": f"{dl_locale.replace('_', '-')},en;q=0.8,ja;q=0.7",
    }
    cookies = {"adultchecked": "1", "locale": dl_locale}

    # ThreadedResolver avoids Windows aiodns/c-ares "Could not contact DNS servers" failures.
    connector = aiohttp.TCPConnector(resolver=aiohttp.ThreadedResolver())
    async with aiohttp.ClientSession(
        connector=connector,
        timeout=client_timeout,
        headers=headers,
        cookies=cookies,
    ) as session:
        sites = dlsite_sites_for_code(work_code)
        saw_geo_block = False
        for site in sites:
            product_url = f"https://www.dlsite.com/{site}/api/=/product.json?workno={work_code}&locale={dl_locale}"
            ajax_url = (
                f"https://www.dlsite.com/{site}/product/info/ajax"
                f"?product_id={work_code}&cdn_cache_min=1&locale={dl_locale}"
            )
            product_json, ajax_json = await asyncio.gather(
                _fetch_json(session, product_url, proxy),
                _fetch_json(session, ajax_url, proxy),
            )
            page_url = build_dlsite_store_url(work_code, site=site, locale=dl_locale)
            if not product_json and not ajax_json:
                # DLsite returns HTTP 200 with div.error_container on geo-restricted works.
                if site == sites[0]:
                    probe_html = await _fetch_text(session, page_url, proxy)
                    if is_dlsite_geo_blocked_html(probe_html):
                        saw_geo_block = True
                continue

            page_html = await _fetch_text(session, page_url, proxy)
            if is_dlsite_geo_blocked_html(page_html):
                saw_geo_block = True
                if not product_json and not ajax_json:
                    continue

            parsed = parse_dlsite_product_payload(
                work_code,
                site=site,
                locale=dl_locale,
                product_json=product_json,
                ajax_json=ajax_json,
                page_html=page_html,
            )
            if parsed is not None:
                return parsed
        if saw_geo_block:
            raise DLsiteGeoBlockedError(work_code)
    return None
