import logging


def configure_logging() -> None:
    """Same log format for every process built from this code (the API and the worker)."""
    logging.basicConfig(level=logging.INFO, format="%(levelname)s [%(name)s] %(message)s")
