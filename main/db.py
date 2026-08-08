import sqlite3
import time
from pathlib import Path
from typing import List, Tuple, Optional
from datetime import datetime

from main.constants import DB_FILE
from main.models import WorkMetadata

class LibraryVault:
    """Manages download history and library database."""
    def __init__(self):
        self.conn = sqlite3.connect(DB_FILE, check_same_thread=False, timeout=30.0)
        self.conn.row_factory = sqlite3.Row
        self._summary_cache_time = 0.0
        self._summary_cache = (0, 0)
        self._init_schema()

    def _init_schema(self) -> None:
        """Initialize database schema."""
        with self.conn:
            self.conn.execute("PRAGMA journal_mode=WAL;")
            self.conn.execute("PRAGMA synchronous=NORMAL;")
            self.conn.execute("""
                CREATE TABLE IF NOT EXISTS works (
                    rj_id TEXT PRIMARY KEY,
                    title TEXT,
                    circle TEXT,
                    downloaded_at TIMESTAMP,
                    size_bytes INTEGER DEFAULT 0,
                    local_path TEXT
                )
            """)
            self.conn.execute("""
                CREATE TABLE IF NOT EXISTS download_queue (
                    rj_id TEXT PRIMARY KEY,
                    priority INTEGER DEFAULT 0,
                    status TEXT DEFAULT 'pending',
                    added_at TIMESTAMP
                )
            """)
            self.conn.execute("""
                CREATE TABLE IF NOT EXISTS file_states (
                    rj_id TEXT,
                    file_path TEXT,
                    total_size INTEGER,
                    downloaded_size INTEGER,
                    status TEXT,
                    PRIMARY KEY (rj_id, file_path)
                )
            """)
            self.conn.execute("""
                CREATE TABLE IF NOT EXISTS search_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    query TEXT NOT NULL,
                    searched_at TIMESTAMP NOT NULL
                )
            """)
            self.conn.execute("""
                CREATE TABLE IF NOT EXISTS favorites (
                    rj_id TEXT PRIMARY KEY,
                    added_at TIMESTAMP NOT NULL
                )
            """)
            # Migration: add missing columns
            try:
                self.conn.execute("ALTER TABLE works ADD COLUMN size_bytes INTEGER DEFAULT 0")
            except sqlite3.OperationalError:
                pass  # Column already exists
                
            try:
                self.conn.execute("ALTER TABLE works ADD COLUMN local_path TEXT")
            except sqlite3.OperationalError:
                pass  # Column already exists

            try:
                self.conn.execute("ALTER TABLE works ADD COLUMN cover_url TEXT DEFAULT ''")
            except sqlite3.OperationalError:
                pass  # Column already exists

            try:
                self.conn.execute("ALTER TABLE works ADD COLUMN rating REAL DEFAULT 0.0")
            except sqlite3.OperationalError:
                pass  # Column already exists

            try:
                self.conn.execute("ALTER TABLE works ADD COLUMN tags TEXT DEFAULT ''")
            except sqlite3.OperationalError:
                pass  # Column already exists

            try:
                self.conn.execute("ALTER TABLE works ADD COLUMN cv TEXT DEFAULT ''")
            except sqlite3.OperationalError:
                pass  # Column already exists

    def close(self) -> None:
        """Close the database connection."""
        if self.conn:
            self.conn.close()

    def register(self, meta: WorkMetadata, size: int, path: Path, rating: float = 0.0, tags: str = "", cv: str = "") -> None:
        """Register a downloaded work in the database."""
        r = getattr(meta, 'rating', rating) or 0.0
        t = ",".join(getattr(meta, 'tags', [])) if isinstance(getattr(meta, 'tags', None), list) else (tags or "")
        c = ",".join(getattr(meta, 'cv', [])) if isinstance(getattr(meta, 'cv', None), list) else (cv or "")
        with self.conn:
            self.conn.execute(
                """INSERT OR REPLACE INTO works 
                   (rj_id, title, circle, downloaded_at, size_bytes, local_path, cover_url, rating, tags, cv) 
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (meta.rj_id, meta.title, meta.circle, datetime.now(), size, str(path), getattr(meta, 'cover_url', ''), r, t, c)
            )
        self._summary_cache_time = 0  # invalidate cache so draw_header() reflects new work

    def work_add_or_update(self, rj_id: str, title: str, circle: str, local_path: str, size_bytes: int, cover_url: str = "", rating: float = 0.0, tags: str = "", cv: str = "") -> None:
        """Add or update a work in the library directly."""
        with self.conn:
            self.conn.execute(
                """INSERT INTO works (rj_id, title, circle, downloaded_at, size_bytes, local_path, cover_url, rating, tags, cv)
                   VALUES (?, ?, ?, CURRENT_TIMESTAMP, ?, ?, ?, ?, ?, ?)
                   ON CONFLICT(rj_id) DO UPDATE SET
                       title=excluded.title,
                       circle=excluded.circle,
                       size_bytes=excluded.size_bytes,
                       local_path=excluded.local_path,
                       cover_url=excluded.cover_url,
                       rating=excluded.rating,
                       tags=excluded.tags,
                       cv=excluded.cv""",
                (rj_id, title, circle, size_bytes, local_path, cover_url, rating, tags, cv)
            )
        self._summary_cache_time = 0

    def get_work(self, rj_id: str) -> Optional[sqlite3.Row]:
        """Get a work from the library by RJ code."""
        return self.conn.execute("SELECT * FROM works WHERE rj_id = ?", (rj_id,)).fetchone()

    def get_summary(self) -> Tuple[int, int]:
        """Get total works and total library size."""
        if hasattr(self, '_summary_cache_time') and time.time() - self._summary_cache_time < 30:
            return self._summary_cache
            
        row = self.conn.execute("SELECT COUNT(*), SUM(size_bytes) FROM works").fetchone()
        self._summary_cache = (row[0] or 0, row[1] or 0)
        self._summary_cache_time = time.time()
        return self._summary_cache

    def search(
        self,
        query: str = "",
        sort: str = "downloaded_at",
        order: str = "desc",
        limit: int = 50,
        offset: int = 0,
    ) -> Tuple[List[sqlite3.Row], int]:
        """Search library works. Returns (results, total_matching_count)."""
        allowed_sort = {"downloaded_at", "title", "circle", "size_bytes", "rj_id"}
        allowed_order = {"asc", "desc"}
        if sort not in allowed_sort:
            sort = "downloaded_at"
        if order not in allowed_order:
            order = "desc"

        if not query.strip():
            count = self.conn.execute("SELECT COUNT(*) FROM works").fetchone()[0]
            rows = self.conn.execute(
                f"SELECT * FROM works ORDER BY {sort} {order} LIMIT ? OFFSET ?",
                (limit, offset),
            ).fetchall()
            return rows, count

        try:
            from rapidfuzz import fuzz
            HAS_FUZZ = True
        except ImportError:
            HAS_FUZZ = False

        # Fetch all works to score them in memory (SQLite doesn't have native rapidfuzz)
        all_works = self.conn.execute("SELECT * FROM works").fetchall()
        
        q = query.strip().lower()
        scored_works = []
        
        for row in all_works:
            title = (row['title'] or "").lower()
            circle = (row['circle'] or "").lower()
            rj_id = (row['rj_id'] or "").lower()
            
            # Exact RJ match gets highest priority
            if q == rj_id:
                score = 100.0
            else:
                if HAS_FUZZ:
                    # Use rapidfuzz partial_ratio for fuzzy matching
                    score_title = fuzz.partial_ratio(q, title)
                    score_circle = fuzz.partial_ratio(q, circle)
                    score = max(score_title, score_circle)
                else:
                    # Fallback to simple substring matching if rapidfuzz is missing
                    if q in title or q in circle:
                        score = 80.0
                    else:
                        score = 0.0
                
            if score >= 60: # Threshold for fuzzy match
                scored_works.append((score, row))
                
        # First sort by the requested tiebreaker column and order (stable sort)
        def tiebreaker_key(x):
            val = x[1][sort]
            return val if val is not None else (0 if sort == "size_bytes" else "")
            
        scored_works.sort(key=tiebreaker_key, reverse=(order == "desc"))
        # Then sort by fuzzy score descending as primary key
        scored_works.sort(key=lambda x: x[0], reverse=True)
            
        count = len(scored_works)
        # Apply pagination
        paginated = [item[1] for item in scored_works[offset:offset+limit]]
        
        return paginated, count

    def queue_add(self, rj_id: str, priority: int = 0) -> None:
        """Add an RJ code to the download queue."""
        with self.conn:
            self.conn.execute(
                """INSERT OR REPLACE INTO download_queue 
                   (rj_id, priority, status, added_at) 
                   VALUES (?, ?, 'pending', ?)""",
                (rj_id, priority, datetime.now())
            )

    def queue_remove(self, rj_id: str) -> None:
        """Remove an RJ code from the download queue."""
        with self.conn:
            self.conn.execute("DELETE FROM download_queue WHERE rj_id = ?", (rj_id,))

    def repair_database(self) -> Tuple[bool, str]:
        """Run PRAGMA integrity_check and VACUUM."""
        try:
            # integrity_check must run in a read context (no write transaction)
            cursor = self.conn.execute("PRAGMA integrity_check")
            result = cursor.fetchone()
            if result and str(result[0]).lower() != "ok":
                return False, f"Integrity check failed: {result[0]}"
            # VACUUM cannot run inside a transaction — use isolation_level=None style
            self.conn.isolation_level = None
            try:
                self.conn.execute("VACUUM")
            finally:
                self.conn.isolation_level = ""
            return True, "Database repaired and optimized successfully."
        except Exception as e:
            return False, str(e)

    def queue_update_status(self, rj_id: str, status: str) -> None:
        """Update status of a queue item (pending, active, paused, completed)."""
        with self.conn:
            self.conn.execute("UPDATE download_queue SET status = ? WHERE rj_id = ?", (status, rj_id))

    def queue_update_priority(self, rj_id: str, priority: int) -> None:
        """Update priority of a queue item."""
        with self.conn:
            self.conn.execute("UPDATE download_queue SET priority = ? WHERE rj_id = ?", (priority, rj_id))

    def queue_get_all(self) -> List[sqlite3.Row]:
        """Get all queued items."""
        return self.conn.execute("SELECT * FROM download_queue ORDER BY priority DESC, added_at ASC").fetchall()

    def queue_get_pending(self) -> List[sqlite3.Row]:
        """Get pending items ordered by priority."""
        return self.conn.execute("SELECT * FROM download_queue WHERE status = 'pending' ORDER BY priority DESC, added_at ASC").fetchall()

    def queue_get_active(self) -> List[sqlite3.Row]:
        """Get items currently being downloaded (status = 'active')."""
        return self.conn.execute("SELECT * FROM download_queue WHERE status = 'active'").fetchall()

    def queue_clear(self) -> None:
        """Remove all items from the download queue."""
        with self.conn:
            self.conn.execute("DELETE FROM download_queue")

    def file_state_update(self, rj_id: str, file_path: str, total_size: int, downloaded_size: int, status: str) -> None:
        """Update the checkpoint state of a specific file."""
        with self.conn:
            self.conn.execute(
                """INSERT OR REPLACE INTO file_states 
                   (rj_id, file_path, total_size, downloaded_size, status) 
                   VALUES (?, ?, ?, ?, ?)""",
                (rj_id, file_path, total_size, downloaded_size, status)
            )

    def file_state_get(self, rj_id: str, file_path: str) -> Optional[sqlite3.Row]:
        """Get the checkpoint state of a specific file."""
        return self.conn.execute(
            "SELECT * FROM file_states WHERE rj_id = ? AND file_path = ?", 
            (rj_id, file_path)
        ).fetchone()

    def export_library(self, path: Path) -> bool:
        """Export the library to a CSV or JSON file based on the extension."""
        try:
            works = self.conn.execute("SELECT * FROM works ORDER BY downloaded_at DESC").fetchall()
            data = [dict(w) for w in works]
            
            ext = path.suffix.lower()
            if ext == '.json':
                import json
                with open(path, 'w', encoding='utf-8') as f:
                    json.dump(data, f, ensure_ascii=False, indent=2)
            elif ext == '.csv':
                import csv
                if not data:
                    with open(path, 'w', encoding='utf-8') as f:
                        pass
                    return True
                keys = data[0].keys()
                with open(path, 'w', encoding='utf-8', newline='') as f:
                    writer = csv.DictWriter(f, fieldnames=keys)
                    writer.writeheader()
                    writer.writerows(data)
            else:
                return False
            return True
        except Exception:
            import logging
            logging.exception("Failed to export library")
            return False

    def search_history_add(self, query: str) -> None:
        """Record a search query. Keeps only the last 50 unique entries."""
        with self.conn:
            self.conn.execute(
                "DELETE FROM search_history WHERE query = ?", (query,)
            )
            self.conn.execute(
                "INSERT INTO search_history (query, searched_at) VALUES (?, ?)",
                (query, datetime.now()),
            )
            self.conn.execute(
                """DELETE FROM search_history WHERE id NOT IN (
                   SELECT id FROM search_history ORDER BY searched_at DESC LIMIT 50
                )"""
            )

    def search_history_get(self, limit: int = 10) -> List[sqlite3.Row]:
        """Return the most recent search queries."""
        return self.conn.execute(
            "SELECT query, searched_at FROM search_history ORDER BY searched_at DESC LIMIT ?",
            (limit,),
        ).fetchall()



    def favorite_add(self, rj_id: str) -> None:
        with self.conn:
            self.conn.execute(
                "INSERT OR REPLACE INTO favorites (rj_id, added_at) VALUES (?, ?)",
                (rj_id, datetime.now()),
            )

    def favorite_remove(self, rj_id: str) -> None:
        with self.conn:
            self.conn.execute("DELETE FROM favorites WHERE rj_id = ?", (rj_id,))

    def favorite_list(self) -> List[sqlite3.Row]:
        return self.conn.execute(
            """SELECT w.*, f.added_at AS favorited_at
               FROM favorites f
               JOIN works w ON w.rj_id = f.rj_id
               ORDER BY f.added_at DESC"""
        ).fetchall()

    def is_favorite(self, rj_id: str) -> bool:
        return self.conn.execute(
            "SELECT 1 FROM favorites WHERE rj_id = ?", (rj_id,)
        ).fetchone() is not None

