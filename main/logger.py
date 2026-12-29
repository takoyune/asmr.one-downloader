import sys
import logging
from loguru import logger

class InterceptHandler(logging.Handler):
    """
    Default handler from examples in loguru documenttion.
    Intercepts standard logging messages toward your Loguru sinks.
    """
    def emit(self, record):
        msg = record.getMessage()
        if (
            record.name == "uvicorn.access"
            and record.levelno < logging.WARNING
            and "/api/system/logs" in msg
        ):
            return

        # Get corresponding Loguru level if it exists
        try:
            level = logger.level(record.levelname).name
        except ValueError:
            level = record.levelno

        # Find caller from where originated the logged message
        frame, depth = logging.currentframe(), 2
        while frame.f_code.co_filename == logging.__file__:
            frame = frame.f_back
            depth += 1

        logger.opt(depth=depth, exception=record.exc_info).log(
            level, msg
        )

def setup_logger(verbose: bool = False):
    """
    Configure Loguru as the global logger and intercept standard library logging.
    """
    # Remove default handler
    logger.remove()

    console_level = "DEBUG" if verbose else "INFO"

    # Add a custom console handler with rich-like coloring
    logger.add(
        sys.stderr,
        format="<green>{time:YYYY-MM-DD HH:mm:ss}</green> | <level>{level: <8}</level> | <cyan>{name}</cyan>:<cyan>{function}</cyan>:<cyan>{line}</cyan> - <level>{message}</level>",
        level=console_level,
        colorize=True
    )
    
    # Add a file handler for singularity.log
    logger.add(
        "singularity.log",
        format="{time:YYYY-MM-DD HH:mm:ss} | {level: <8} | {name}:{function}:{line} - {message}",
        level="DEBUG",
        rotation="5 MB",
        retention="3 days",
        enqueue=True
    )

    # Intercept standard logging messages
    logging.basicConfig(handlers=[InterceptHandler()], level=0, force=True)

    return logger
