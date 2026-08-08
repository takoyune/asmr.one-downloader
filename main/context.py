from dataclasses import dataclass
from typing import Any, Optional
from main.config import ConfigManager
from main.db import LibraryVault
from main.player import CLIPlayer

@dataclass
class AppContext:
    """Centralized application state for dependency injection."""
    config: ConfigManager
    db: LibraryVault
    console: Any  # rich.console.Console
    player: CLIPlayer
    dry_run: bool = False
    auto_all: bool = False
    kernel: Optional[Any] = None
    orc: Optional[Any] = None
