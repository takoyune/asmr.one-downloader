import os
import json
import shutil
import zipfile
import tempfile
import urllib.request
import logging
from datetime import datetime
from pathlib import Path
from typing import Tuple, Optional, Dict, Any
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

    def fetch_latest_release(self) -> Optional[Dict[str, Any]]:
        """Fetch latest release metadata from GitHub API."""
        try:
            req = urllib.request.Request(
                self.api_url,
                headers={"User-Agent": "Mozilla/5.0", "Accept": "application/vnd.github.v3+json"}
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                if resp.status == 200:
                    return json.loads(resp.read().decode('utf-8'))
        except Exception as e:
            logging.error(f"Failed to check GitHub releases: {e}")
        return None

    @staticmethod
    def select_release_zip_url(data: Dict[str, Any], repo: str, tag: str) -> str:
        """Prefer a pre-built .zip release asset (which includes web/dist) over source zipball."""
        assets = data.get("assets")
        if isinstance(assets, list):
            zip_urls = [
                str(asset.get("browser_download_url"))
                for asset in assets
                if isinstance(asset, dict)
                and str(asset.get("name", "")).lower().endswith(".zip")
                and asset.get("browser_download_url")
            ]
            for url in zip_urls:
                if "asmr" in url.lower():
                    return url
            if zip_urls:
                return zip_urls[0]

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

        clean_current = current_ver.lstrip('v')
        clean_latest = latest_tag.lstrip('v')

        try:
            has_update = version.parse(clean_latest) > version.parse(clean_current)
        except Exception:
            has_update = (clean_latest != clean_current)

        return has_update, latest_tag, release_notes, zip_url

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
