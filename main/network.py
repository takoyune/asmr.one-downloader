from __future__ import annotations
import re
import time
import json
import urllib.request
from urllib.parse import quote
import random
import asyncio
import logging
from typing import Optional, Tuple, List, Dict
import aiohttp
from aiohttp import ClientTimeout
import yarl

from main.constants import USER_AGENTS, HOSTNAME_MIRRORS, console
from main.config import ConfigManager
from main.models import WorkMetadata

_ASMR_ORDER_ALIASES = {
    "release_date": "release",
}
_LEGACY_EXCLUDE_TOKEN_RE = re.compile(
    r"-\$(tagw?|va|circle|rate|sell|duration|age|lang|price):([^\n$]+?)\$",
    re.IGNORECASE,
)


def build_asmr_search_request(
    keyword: str = "",
    page: int = 1,
    sort: str = "dl_count",
    order: str = "desc",
    subtitled: bool = False,
    min_price: int = 0,
) -> Tuple[str, Dict[str, str]]:
    """Build valid ASMR.ONE `/api/works` or `/api/search/{query}` endpoint and query params."""
    query = _LEGACY_EXCLUDE_TOKEN_RE.sub(r"$-\1:\2$", keyword.strip())
    if min_price > 0 and "$price:" not in query.lower():
        price_token = f"$price:{int(min_price)}$"
        query = f"{query} {price_token}".strip()

    endpoint = f"/api/search/{quote(query, safe='')}" if query else "/api/works"
    mapped_order = _ASMR_ORDER_ALIASES.get(sort, sort or "dl_count")
    sort_dir = "asc" if str(order).lower() == "asc" else "desc"
    params: Dict[str, str] = {
        "page": str(max(1, int(page))),
        "subtitle": "1" if subtitled else "0",
        "order": mapped_order,
        "sort": sort_dir,
    }
    return endpoint, params

def _create_connector(proxy: Optional[str] = None, dns: Optional[str] = None) -> Optional[aiohttp.TCPConnector]:
    """Builds an aiohttp TCPConnector configuring SOCKS proxies and custom DNS servers, with safe fallbacks."""
    if proxy and proxy.startswith("socks"):
        try:
            from aiohttp_socks import ProxyConnector
            return ProxyConnector.from_url(proxy)
        except Exception as e:
            logging.warning(f"Failed to load ProxyConnector for SOCKS proxy ({e}), using standard TCPConnector")

    if dns and dns.lower() != "auto":
        try:
            from aiohttp.resolver import AsyncResolver
            resolver = AsyncResolver(nameservers=[dns])
            return aiohttp.TCPConnector(resolver=resolver)
        except Exception as e:
            logging.warning(f"AsyncResolver with custom DNS '{dns}' unavailable ({e}). Falling back to ThreadedResolver.")

    from aiohttp.resolver import ThreadedResolver
    return aiohttp.TCPConnector(resolver=ThreadedResolver())

