from pathlib import Path

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    # Resolved from this file so it works no matter which folder the server starts in.
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    @model_validator(mode="after")
    def _absolute_sqlite_path(self):
        prefix = "sqlite:///./"
        if self.database_url.startswith(prefix):
            self.database_url = f"sqlite:///{(BACKEND_DIR / self.database_url[len(prefix):]).as_posix()}"
        # Supabase shows postgres:// or postgresql://; SQLAlchemy needs the driver name as well.
        for scheme in ("postgres://", "postgresql://"):
            if self.database_url.startswith(scheme):
                self.database_url = "postgresql+psycopg://" + self.database_url[len(scheme):]
        if self.app_env == "production":
            if self.database_url.startswith("sqlite"):
                raise ValueError("APP_ENV=production needs DATABASE_URL to be the Supabase Postgres address")
            if self.jwt_secret in ("change-me-in-production", "generate-a-long-random-string") or len(self.jwt_secret) < 32:
                raise ValueError("APP_ENV=production needs JWT_SECRET to be a random string of at least 32 characters")
        return self

    app_env: str = "development"  # set APP_ENV=production on the hosted server

    # SQLite works out of the box for local dev. When hosted, use Supabase's "Transaction pooler" address (port 6543).
    database_url: str = "sqlite:///./shikshasetu.db"
    jwt_secret: str = "change-me-in-production"
    jwt_expire_minutes: int = 60 * 12
    cors_origins: str = "http://localhost:5173"
    # The school's board and syllabus session, shown next to chapter marks (chapters come from scripts/rbse_syllabus.py)
    board_name: str = "RBSE"
    syllabus_session: str = "2026-27"

    # One key (GEMINI_API_KEY) or several (GEMINI_API_KEYS=key1,key2,key3). Keys are tried in order;
    # if one is rate-limited, down or invalid the next one takes over automatically.
    gemini_api_key: str = ""
    gemini_api_keys: str = ""
    # Comma-separated, tried in order. Flash-Lite first: fastest, and open to every key we tested.
    gemini_chat_model: str = "gemini-flash-lite-latest,gemini-flash-latest,gemini-2.5-flash"
    gemini_embed_model: str = "gemini-embedding-001"


    @property
    def gemini_chat_model_list(self) -> list[str]:
        models = [m.strip() for m in self.gemini_chat_model.split(",") if m.strip()]
        return list(dict.fromkeys(models)) or ["gemini-flash-latest"]

    @property
    def gemini_key_list(self) -> list[str]:
        raw = f"{self.gemini_api_keys},{self.gemini_api_key}".replace("\n", ",").replace(";", ",")
        keys: list[str] = []
        for k in (x.strip() for x in raw.split(",")):
            if k and k not in keys:
                keys.append(k)
        return keys


settings = Settings()
