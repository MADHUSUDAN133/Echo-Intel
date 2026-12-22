"""Backend database initialization helper."""

from app.database.session import Base, engine
from app.models import entities  # noqa: F401


def init_db() -> None:
    """Create tables if they do not yet exist (idempotent local/startup helper)."""
    Base.metadata.create_all(bind=engine)
