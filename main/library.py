"""
ASMR.ONE Downloader — Library Manager Module
Handles Category 3 features: Metadata Sync, File Health Auditor, Smart Playlists (.m3u), and Local Storage Auto-Import.
"""

import re
import logging
from pathlib import Path
from typing import List, Dict, Any, Optional, Callable, Tuple

logger = logging.getLogger(__name__)

class LibraryManager:
    """Handles batch library operations like sync, audit, playlists, and importing."""
    
    def __init__(self, vault, network_kernel):
        self.vault = vault
        self.network = network_kernel

    def sync_metadata(self, progress_callback: Optional[Callable[[int, int, str], None]] = None) -> Dict[str, int]:
        """Fetch updated metadata for all local works from ASMR.ONE."""
        works = self.vault.conn.execute("SELECT rj_id, local_path, size_bytes, cover_url FROM works").fetchall()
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
        works = self.vault.conn.execute("SELECT rj_id, local_path, title FROM works").fetchall()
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
                    # Check for audio contents safely
                    audio_files = list(path.rglob("*.mp3")) + list(path.rglob("*.flac")) + list(path.rglob("*.wav")) + list(path.rglob("*.m4a"))
                    if not audio_files:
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
        query = "SELECT w.rj_id, w.title, w.local_path FROM works w"
        conditions = []
        params = []
        
        if filters.get("favorites_only"):
            query += " JOIN favorites f ON w.rj_id = f.rj_id"
            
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
                    list(path.rglob("*.mp3")) + 
                    list(path.rglob("*.flac")) + 
                    list(path.rglob("*.wav")) + 
                    list(path.rglob("*.m4a"))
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
            
        rj_pattern = re.compile(r'(RJ\d{6,8})', re.IGNORECASE)
        
        for item in target_dir.iterdir():
            if not item.is_dir():
                continue
                
            match = rj_pattern.search(item.name)
            if not match:
                continue
                
            rj_id = match.group(1).upper()
            existing = self.vault.get_work(rj_id)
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
