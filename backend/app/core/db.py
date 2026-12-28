from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from sqlalchemy.pool import NullPool

from app.core.config import settings

IS_SQLITE = settings.database_url.startswith("sqlite")
if IS_SQLITE:
    engine = create_engine(settings.database_url, connect_args={"check_same_thread": False})
else:
    # Supabase's transaction pooler does the pooling and cannot keep prepared statements, so neither do we.
    engine = create_engine(settings.database_url, poolclass=NullPool, connect_args={"prepare_threshold": None})
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def add_missing_columns(columns: dict[str, dict[str, str]]) -> None:
    """Tiny migration for existing databases: create_all() makes new tables but never new columns.

    columns = {table: {column: SQL type}}. Columns that already exist are left alone.
    """
    insp = inspect(engine)
    with engine.begin() as conn:
        for table, cols in columns.items():
            if not insp.has_table(table):
                continue
            have = {c["name"] for c in insp.get_columns(table)}
            for name, sql_type in cols.items():
                if name not in have:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {sql_type}"))


def prepare_database() -> None:
    """Create missing tables and columns. Runs at start-up on SQLite, and from scripts.seed_demo on Supabase."""
    Base.metadata.create_all(engine)
    add_missing_columns({"questions": {"variant": "VARCHAR(40)"}, "users": {"is_active": "BOOLEAN NOT NULL DEFAULT TRUE"},
                         "chapters": {"title_hi": "VARCHAR(200)", "board_marks": "INTEGER"}})
    if not IS_SQLITE:
        # Only this API may read the data: with row level security on and no policies, Supabase's public API sees nothing.
        with engine.begin() as conn:
            for table in Base.metadata.tables:
                conn.execute(text(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY"))


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
