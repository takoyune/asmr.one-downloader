import os
import json
import shutil
import zipfile
import tempfile
import urllib.request
import logging
from datetime import datetime
from pathlib import Path
from typing import Tuple, Optional, Dict, Any, List
from packaging import version

from main.constants import APP_VERSION, GITHUB_REPO, console

PROTECTED_USER_FILES = {
    "config.json",
    "history.db",
    "history.db-wal",
    "history.db-shm",
    "singularity.log",
}
PROTECTED_USER_DIRS = {".git", ".update_backup", "venv", ".venv", "Downloads"}

class GitHubUpdater:
    """Handles GitHub release checks and automatic updates."""

    def __init__(self, repo: str = GITHUB_REPO):
        self.repo = repo
        self.api_url = f"https://api.github.com/repos/{repo}/releases/latest"

    def _fetch_json(self, url: str) -> Optional[Any]:
        """Fetch JSON payload from GitHub Releases API."""
        try:
            req = urllib.request.Request(
                url,
                headers={"User-Agent": "Mozilla/5.0", "Accept": "application/vnd.github.v3+json"}
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                if resp.status == 200:
                    return json.loads(resp.read().decode('utf-8'))
        except Exception as e:
            logging.error(f"Failed to check GitHub releases: {e}")
        return None

    def fetch_latest_release(self) -> Optional[Dict[str, Any]]:
        """Fetch latest release metadata from GitHub API."""
        data = self._fetch_json(self.api_url)
        return data if isinstance(data, dict) else None

    def fetch_recent_releases(self, limit: int = 20) -> Optional[List[Dict[str, Any]]]:
        """Fetch up to `limit` recent non-draft GitHub releases."""
        bounded = max(1, min(int(limit), 30))
        url = f"https://api.github.com/repos/{self.repo}/releases?per_page={bounded}"
        data = self._fetch_json(url)
        if not isinstance(data, list):
            return None
        return [item for item in data if isinstance(item, dict) and not item.get("draft")]

    @staticmethod
    def is_newer_version(candidate_tag: str, current_ver: str) -> bool:
        """Return True when candidate_tag represents a newer version than current_ver."""
        clean_current = current_ver.lstrip('v')
        clean_candidate = candidate_tag.lstrip('v')
        if not clean_candidate:
            return False
        try:
            return version.parse(clean_candidate) > version.parse(clean_current)
        except Exception:
            return clean_candidate != clean_current

    @staticmethod
    def is_web_install(target_dir: Optional[Path] = None) -> bool:
        """Return True when the installation includes the Web Workstation files."""
        root = target_dir.resolve() if target_dir is not None else Path.cwd()
        return (root / "server").is_dir() and (root / "web").is_dir()

    @staticmethod
    def select_release_zip_url(
        data: Dict[str, Any],
        repo: str,
        tag: str,
        prefer_web: Optional[bool] = None,
    ) -> str:
        """Select the matching release .zip asset (web bundle vs CLI-only) with fallback."""
        use_web = GitHubUpdater.is_web_install() if prefer_web is None else prefer_web
        assets = data.get("assets")
        if isinstance(assets, list):
            zip_assets = [
                (str(asset.get("name", "")).lower(), str(asset.get("browser_download_url")))
                for asset in assets
                if isinstance(asset, dict)
                and str(asset.get("name", "")).lower().endswith(".zip")
                and asset.get("browser_download_url")
            ]

            def is_cli_asset(name: str) -> bool:
                return name.startswith("cli-only-") or name.endswith("-cli.zip")

            candidates = [
                (name, url)
                for name, url in zip_assets
                if not (use_web and is_cli_asset(name))
            ]
            if use_web:
                for name, url in candidates:
                    if name.endswith("-web.zip"):
                        return url
                for name, url in candidates:
                    if "asmr" in name:
                        return url
            else:
                for name, url in candidates:
                    if is_cli_asset(name):
                        return url
                for name, url in candidates:
                    if "asmr" in name:
                        return url
            if candidates:
                return candidates[0][1]

        zipball = data.get("zipball_url")
        if zipball:
            return str(zipball)
        return f"https://github.com/{repo}/archive/refs/tags/{tag}.zip"

    @staticmethod
    def backup_user_data(target_dir: Path) -> Optional[Path]:
        """Create a timestamped snapshot of config.json and history.db before updating."""
        target_root = target_dir.resolve()
        timestamp = datetime.now().strftime("%Y%m%d-%H%M%S")
        backup_dir = target_root / ".update_backup" / timestamp
        copied_any = False

        for fname in ("config.json", "history.db"):
            src = target_root / fname
            if src.is_file():
                backup_dir.mkdir(parents=True, exist_ok=True)
                shutil.copy2(src, backup_dir / fname)
                copied_any = True

        return backup_dir if copied_any else None

    def check_for_updates(self, current_ver: str = APP_VERSION) -> Tuple[bool, str, str, str]:
        """
        Check if a newer version is available on GitHub.
        Returns: (has_update, latest_version_tag, release_notes, zip_url)
        """
        data = self.fetch_latest_release()
        if not data:
            return False, current_ver, "", ""

        latest_tag = str(data.get("tag_name", "")).strip()
        if not latest_tag:
            return False, current_ver, "", ""

        release_notes = str(data.get("body") or "No release notes provided.")
        zip_url = self.select_release_zip_url(data, self.repo, latest_tag)
        has_update = self.is_newer_version(latest_tag, current_ver)

        return has_update, latest_tag, release_notes, zip_url

    def check_for_updates_detailed(
        self,
        current_ver: str = APP_VERSION,
        limit: int = 20,
    ) -> Dict[str, Any]:
        """Return rich update status plus recent release notes for the Web UI."""
        recent_raw = self.fetch_recent_releases(limit=limit)
        if recent_raw is None:
            latest_fallback = self.fetch_latest_release()
            recent_raw = [latest_fallback] if latest_fallback else None

        if not recent_raw:
            return {
                "current_version": current_ver,
                "has_update": False,
                "latest_version": current_ver,
                "release_name": "",
                "published_at": "",
                "release_url": f"https://github.com/{self.repo}/releases",
                "release_notes": "",
                "zip_url": "",
                "reachable": False,
                "error": "Could not reach GitHub Releases API. Check your internet connection or try again.",
                "releases": [],
            }

        formatted_releases: List[Dict[str, Any]] = []
        latest_stable: Optional[Dict[str, Any]] = None
        clean_current = current_ver.lstrip('v')

        for raw in recent_raw:
            tag = str(raw.get("tag_name", "")).strip()
            if not tag:
                continue
            entry = {
                "tag": tag,
                "name": str(raw.get("name") or tag).strip(),
                "published_at": str(raw.get("published_at") or ""),
                "url": str(raw.get("html_url") or f"https://github.com/{self.repo}/releases/tag/{tag}"),
                "notes": str(raw.get("body") or "No release notes provided."),
                "zip_url": self.select_release_zip_url(raw, self.repo, tag),
                "prerelease": bool(raw.get("prerelease", False)),
                "is_current": tag.lstrip('v') == clean_current,
                "is_newer": self.is_newer_version(tag, current_ver),
            }
            formatted_releases.append(entry)
            if latest_stable is None and not entry["prerelease"]:
                latest_stable = entry

        target = latest_stable or (formatted_releases[0] if formatted_releases else None)
        if target is None:
            return {
                "current_version": current_ver,
                "has_update": False,
                "latest_version": current_ver,
                "release_name": "",
                "published_at": "",
                "release_url": f"https://github.com/{self.repo}/releases",
                "release_notes": "",
                "zip_url": "",
                "reachable": True,
                "error": None,
                "releases": [],
            }

        return {
            "current_version": current_ver,
            "has_update": bool(target["is_newer"]),
            "latest_version": target["tag"],
            "release_name": target["name"],
            "published_at": target["published_at"],
            "release_url": target["url"],
            "release_notes": target["notes"],
            "zip_url": target["zip_url"],
            "reachable": True,
            "error": None,
            "releases": formatted_releases,
        }

    def perform_self_update(self, zip_url: str, target_dir: Path = Path(".")) -> bool:
        """Download and extract update archive safely, preserving user data."""
        tmp_zip_path: Optional[Path] = None
        try:
            console.print("[cyan]Downloading update package from GitHub...[/cyan]")
            req = urllib.request.Request(
                zip_url,
                headers={"User-Agent": f"asmr-one-downloader/{APP_VERSION}"},
            )

            with tempfile.NamedTemporaryFile(delete=False, suffix=".zip") as tmp_file:
                with urllib.request.urlopen(req, timeout=60) as resp:
                    shutil.copyfileobj(resp, tmp_file)
                tmp_zip_path = Path(tmp_file.name)

            target_root = target_dir.resolve()
            backup_dir = self.backup_user_data(target_root)
            if backup_dir is not None:
                console.print(f"[dim]Saved user data backup to {backup_dir}[/dim]")

            console.print("[cyan]Extracting update files...[/cyan]")
            with zipfile.ZipFile(tmp_zip_path, 'r') as zip_ref:
                if zip_ref.testzip() is not None:
                    raise Exception("Corrupt update archive downloaded.")

                names = zip_ref.namelist()
                top_folder = names[0].split('/')[0] if names else ""
                has_root_dir = bool(top_folder) and all(n.startswith(top_folder + '/') or n == top_folder for n in names)

                for member in zip_ref.infolist():
                    filename = member.filename
                    if has_root_dir:
                        if not filename.startswith(top_folder + '/'):
                            continue
                        relative_path = filename[len(top_folder) + 1:]
                    else:
                        relative_path = filename

                    normalized_rel = relative_path.replace("\\", "/").lstrip("/")
                    if not normalized_rel:
                        continue
                    top_segment = normalized_rel.split("/", 1)[0]
                    if normalized_rel in PROTECTED_USER_FILES or top_segment in PROTECTED_USER_DIRS:
                        continue

                    dest_path = (target_root / normalized_rel).resolve()
                    if not (dest_path == target_root or target_root in dest_path.parents):
                        logging.error(f"Rejected unsafe path in update archive: {member.filename}")
                        continue

                    if member.is_dir():
                        dest_path.mkdir(parents=True, exist_ok=True)
                    else:
                        dest_path.parent.mkdir(parents=True, exist_ok=True)
                        with zip_ref.open(member) as source, open(dest_path, "wb") as target:
                            shutil.copyfileobj(source, target)

            try:
                os.remove(tmp_zip_path)
            except OSError:
                pass

            console.print("[bold green]Self-update successfully applied! Please restart the application.[/bold green]")
            return True

        except Exception as e:
            console.print(f"[bold red]Update failed: {e}[/bold red]")
            try:
                if tmp_zip_path is not None and tmp_zip_path.exists():
                    tmp_zip_path.unlink()
            except Exception:
                pass
            logging.error(f"Self-update error: {e}", exc_info=True)
            return False
