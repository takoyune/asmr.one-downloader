import sqlite3
import threading
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from datetime import datetime, timezone

from main.constants import DB_FILE
from main.models import WorkMetadata

class LibraryVault:
    """Manages download history and library database."""
    def __init__(self, db_path: Path | str = DB_FILE):
        self._lock = threading.RLock()
        self.conn = sqlite3.connect(db_path, check_same_thread=False, timeout=30.0)
        self.conn.row_factory = sqlite3.Row
        self._summary_cache_time = 0.0
        self._summary_cache = (0, 0)
        self._init_schema()

    def _get_lock(self) -> threading.RLock:
        """Return the re-entrant lock, lazily initializing if created via __new__."""
        lock = getattr(self, "_lock", None)
        if lock is None:
            lock = threading.RLock()
            self._lock = lock
        return lock

    def _init_schema(self) -> None:
        """Initialize database schema."""
        with self._get_lock():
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
                self.conn.execute("""
                    CREATE TABLE IF NOT EXISTS play_history (
                        rj_id TEXT PRIMARY KEY,
                        title TEXT DEFAULT '',
                        cover_url TEXT DEFAULT '',
                        track_path TEXT DEFAULT '',
                        track_title TEXT DEFAULT '',
                        position_sec REAL DEFAULT 0.0,
                        updated_at TIMESTAMP NOT NULL
                    )
                """)
                # Migration: add missing columns via PRAGMA table_info
                existing_cols = {
                    row["name"]
                    for row in self.conn.execute("PRAGMA table_info(works)").fetchall()
                }
                migrations = [
                    ("size_bytes", "ALTER TABLE works ADD COLUMN size_bytes INTEGER DEFAULT 0"),
                    ("local_path", "ALTER TABLE works ADD COLUMN local_path TEXT"),
                    ("cover_url", "ALTER TABLE works ADD COLUMN cover_url TEXT DEFAULT ''"),
                    ("rating", "ALTER TABLE works ADD COLUMN rating REAL DEFAULT 0.0"),
                    ("tags", "ALTER TABLE works ADD COLUMN tags TEXT DEFAULT ''"),
                    ("cv", "ALTER TABLE works ADD COLUMN cv TEXT DEFAULT ''"),
                ]
                for col_name, alter_sql in migrations:
                    if col_name not in existing_cols:
                        self.conn.execute(alter_sql)

    def close(self) -> None:
        """Close the database connection."""
        with self._get_lock():
            if self.conn:
                self.conn.close()

    def register(self, meta: WorkMetadata, size: int, path: Path, rating: float = 0.0, tags: str = "", cv: str = "") -> None:
        """Register a downloaded work in the database."""
        r = getattr(meta, 'rating', rating) or 0.0
        t = ",".join(getattr(meta, 'tags', [])) if isinstance(getattr(meta, 'tags', None), list) else (tags or "")
        c = ",".join(getattr(meta, 'cv', [])) if isinstance(getattr(meta, 'cv', None), list) else (cv or "")
        now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
        with self._get_lock():
            with self.conn:
                self.conn.execute(
                    """INSERT OR REPLACE INTO works 
                       (rj_id, title, circle, downloaded_at, size_bytes, local_path, cover_url, rating, tags, cv) 
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (meta.rj_id, meta.title, meta.circle, now_iso, size, str(path), getattr(meta, 'cover_url', ''), r, t, c)
                )
            self._summary_cache_time = 0  # invalidate cache so draw_header() reflects new work

    def work_add_or_update(self, rj_id: str, title: str, circle: str, local_path: str, size_bytes: int, cover_url: str = "", rating: float = 0.0, tags: str = "", cv: str = "") -> None:
        """Add or update a work in the library directly."""
        with self._get_lock():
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
        with self._get_lock():
            return self.conn.execute("SELECT * FROM works WHERE rj_id = ?", (rj_id,)).fetchone()

    def get_work_by_variant(self, rj_id: str) -> Optional[sqlite3.Row]:
        """Look up a work matching any normalized ID variant (with or without RJ/VJ/BJ prefix)."""
        variants = self._id_variants(rj_id)
        if not variants:
            return None
        placeholders = ",".join("?" for _ in variants)
        with self._get_lock():
            return self.conn.execute(
                f"SELECT * FROM works WHERE UPPER(rj_id) IN ({placeholders}) LIMIT 1",
                [v.upper() for v in variants],
            ).fetchone()

    def get_summary(self) -> Tuple[int, int]:
        """Get total works and total library size."""
        with self._get_lock():
            if hasattr(self, '_summary_cache_time') and time.time() - self._summary_cache_time < 30:
                return self._summary_cache
                
            row = self.conn.execute("SELECT COUNT(*), SUM(size_bytes) FROM works").fetchone()
            self._summary_cache = (row[0] or 0, row[1] or 0)
            self._summary_cache_time = time.time()
            return self._summary_cache

    @staticmethod
    def _variant_match_sql(alias: str) -> str:
        return (
            f"(UPPER(w.rj_id) = UPPER({alias}.rj_id)"
            f" OR (SUBSTR(UPPER({alias}.rj_id), 1, 2) IN ('RJ', 'VJ', 'BJ') AND UPPER(w.rj_id) = SUBSTR(UPPER({alias}.rj_id), 3))"
            f" OR (SUBSTR(UPPER(w.rj_id), 1, 2) IN ('RJ', 'VJ', 'BJ') AND SUBSTR(UPPER(w.rj_id), 3) = UPPER({alias}.rj_id)))"
        )

    def search(
        self,
        query: str = "",
        sort: str = "downloaded_at",
        order: str = "desc",
        limit: int = 50,
        offset: int = 0,
        favorites_only: bool = False,
        status: Optional[str] = None,
    ) -> Tuple[List[sqlite3.Row], int]:
        """Search library works with optional SQLite-level favorite/listen status filtering."""
        allowed_sort = {"downloaded_at", "title", "circle", "size_bytes", "rj_id"}
        allowed_order = {"asc", "desc"}
        if sort not in allowed_sort:
            sort = "downloaded_at"
        if order not in allowed_order:
            order = "desc"

        conditions: List[str] = []
        if favorites_only:
            conditions.append(
                f"EXISTS (SELECT 1 FROM favorites f WHERE {self._variant_match_sql('f')})"
            )
        if status == "heard":
            conditions.append(
                f"EXISTS (SELECT 1 FROM play_history p WHERE {self._variant_match_sql('p')})"
            )
        elif status == "in_progress":
            conditions.append(
                f"COALESCE((SELECT p.position_sec FROM play_history p WHERE {self._variant_match_sql('p')} ORDER BY p.updated_at DESC, p.rowid DESC LIMIT 1), 0) > 5"
            )
        elif status == "unheard":
            conditions.append(
                f"NOT EXISTS (SELECT 1 FROM play_history p WHERE {self._variant_match_sql('p')})"
            )
        where_sql = f" WHERE {' AND '.join(conditions)}" if conditions else ""

        if not query.strip():
            with self._get_lock():
                count = self.conn.execute(f"SELECT COUNT(*) FROM works w{where_sql}").fetchone()[0]
                rows = self.conn.execute(
                    f"SELECT w.* FROM works w{where_sql} ORDER BY w.{sort} {order} LIMIT ? OFFSET ?",
                    (limit, offset),
                ).fetchall()
                return rows, count

        try:
            from rapidfuzz import fuzz
            HAS_FUZZ = True
        except ImportError:
            HAS_FUZZ = False

        # Fetch filtered candidate works to score in memory (SQLite lacks native rapidfuzz)
        with self._get_lock():
            all_works = self.conn.execute(f"SELECT w.* FROM works w{where_sql}").fetchall()
        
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
        """Add an RJ code to the download queue without resetting active jobs."""
        now_iso = datetime.now().isoformat(sep=" ", timespec="seconds")
        with self._get_lock():
            with self.conn:
                self.conn.execute(
                    """INSERT INTO download_queue 
                       (rj_id, priority, status, added_at) 
                       VALUES (?, ?, 'pending', ?)
                       ON CONFLICT(rj_id) DO UPDATE SET
                           priority = excluded.priority,
                           status = CASE WHEN download_queue.status = 'active' THEN 'active' ELSE 'pending' END,
                           added_at = excluded.added_at""",
                    (rj_id, priority, now_iso)
                )

    def queue_remove(self, rj_id: str) -> None:
        """Remove an RJ code from the download queue."""
        with self._get_lock():
            with self.conn:
                self.conn.execute("DELETE FROM download_queue WHERE rj_id = ?", (rj_id,))

    def repair_database(self) -> Tuple[bool, str]:
        """Run PRAGMA integrity_check and VACUUM."""
        with self._get_lock():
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
        with self._get_lock():
            with self.conn:
                self.conn.execute("UPDATE download_queue SET status = ? WHERE rj_id = ?", (status, rj_id))

    def queue_update_priority(self, rj_id: str, priority: int) -> None:
        """Update priority of a queue item."""
        with self._get_lock():
            with self.conn:
                self.conn.execute("UPDATE download_queue SET priority = ? WHERE rj_id = ?", (priority, rj_id))

    def queue_get_all(self) -> List[sqlite3.Row]:
        """Get all queued items."""
        with self._get_lock():
            return self.conn.execute("SELECT * FROM download_queue ORDER BY priority DESC, added_at ASC").fetchall()

    def queue_get_pending(self) -> List[sqlite3.Row]:
        """Get pending items ordered by priority."""
        with self._get_lock():
            return self.conn.execute("SELECT * FROM download_queue WHERE status = 'pending' ORDER BY priority DESC, added_at ASC").fetchall()

    def queue_get_active(self) -> List[sqlite3.Row]:
        """Get items currently being downloaded (status = 'active')."""
        with self._get_lock():
            return self.conn.execute("SELECT * FROM download_queue WHERE status = 'active'").fetchall()

    def queue_clear(self) -> None:
        """Remove all items from the download queue."""
        with self._get_lock():
            with self.conn:
                self.conn.execute("DELETE FROM download_queue")

    def file_state_update(self, rj_id: str, file_path: str, total_size: int, downloaded_size: int, status: str) -> None:
        """Update the checkpoint state of a specific file."""
        with self._get_lock():
            with self.conn:
                self.conn.execute(
                    """INSERT OR REPLACE INTO file_states 
                       (rj_id, file_path, total_size, downloaded_size, status) 
                       VALUES (?, ?, ?, ?, ?)""",
                    (rj_id, file_path, total_size, downloaded_size, status)
                )

    def file_state_get(self, rj_id: str, file_path: str) -> Optional[sqlite3.Row]:
        """Get the checkpoint state of a specific file."""
        with self._get_lock():
            return self.conn.execute(
                "SELECT * FROM file_states WHERE rj_id = ? AND file_path = ?", 
                (rj_id, file_path)
            ).fetchone()

    def export_library(self, path: Path) -> bool:
        """Export the library to a CSV or JSON file based on the extension."""
        try:
            with self._get_lock():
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
        now_iso = datetime.now().isoformat(sep=" ", timespec="seconds")
        with self._get_lock():
            with self.conn:
                self.conn.execute(
                    "DELETE FROM search_history WHERE query = ?", (query,)
                )
                self.conn.execute(
                    "INSERT INTO search_history (query, searched_at) VALUES (?, ?)",
                    (query, now_iso),
                )
                self.conn.execute(
                    """DELETE FROM search_history WHERE id NOT IN (
                       SELECT id FROM search_history ORDER BY searched_at DESC LIMIT 50
                    )"""
                )

    def search_history_get(self, limit: int = 10) -> List[sqlite3.Row]:
        """Return the most recent search queries."""
        with self._get_lock():
            return self.conn.execute(
                "SELECT query, searched_at FROM search_history ORDER BY searched_at DESC LIMIT ?",
                (limit,),
            ).fetchall()



    @staticmethod
    def _id_variants(rj_id: str) -> Tuple[str, ...]:
        """Return canonical ID variants (prefixed and bare numeric) for lookup/deletion."""
        raw = str(rj_id or "").strip()
        if not raw:
            return ()
        cleaned = raw.upper()
        variants = [cleaned]
        if raw != cleaned:
            variants.append(raw)
        if cleaned.startswith(("RJ", "VJ", "BJ")):
            stripped = cleaned[2:]
            if stripped:
                variants.append(stripped)
        elif cleaned.isdigit():
            for prefix in ("RJ", "VJ", "BJ"):
                variants.append(f"{prefix}{cleaned}")
        return tuple(dict.fromkeys(variants))

    def list_all_favorite_ids(self) -> set[str]:
        """Return all favorited IDs expanded with prefix/stripped variants."""
        with self._get_lock():
            raw_ids = {
                row["rj_id"]
                for row in self.conn.execute("SELECT rj_id FROM favorites").fetchall()
            }
        result: set[str] = set()
        for fid in raw_ids:
            result.update(self._id_variants(fid))
        return result

    def list_tag_strings(self) -> List[str]:
        """Return non-empty raw tag strings from all works."""
        with self._get_lock():
            rows = self.conn.execute(
                "SELECT tags FROM works WHERE tags IS NOT NULL AND tags != ''"
            ).fetchall()
        return [str(row["tags"]) for row in rows]

    def list_cv_strings(self) -> List[str]:
        """Return non-empty raw CV strings from all works."""
        with self._get_lock():
            rows = self.conn.execute(
                "SELECT cv FROM works WHERE cv IS NOT NULL AND cv != ''"
            ).fetchall()
        return [str(row["cv"]) for row in rows]

    def library_file_stats(self) -> Dict[str, Any]:
        """Return aggregate favorites count and top circles for library stats."""
        with self._get_lock():
            favorites_count = self.conn.execute("SELECT COUNT(*) FROM favorites").fetchone()[0]
            circle_rows = self.conn.execute(
                """SELECT circle, COUNT(*) AS count, COALESCE(SUM(size_bytes), 0) AS total_size
                   FROM works
                   WHERE circle IS NOT NULL AND circle != ''
                   GROUP BY circle
                   ORDER BY count DESC
                   LIMIT 10"""
            ).fetchall()
        return {
            "favorites_count": favorites_count,
            "top_circles": [
                {"name": row["circle"], "count": row["count"], "total_size": row["total_size"]}
                for row in circle_rows
            ],
        }

    def list_queue_ids(self) -> set[str]:
        """Return all queued work IDs expanded with prefix/stripped variants."""
        with self._get_lock():
            rows = self.conn.execute("SELECT rj_id FROM download_queue").fetchall()
        result: set[str] = set()
        for row in rows:
            result.update(self._id_variants(str(row["rj_id"])))
        return result

    def list_works_for_library(self) -> List[sqlite3.Row]:
        """Return basic work metadata rows for library management tools."""
        with self._get_lock():
            return self.conn.execute(
                "SELECT rj_id, local_path, title, size_bytes, cover_url FROM works"
            ).fetchall()

    def query_works_for_playlist(self, filters: Dict[str, Any]) -> List[sqlite3.Row]:
        """Query local works matching smart-playlist filter criteria."""
        query = "SELECT DISTINCT w.rj_id, w.title, w.local_path, w.downloaded_at FROM works w"
        conditions = []
        params: List[Any] = []

        if filters.get("favorites_only"):
            query += f" JOIN favorites f ON {self._variant_match_sql('f')}"

        if filters.get("rating_min"):
            conditions.append("w.rating >= ?")
            params.append(float(filters["rating_min"]))

        if filters.get("keyword"):
            kw = f"%{str(filters['keyword']).strip()}%"
            conditions.append(
                "(w.title LIKE ? OR w.circle LIKE ? OR w.cv LIKE ? OR w.tags LIKE ? OR w.rj_id LIKE ?)"
            )
            params.extend([kw, kw, kw, kw, kw])

        if conditions:
            query += " WHERE " + " AND ".join(conditions)

        query += " ORDER BY w.downloaded_at DESC"
        with self._get_lock():
            return self.conn.execute(query, params).fetchall()

    def delete_work(self, rj_id: str) -> None:
        """Delete a work and its associated favorites/file_states across ID variants."""
        variants = self._id_variants(rj_id)
        if not variants:
            return
        placeholders = ",".join("?" for _ in variants)
        with self._get_lock():
            with self.conn:
                self.conn.execute(f"DELETE FROM works WHERE rj_id IN ({placeholders})", variants)
                self.conn.execute(f"DELETE FROM favorites WHERE rj_id IN ({placeholders})", variants)
                self.conn.execute(f"DELETE FROM file_states WHERE rj_id IN ({placeholders})", variants)
            self._summary_cache_time = 0.0

    def favorite_add(self, rj_id: str) -> None:
        now_iso = datetime.now().isoformat(sep=" ", timespec="seconds")
        with self._get_lock():
            with self.conn:
                self.conn.execute(
                    "INSERT OR REPLACE INTO favorites (rj_id, added_at) VALUES (?, ?)",
                    (rj_id, now_iso),
                )

    def favorite_remove(self, rj_id: str) -> None:
        variants = self._id_variants(rj_id)
        if not variants:
            return
        placeholders = ",".join("?" for _ in variants)
        with self._get_lock():
            with self.conn:
                self.conn.execute(
                    f"DELETE FROM favorites WHERE rj_id IN ({placeholders})",
                    variants,
                )

    def favorite_list(self) -> List[sqlite3.Row]:
        with self._get_lock():
            return self.conn.execute(
                f"""SELECT
                       COALESCE(w.rj_id, f.rj_id) AS rj_id,
                       COALESCE(w.title, f.rj_id) AS title,
                       COALESCE(w.circle, '') AS circle,
                       w.downloaded_at,
                       COALESCE(w.size_bytes, 0) AS size_bytes,
                       w.local_path,
                       COALESCE(w.cover_url, '') AS cover_url,
                       COALESCE(w.rating, 0.0) AS rating,
                       COALESCE(w.tags, '') AS tags,
                       COALESCE(w.cv, '') AS cv,
                       f.added_at AS favorited_at
                   FROM favorites f
                   LEFT JOIN works w ON {self._variant_match_sql('f')}
                   ORDER BY f.added_at DESC"""
            ).fetchall()

    def is_favorite(self, rj_id: str) -> bool:
        variants = self._id_variants(rj_id)
        if not variants:
            return False
        placeholders = ",".join("?" for _ in variants)
        with self._get_lock():
            return self.conn.execute(
                f"SELECT 1 FROM favorites WHERE rj_id IN ({placeholders}) LIMIT 1",
                variants,
            ).fetchone() is not None

    def play_history_upsert(
        self,
        rj_id: str,
        title: str = "",
        cover_url: str = "",
        track_path: str = "",
        track_title: str = "",
        position_sec: float = 0.0,
    ) -> None:
        now_iso = datetime.now().isoformat(sep=" ", timespec="seconds")
        with self._get_lock():
            with self.conn:
                self.conn.execute(
                    """INSERT OR REPLACE INTO play_history
                       (rj_id, title, cover_url, track_path, track_title, position_sec, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?)""",
                    (rj_id, title, cover_url, track_path, track_title, float(position_sec), now_iso),
                )

    def play_history_get(self, limit: int = 20) -> List[sqlite3.Row]:
        with self._get_lock():
            return self.conn.execute(
                "SELECT * FROM play_history ORDER BY updated_at DESC, rowid DESC LIMIT ?",
                (limit,),
            ).fetchall()

    def play_history_get_work(self, rj_id: str) -> Optional[sqlite3.Row]:
        variants = self._id_variants(rj_id)
        if not variants:
            return None
        placeholders = ",".join("?" for _ in variants)
        with self._get_lock():
            return self.conn.execute(
                f"SELECT * FROM play_history WHERE rj_id IN ({placeholders}) ORDER BY updated_at DESC, rowid DESC LIMIT 1",
                variants,
            ).fetchone()

    def play_history_remove(self, rj_id: str) -> None:
        variants = self._id_variants(rj_id)
        if not variants:
            return
        placeholders = ",".join("?" for _ in variants)
        with self._get_lock():
            with self.conn:
                self.conn.execute(
                    f"DELETE FROM play_history WHERE rj_id IN ({placeholders})",
                    variants,
                )

    def play_history_all_ids(self) -> set[str]:
        with self._get_lock():
            raw_ids = {
                row["rj_id"]
                for row in self.conn.execute("SELECT rj_id FROM play_history").fetchall()
            }
        result: set[str] = set()
        for pid in raw_ids:
            result.update(self._id_variants(pid))
        return result

    def list_circle_counts(self) -> List[Tuple[str, int]]:
        """Return distinct local circle names paired with their local library work counts."""
        with self._get_lock():
            rows = self.conn.execute(
                """SELECT TRIM(circle) AS name, COUNT(*) AS cnt
                   FROM works
                   WHERE circle IS NOT NULL AND TRIM(circle) != ''
                   GROUP BY TRIM(circle)
                   ORDER BY cnt DESC, name ASC"""
            ).fetchall()
        return [(str(row["name"]), int(row["cnt"])) for row in rows]

