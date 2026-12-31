import sys
import shutil
import asyncio
import logging
import subprocess
from pathlib import Path
from typing import Optional, List, Dict, Any, Callable
from main.config import ConfigManager

class Aria2Engine:
    """Aria2c download accelerator engine."""
    
    def __init__(self, config: ConfigManager):
        self.config = config
        
    @staticmethod
    def is_available() -> bool:
        """Check if aria2c binary is present in system PATH."""
        return shutil.which("aria2c") is not None

    def build_command(
        self,
        url: str,
        dest_path: Path,
        headers: Optional[Dict[str, str]] = None,
        max_download_limit_mbps: Optional[float] = None,
        connections: Optional[int] = None,
        split: Optional[int] = None,
    ) -> List[str]:
        """Construct aria2c CLI invocation arguments."""
        eff_connections = max(1, int(connections if connections is not None else self.config.aria2_connections))
        eff_split = max(1, int(split if split is not None else self.config.aria2_split))
        cmd = [
            "aria2c",
            f"-x{eff_connections}",
            f"-s{eff_split}",
            f"-k{self.config.aria2_min_split_size}",
            "-j1",
            "--file-allocation=none",
            "--auto-file-renaming=false",
            "--allow-overwrite=true",
            "--conditional-get=true",
            "--console-log-level=warn",
            "--summary-interval=0",
            f"--connect-timeout={min(30, self.config.timeout)}",
            f"--timeout={self.config.timeout}",
            "--max-tries=5",
            "--retry-wait=2",
            f"--dir={str(dest_path.parent)}",
            f"--out={str(dest_path.name)}",
        ]

        limit_mbps = (
            float(max_download_limit_mbps)
            if max_download_limit_mbps is not None
            else float(getattr(self.config, "bandwidth_limit_mbps", 0.0) or 0.0)
        )
        if limit_mbps > 0:
            limit_kb = max(1, int(limit_mbps * 1024))
            cmd.append(f"--max-download-limit={limit_kb}K")
        
        # Mandatory ASMR.ONE CDN headers
        req_headers = {
            "Referer": "https://asmr.one/",
            "Origin": "https://asmr.one",
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
        }
        if headers:
            req_headers.update(headers)
            
        for k, v in req_headers.items():
            cmd.append(f"--header={k}: {v}")
            
        if self.config.proxy and not self.config.proxy.startswith("socks"):
            cmd.append(f"--all-proxy={self.config.proxy}")
            
        cmd.append(str(url))
        return cmd

    async def download(
        self,
        url: str,
        dest_path: Path,
        headers: Optional[Dict[str, str]] = None,
        progress_callback: Optional[Callable[[int], None]] = None,
        max_download_limit_mbps: Optional[float] = None,
        connections: Optional[int] = None,
        split: Optional[int] = None,
    ) -> bool:
        """Execute aria2c subprocess to download file with progress reporting."""
        if not self.is_available():
            raise RuntimeError("aria2c executable not found in PATH")
        if self.config.proxy and str(self.config.proxy).lower().startswith("socks"):
            raise RuntimeError("aria2c does not support SOCKS proxies; falling back to native downloader")
            
        dest_path.parent.mkdir(parents=True, exist_ok=True)
        cmd = self.build_command(
            url,
            dest_path,
            headers,
            max_download_limit_mbps=max_download_limit_mbps,
            connections=connections,
            split=split,
        )
        
        safe_cmd = [
            f"--all-proxy=***" if arg.startswith("--all-proxy=") else arg
            for arg in cmd
        ]
        logging.debug(f"Executing aria2c: {' '.join(safe_cmd)}")
        popen_kwargs: Dict[str, Any] = {
            "stdout": asyncio.subprocess.PIPE,
            "stderr": asyncio.subprocess.PIPE,
        }
        if sys.platform == "win32":
            popen_kwargs["creationflags"] = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        proc = await asyncio.create_subprocess_exec(*cmd, **popen_kwargs)
        
        # Monitor download progress via disk file size while ensuring cleanup on cancellation
        last_size = 0
        try:
            while proc.returncode is None:
                try:
                    await asyncio.wait_for(proc.wait(), timeout=0.3)
                except asyncio.TimeoutError:
                    pass
                if dest_path.exists():
                    try:
                        curr_size = dest_path.stat().st_size
                        if curr_size > last_size:
                            if progress_callback:
                                progress_callback(curr_size - last_size)
                            last_size = curr_size
                    except OSError:
                        pass

            stdout, stderr = await proc.communicate()
        finally:
            if proc.returncode is None:
                try:
                    proc.kill()
                    await proc.wait()
                except Exception:
                    pass
        if dest_path.exists():
            try:
                final_size = dest_path.stat().st_size
                if final_size > last_size and progress_callback:
                    progress_callback(final_size - last_size)
            except OSError:
                pass

        if proc.returncode != 0:
            err_parts = [
                stream.decode('utf-8', errors='ignore').strip()
                for stream in (stderr, stdout)
                if stream
            ]
            combined = " | ".join(part.splitlines()[-1] for part in err_parts if part.strip())
            err_msg = combined or "Unknown error"
            logging.error(f"aria2c error (code {proc.returncode}): {err_msg}")
            aria2_ctrl = Path(f"{dest_path}.aria2")
            for cleanup_target in (dest_path, aria2_ctrl):
                try:
                    if cleanup_target.exists():
                        cleanup_target.unlink()
                except OSError:
                    pass
            raise RuntimeError(f"aria2c failed with code {proc.returncode}: {err_msg}")
            
        return dest_path.exists() and dest_path.stat().st_size > 0