class NetworkKernel:
    """Handles network operations and API communication."""
    def __init__(self, config: ConfigManager):
        self.config = config
        self.session: Optional[aiohttp.ClientSession] = None
        self._last_req = 0
        self._rate_limit_lock = asyncio.Lock()

    async def boot(self) -> None:
        """Initialize HTTP session."""
        if self.session is None or self.session.closed:
            headers = {
                "User-Agent": random.choice(USER_AGENTS),
                "Referer": "https://asmr.one/",
                "Origin": "https://asmr.one"
            }
            
            timeout = ClientTimeout(
                total=None, 
                connect=self.config.timeout, 
                sock_read=self.config.timeout
            )
            
            dns_ip = getattr(self.config, 'dns', None)
            if dns_ip and dns_ip.lower() == "auto":
                fastest_dns = await NetworkDiagnostics.scan_best_dns(self.config.proxy)
                if fastest_dns:
                    dns_ip = fastest_dns
                    self.config.dns = fastest_dns # Save it for the session
                else:
                    dns_ip = None # fallback to threaded resolver if scan fails
                    
            connector = _create_connector(self.config.proxy, dns_ip)
                
            self.session = aiohttp.ClientSession(
                headers=headers, 
                timeout=timeout,
                connector=connector
            )

    async def shutdown(self) -> None:
        """Close HTTP session."""
        if self.session and not self.session.closed:
            await self.session.close()

    async def fetch(self, endpoint: str, params: dict = None) -> Optional[dict]:
        """Fetch JSON data from API endpoint with dynamic mirror failover."""
        await self.boot()
        
        # Candidate mirrors for dynamic failover
        candidate_mirrors = [self.config.mirror] + [m for m in HOSTNAME_MIRRORS if m != self.config.mirror]
        proxy = self.config.proxy if self.config.proxy and not self.config.proxy.startswith("socks") else None
        
        last_error = None
        for mirror_idx, current_mirror in enumerate(candidate_mirrors):
            url = f"{current_mirror}{endpoint}"
            for attempt in range(2 if mirror_idx > 0 else 3):
                try:
                    async with self.session.get(url, params=params, proxy=proxy) as resp:
                        if resp.status == 429:  # Rate limit
                            await asyncio.sleep(2 ** (attempt + 2))
                            continue
                        if resp.status == 404:
                            return None
                        if 400 <= resp.status < 500:
                            logging.warning(f"API returned HTTP {resp.status} for {url}; skipping mirror retries.")
                            return None
                        if resp.status >= 500:
                            logging.warning(f"Mirror {current_mirror} returned HTTP {resp.status}. Trying next mirror.")
                            break
                        resp.raise_for_status()
                        data = await resp.json()
                        
                        if current_mirror != self.config.mirror:
                            logging.info(f"Dynamically switched active mirror to {current_mirror}")
                            self.config.mirror = current_mirror
                            
                        # Throttle AFTER success — does not block concurrent in-flight requests
                        async with self._rate_limit_lock:
                            elapsed = time.time() - self._last_req
                            if elapsed < 0.3:
                                await asyncio.sleep(0.3 - elapsed)
                            self._last_req = time.time()
                        return data
                except (aiohttp.ClientError, asyncio.TimeoutError) as e:
                    last_error = e
                    logging.warning(f"API request failed on attempt {attempt + 1} for {url}: {e}")
                    await asyncio.sleep(1)
                except Exception as e:
                    logging.exception(f"Unexpected error during fetch for {url}")
                    return None
                    
        if last_error:
            logging.error(f"All candidate mirrors failed for {endpoint}: {last_error}")
        return None

    async def fetch_work_info_async(self, work_code: str) -> Optional[WorkMetadata]:
        """Fetch WorkMetadata for a work code from ASMR.ONE."""
        lookup_id = re.sub(r'^(?:RJ|VJ|BJ)0*', '', work_code, flags=re.IGNORECASE)
        meta_raw = await self.fetch(f"/api/workInfo/{lookup_id}")
        if not meta_raw:
            return None
        return WorkMetadata(
            rj_id=work_code,
            title=meta_raw.get('title', 'Unknown'),
            circle=meta_raw.get('circle', {}).get('name', 'Unknown') if isinstance(meta_raw.get('circle'), dict) else str(meta_raw.get('circle', 'Unknown')),
            cv=[v['name'] for v in meta_raw.get('vas', [])],
            tags=[t.get('name', '') for t in meta_raw.get('tags', [])],
            price=meta_raw.get('price', 0),
            source_url=meta_raw.get('source_url', ''),
            dl_count=meta_raw.get('dl_count', 0),
            rating=meta_raw.get('rate_average_2dp', 0.0),
            release_date=meta_raw.get('release_date', ''),
            cover_url=meta_raw.get('mainCoverUrl', '')
        )

    def _run_sync(self, coro_factory):
        """Run an async network coroutine synchronously, cleaning up ephemeral sessions."""
        async def _runner():
            try:
                return await coro_factory()
            finally:
                await self.shutdown()

        try:
            asyncio.get_running_loop()
            import concurrent.futures
            with concurrent.futures.ThreadPoolExecutor() as pool:
                return pool.submit(lambda: asyncio.run(_runner())).result()
        except RuntimeError:
            return asyncio.run(_runner())

    def fetch_work_info(self, work_code: str) -> Optional[WorkMetadata]:
        """Sync wrapper for fetch_work_info_async."""
        try:
            return self._run_sync(lambda: self.fetch_work_info_async(work_code))
        except Exception as e:
            logging.error(f"fetch_work_info failed for {work_code}: {e}")
            return None

    async def fetch_tracks_raw_async(self, work_code: str) -> Optional[List[dict]]:
        """Fetch raw track hierarchy list for a work code."""
        lookup_id = re.sub(r'^(?:RJ|VJ|BJ)0*', '', work_code, flags=re.IGNORECASE)
        meta_raw = await self.fetch(f"/api/workInfo/{lookup_id}")
        track_id = str((meta_raw or {}).get('id') or lookup_id)
        data = await self.fetch(f"/api/tracks/{track_id}?v=2")
        return data if isinstance(data, list) else None

    def fetch_tracks_raw(self, work_code: str) -> Optional[List[dict]]:
        """Sync wrapper for fetch_tracks_raw_async."""
        try:
            return self._run_sync(lambda: self.fetch_tracks_raw_async(work_code))
        except Exception as e:
            logging.error(f"fetch_tracks_raw failed for {work_code}: {e}")
            return None

    async def fetch_online_audio_preview(self, work_code: str) -> List[dict]:
        """Fetch online work track hierarchy and extract audio stream dicts."""
        lookup_id = re.sub(r'^(?:RJ|VJ|BJ)0*', '', work_code, flags=re.IGNORECASE)
        meta_raw = await self.fetch(f"/api/workInfo/{lookup_id}")
        if not meta_raw:
            return []
            
        track_id = str(meta_raw.get('id') or work_code)
        tracks_raw = await self.fetch(f"/api/tracks/{track_id}?v=2")
        if not tracks_raw:
            return []
            
        audio_streams = []
        def extract_nodes(nodes):
            for n in nodes:
                if n.get("type") == "folder":
                    extract_nodes(n.get("children", []))
                elif "mediaDownloadUrl" in n:
                    media_type = n.get("type", "file")
                    url = n["mediaDownloadUrl"]
                    ext = yarl.URL(url).suffix.lower()
                    if media_type == 'audio' or ext in ('.mp3', '.flac', '.wav', '.m4a', '.ogg', '.aac'):
                        audio_streams.append({
                            "title": f"[{work_code}] {n.get('title', 'Unknown')}",
                            "url": url
                        })
                        
        if isinstance(tracks_raw, list):
            extract_nodes(tracks_raw)
        return audio_streams

    async def stream(self, url, headers: dict = None, allow_redirects: bool = True) -> aiohttp.ClientResponse:
        """Stream a file download."""
        await self.boot()
        proxy = self.config.proxy if self.config.proxy and not self.config.proxy.startswith("socks") else None
        if isinstance(url, yarl.URL):
            cdn_url = url
            url_str = str(url)
        else:
            url_str = str(url)
            cdn_url = yarl.URL(url_str)
        
        # If the URL points to the CDN (not the API mirror), download directly.
        # The mirror-rotation logic is only for API endpoints; CDN hostnames are
        # different servers and should never have their host swapped.
        api_hosts = {yarl.URL(m).host for m in HOSTNAME_MIRRORS}
        if cdn_url.host not in api_hosts:
            try:
                resp = await self.session.get(
                    cdn_url,
                    headers=headers,
                    proxy=proxy,
                    allow_redirects=allow_redirects,
                )
                return resp
            except Exception as e:
                logging.error(f"CDN stream failed for {url_str}: {e}")
                raise
        
        # For API-hosted files, try all mirrors in order
        mirrors = [self.config.mirror] + [m for m in HOSTNAME_MIRRORS if m != self.config.mirror]
        last_exc = None
        for mirror in mirrors:
            mirror_url = yarl.URL(mirror)
            current_url = cdn_url.with_scheme(mirror_url.scheme).with_host(mirror_url.host)
            if mirror_url.port:
                current_url = current_url.with_port(mirror_url.port)
                
            try:
                resp = await self.session.get(
                    current_url,
                    headers=headers,
                    proxy=proxy,
                    allow_redirects=allow_redirects,
                )
                if resp.status in (500, 502, 503, 504):
                    resp.close()
                    continue
                return resp
            except Exception as e:
                logging.warning(f"Mirror {mirror} failed for stream: {e}")
                last_exc = e
                
        logging.error(f"All mirrors failed for stream {url_str}")
        if last_exc:
            raise last_exc
        raise Exception(f"All mirrors failed to stream {url_str}")


