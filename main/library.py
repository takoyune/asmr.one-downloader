"""
ASMR.ONE Downloader — Library Manager Module
Handles Category 3 features: Metadata Sync, File Health Auditor, Smart Playlists (.m3u), and Local Storage Auto-Import.
"""

import re
import logging
from pathlib import Path
from typing import List, Dict, Any, Optional, Callable, Tuple

from main.db import LibraryVault

logger = logging.getLogger(__name__)
_LIBRARY_AUDIO_EXTS = {".mp3", ".flac", ".wav", ".m4a", ".ogg", ".opus", ".aac"}

class LibraryManager:
    """Handles batch library operations like sync, audit, playlists, and importing."""
    
    def __init__(self, vault, network_kernel):
        self.vault = vault
        self.network = network_kernel

    def _list_works(self) -> List[Any]:
        if isinstance(self.vault, LibraryVault):
            return self.vault.list_works_for_library()
        with self.vault._get_lock():
            return self.vault.conn.execute("SELECT rj_id, local_path, size_bytes, cover_url, title FROM works").fetchall()

    def sync_metadata(self, progress_callback: Optional[Callable[[int, int, str], None]] = None) -> Dict[str, int]:
        """Fetch updated metadata for all local works from ASMR.ONE."""
        works = self._list_works()
        stats = {"updated": 0, "failed": 0}
        total = len(works)
        
        for i, row in enumerate(works):
            rj_id = row['rj_id']
            if progress_callback:
                progress_callback(i + 1, total, rj_id)
            try:
                meta = self.network.fetch_work_info(rj_id)
                if meta:
                    cover = getattr(meta, 'cover_url', '') or row['cover_url'] or ''
                    tags_str = ",".join(meta.tags) if isinstance(meta.tags, list) else str(meta.tags or '')
                    cv_str = ",".join(meta.cv) if isinstance(meta.cv, list) else str(meta.cv or '')
                    
                    self.vault.work_add_or_update(
                        rj_id=meta.rj_id,
                        title=meta.title,
                        circle=meta.circle,
                        local_path=row['local_path'] or '',
                        size_bytes=row['size_bytes'] or 0,
                        cover_url=cover,
                        rating=getattr(meta, 'rating', 0.0) or 0.0,
                        tags=tags_str,
                        cv=cv_str
                    )
                    stats["updated"] += 1
                else:
                    stats["failed"] += 1
            except Exception as e:
                logger.error(f"Metadata sync failed for {rj_id}: {e}")
                stats["failed"] += 1
        return stats

    def audit_health(self) -> Dict[str, List]:
        """Scan database works against physical disk to detect missing, empty, or duplicate folders."""
        works = self._list_works()
        report = {
            "missing": [],     # List of dicts: {'rj_id', 'title', 'local_path'}
            "corrupted": [],   # Empty or 0-byte audio folders
            "duplicates": []   # Duplicate local_paths across multiple RJ codes
        }
        seen_paths: Dict[str, str] = {}
        
        for row in works:
            path_str = row['local_path']
            rj_id = row['rj_id']
            title = row['title']
            
            if not path_str:
                report["missing"].append({"rj_id": rj_id, "title": title, "local_path": "No path registered"})
                continue
                
            try:
                path = Path(path_str)
                if not path.exists():
                    report["missing"].append({"rj_id": rj_id, "title": title, "local_path": path_str})
                else:
                    # Check for audio contents safely across all supported audio extensions
                    audio_files = [
                        f for f in path.rglob("*")
                        if f.is_file() and f.suffix.lower() in _LIBRARY_AUDIO_EXTS
                    ]
                    if not audio_files or any(f.stat().st_size == 0 for f in audio_files):
                        report["corrupted"].append({"rj_id": rj_id, "title": title, "local_path": path_str})
                    
                    # Check for path duplication
                    norm_path = str(path.resolve()).lower()
                    if norm_path in seen_paths:
                        report["duplicates"].append((seen_paths[norm_path], rj_id, path_str))
                    else:
                        seen_paths[norm_path] = rj_id
            except Exception as e:
                logger.warning(f"Error auditing path {path_str} for {rj_id}: {e}")
                
        return report

    def generate_smart_playlist(self, filters: Dict[str, Any], out_path: Path) -> int:
        """
        Generate a standard .m3u playlist based on SQL metadata filters.
        Supported filters: 'favorites_only' (bool), 'rating_min' (float), 'keyword' (str)
        """
        if isinstance(self.vault, LibraryVault):
            works = self.vault.query_works_for_playlist(filters)
        else:
            query = "SELECT w.rj_id, w.title, w.local_path FROM works w"
            conditions = []
            params = []

            if filters.get("favorites_only"):
                query += (
                    " JOIN favorites f ON (w.rj_id = f.rj_id OR "
                    "(SUBSTR(f.rj_id, 1, 2) IN ('RJ', 'VJ', 'BJ') AND w.rj_id = SUBSTR(f.rj_id, 3)))"
                )

            if filters.get("rating_min"):
                conditions.append("w.rating >= ?")
                params.append(float(filters["rating_min"]))

            if filters.get("keyword"):
                kw = f"%{str(filters['keyword']).strip()}%"
                conditions.append("(w.title LIKE ? OR w.circle LIKE ? OR w.cv LIKE ? OR w.tags LIKE ? OR w.rj_id LIKE ?)")
                params.extend([kw, kw, kw, kw, kw])

            if conditions:
                query += " WHERE " + " AND ".join(conditions)

            query += " ORDER BY w.downloaded_at DESC"
            with self.vault._get_lock():
                works = self.vault.conn.execute(query, params).fetchall()
        
        if not works:
            return 0
            
        out_path.parent.mkdir(parents=True, exist_ok=True)
        total_tracks = 0
        
        with open(out_path, 'w', encoding='utf-8') as f:
            f.write("#EXTM3U\n")
            for w in works:
                path_str = w['local_path']
                if not path_str or not Path(path_str).exists():
                    continue
                    
                path = Path(path_str)
                audio_files = sorted(
                    f_item for f_item in path.rglob("*")
                    if f_item.is_file() and f_item.suffix.lower() in _LIBRARY_AUDIO_EXTS
                )
                
                for audio in audio_files:
                    f.write(f"#EXTINF:-1,{w['title']} - {audio.stem}\n")
                    f.write(f"{audio.resolve()}\n")
                    total_tracks += 1
                    
        return total_tracks

    def auto_import(self, target_dir: Path, progress_callback: Optional[Callable[[str], None]] = None) -> Dict[str, int]:
        """Scan a directory for RJ subfolders, fetch ASMR.ONE metadata, and register into database."""
        stats = {"imported": 0, "skipped": 0, "failed": 0}
        
        if not target_dir.exists() or not target_dir.is_dir():
            return stats
            
        rj_pattern = re.compile(r'((?:RJ|VJ|BJ)\d{6,})', re.IGNORECASE)
        
        for item in target_dir.iterdir():
            if not item.is_dir():
                continue
                
            match = rj_pattern.search(item.name)
            if not match:
                continue
                
            rj_id = match.group(1).upper()
            existing = self.vault.get_work(rj_id)
            if existing is None and rj_id.startswith(("RJ", "VJ", "BJ")):
                existing = self.vault.get_work(rj_id[2:])
            if existing:
                stats["skipped"] += 1
                continue
                
            if progress_callback:
                progress_callback(rj_id)
                
            try:
                meta = self.network.fetch_work_info(rj_id) if self.network else None
                folder_size = sum(f.stat().st_size for f in item.rglob('*') if f.is_file())
                
                if meta:
                    cover = getattr(meta, 'cover_url', '') or ''
                    tags_str = ",".join(meta.tags) if isinstance(meta.tags, list) else str(meta.tags or '')
                    cv_str = ",".join(meta.cv) if isinstance(meta.cv, list) else str(meta.cv or '')
                    
                    self.vault.work_add_or_update(
                        rj_id=meta.rj_id,
                        title=meta.title,
                        circle=meta.circle,
                        local_path=str(item.resolve()),
                        size_bytes=folder_size,
                        cover_url=cover,
                        rating=getattr(meta, 'rating', 0.0) or 0.0,
                        tags=tags_str,
                        cv=cv_str
                    )
                    stats["imported"] += 1
                else:
                    # Register basic fallback if API fetch fails
                    self.vault.work_add_or_update(
                        rj_id=rj_id,
                        title=item.name,
                        circle="Unknown Circle",
                        local_path=str(item.resolve()),
                        size_bytes=folder_size
                    )
                    stats["imported"] += 1
            except Exception as e:
                logger.error(f"Auto-import failed for {rj_id}: {e}")
                stats["failed"] += 1
                
        return stats

    def check_quality_upgrades(
        self,
        progress_callback: Optional[Callable[[int, int, str], None]] = None
    ) -> List[Dict[str, Any]]:
        """
        Scan library works to identify works where only lossy audio (e.g. MP3, AAC, M4A)
        is present locally, but lossless formats (FLAC, WAV) are available on ASMR.ONE.
        """
        works = self._list_works()
        upgrades = []
        total = len(works)
        lossless_exts = {".flac", ".wav"}
        lossy_exts = {".mp3", ".m4a", ".ogg", ".opus", ".aac"}
        
        for i, row in enumerate(works):
            rj_id = row['rj_id']
            if progress_callback:
                progress_callback(i + 1, total, rj_id)
                
            local_path = Path(row['local_path']) if row['local_path'] else None
            if not local_path or not local_path.is_dir():
                continue
                
            # Scan local audio formats
            local_exts = {
                f.suffix.lower() 
                for f in local_path.rglob('*') 
                if f.is_file() and f.suffix.lower() in (lossless_exts | lossy_exts)
            }
            
            # If already has lossless or no audio, skip
            if (local_exts & lossless_exts) or not local_exts:
                continue
                
            # Query server for tracks
            try:
                tracks_raw = None
                if hasattr(self.network, 'fetch_tracks_raw'):
                    tracks_raw = self.network.fetch_tracks_raw(rj_id)
                elif hasattr(self.network, 'fetch'):
                    import asyncio
                    lookup_id = re.sub(r'^(?:RJ|VJ|BJ)0*', '', rj_id, flags=re.IGNORECASE)
                    async def _fetch_tracks():
                        return await self.network.fetch(f"/api/tracks/{lookup_id}?v=2")
                    try:
                        asyncio.get_running_loop()
                        import concurrent.futures
                        with concurrent.futures.ThreadPoolExecutor() as pool:
                            tracks_raw = pool.submit(asyncio.run, _fetch_tracks()).result()
                    except RuntimeError:
                        tracks_raw = asyncio.run(_fetch_tracks())
                    except Exception as exc:
                        logger.warning(f"Failed to fetch tracks for {rj_id}: {exc}")

                if not tracks_raw:
                    continue

                def collect_exts(nodes):
                    exts = set()
                    for n in nodes:
                        if n.get('type') == 'folder':
                            exts.update(collect_exts(n.get('children', [])))
                        else:
                            p = Path(n.get('title', ''))
                            if p.suffix.lower() in lossless_exts:
                                exts.add(p.suffix.lower().lstrip('.'))
                    return exts

                available_lossless = sorted(list(collect_exts(tracks_raw)))
                if available_lossless:
                    upgrades.append({
                        "rj_id": rj_id,
                        "title": row['title'],
                        "local_path": str(local_path),
                        "current_formats": sorted([e.lstrip('.') for e in local_exts]),
                        "available_lossless": available_lossless
                    })
            except Exception as e:
                logger.warning(f"Failed to check upgrade for {rj_id}: {e}")
                
        return upgrades