class NetworkDiagnostics:
    """Handles network diagnostic tests like latency and uptimerobot checks."""

    @staticmethod
    async def scan_best_dns(proxy: Optional[str] = None) -> Optional[str]:
        """Fetch Japanese public DNS servers and test for the fastest one."""
        console.print("[cyan]Fetching public Japan DNS list...[/cyan]")
        url = "https://public-dns.info/nameserver/jp.json"
        
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            loop = asyncio.get_running_loop()
            def fetch():
                with urllib.request.urlopen(req, timeout=10) as r:
                    return json.loads(r.read().decode("utf-8"))
            data = await loop.run_in_executor(None, fetch)
        except Exception as e:
            console.print(f"[red]Failed to fetch DNS list: {e}[/red]")
            return None

        # Filter for high reliability and take a random sample of 30 to test
        reliable = [d["ip"] for d in data if d.get("reliability", 0) >= 0.9]
        if not reliable:
            return None
            
        candidates = random.sample(reliable, min(30, len(reliable)))
        console.print(f"[cyan]Testing {len(candidates)} reliable DNS servers...[/cyan]")
        
        async def ping_dns(ip: str) -> Tuple[str, float]:
            start = time.time()
            try:
                connector = _create_connector(proxy, ip)
                
                async with aiohttp.ClientSession(connector=connector) as session:
                    p = proxy if proxy and not proxy.startswith("socks") else None
                    # We just need to check if it resolves and connects quickly
                    # using the fastest API mirror endpoint (asmr-200.com)
                    async with session.head("https://api.asmr-200.com/api/tracks/01568205", proxy=p, timeout=5) as resp:
                        resp.raise_for_status()
                        return ip, time.time() - start
            except Exception:
                return ip, float('inf')

        results = await asyncio.gather(*[ping_dns(ip) for ip in candidates])
        valid = [(ip, t) for ip, t in results if t != float('inf')]
        
        if not valid:
            from rich.panel import Panel
            msg = (
                "[bold yellow]DNS Resolution Failed[/bold yellow]\n\n"
                "None of the configured DNS servers could reach ASMR.ONE.\n"
                "This usually means you are actively being blocked by your ISP's firewall,\n"
                "or your proxy connection has died.\n\n"
                "Recommendation: Connect to [bold cyan]Cloudflare WARP[/bold cyan] and try again."
            )
            console.print(Panel(msg, title="[bold red]Network Error[/bold red]", border_style="red", expand=False))
            return None
            
        valid.sort(key=lambda x: x[1])
        fastest_ip = valid[0][0]
        console.print(f"[green]Selected fastest DNS: {fastest_ip} ({valid[0][1]*1000:.0f}ms)[/green]")
        await asyncio.sleep(0.250)  # Allow aiohttp to clean up pycares tasks
        return fastest_ip

    @staticmethod
    async def test_mirrors(proxy: Optional[str], dns: Optional[str] = None) -> Optional[str]:
        """Test all mirrors concurrently and return the fastest one."""
        console.print("[cyan]Testing API mirrors...[/cyan]")
        results = await NetworkDiagnostics.get_all_latencies(proxy, dns)
        valid = [r for r in results if r[1] != float('inf')]
        if not valid:
            return None
        fastest = valid[0]
        console.print(f"[green]Selected fastest mirror: {fastest[0]} ({fastest[1]*1000:.0f}ms)[/green]")
        await asyncio.sleep(0.250)
        return fastest[0]

    @staticmethod
    async def get_uptimerobot_status(mirror: str, session: aiohttp.ClientSession) -> Optional[str]:
        keys = {
            "https://api.asmr-200.com": "m803458103-44bace29afaebe480d5aa7bf"
        }
        key = keys.get(mirror)
        if not key:
            return None
            
        try:
            url = "https://api.uptimerobot.com/v2/getMonitors"
            payload = f"api_key={key}&format=json"
            headers = {
                "Cache-Control": "no-cache",
                "Content-Type": "application/x-www-form-urlencoded"
            }
            async with session.post(url, data=payload, headers=headers, timeout=5) as resp:
                if resp.status == 200:
                    data = await resp.json()
                    if data.get("stat") == "ok" and data.get("monitors"):
                        status_code = data["monitors"][0].get("status")
                        if status_code == 2:
                            return "UP"
                        elif status_code in (8, 9):
                            return "DOWN"
                        else:
                            return f"Status {status_code}"
        except Exception:
            pass
        return None

    @staticmethod
    async def get_all_latencies(proxy: Optional[str], dns: Optional[str] = None) -> List[Tuple[str, float, Optional[str], Optional[str]]]:
        """Test all mirrors and return their latencies and error messages."""
        async def ping(mirror: str, session: aiohttp.ClientSession) -> Tuple[str, float, Optional[str], Optional[str]]:
            global_status = await NetworkDiagnostics.get_uptimerobot_status(mirror, session)
            
            start = time.time()
            try:
                url = f"{mirror}/api/tracks/01568205"
                p = proxy if proxy and not proxy.startswith("socks") else None
                async with session.head(url, proxy=p, timeout=5) as resp:
                    resp.raise_for_status()
                    return mirror, time.time() - start, None, global_status
            except aiohttp.ClientResponseError as e:
                return mirror, float('inf'), f"HTTP {e.status}", global_status
            except asyncio.TimeoutError:
                return mirror, float('inf'), "Timeout", global_status
            except aiohttp.ClientConnectorError:
                return mirror, float('inf'), "Connection Refused", global_status
            except Exception as e:
                return mirror, float('inf'), type(e).__name__, global_status

        connector = _create_connector(proxy, dns)
            
        headers = {
            "User-Agent": random.choice(USER_AGENTS),
            "Referer": "https://asmr.one/",
            "Origin": "https://asmr.one"
        }
        async with aiohttp.ClientSession(headers=headers, connector=connector) as session:
            tasks = [ping(m, session) for m in HOSTNAME_MIRRORS]
            results = await asyncio.gather(*tasks)
            return sorted(results, key=lambda x: x[1])
