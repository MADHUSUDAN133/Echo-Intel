"""Application configuration for ECHOINTEL."""

from pathlib import Path
from typing import List
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed environment settings with safe local defaults."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    app_name: str = "ECHOINTEL"
    debug: bool = False
    api_prefix: str = "/api"

    database_url: str = "sqlite:///./data/echointel.db"

    media_storage_dir: Path = Path("./data/media")
    report_storage_dir: Path = Path("./benchmark/reports")

    # Hardware & ML Model Settings (RTX 4050 6GB VRAM target)
    enable_local_ml_models: bool = True
    ml_device: str = "auto"
    max_gpu_concurrency: int = Field(default=1, ge=1, le=4)
    embedding_model_name: str = "sentence-transformers/all-MiniLM-L6-v2"
    vision_model_name: str = "openai/clip-vit-base-patch32"
    offline_mode: bool = False

    # Investigation & Adaptive Planner Settings
    planner_max_steps: int = Field(default=8, ge=1, le=20)
    planner_cost_budget: float = Field(default=10.0, ge=1.0, le=50.0)
    simulator_default_seed: int = 202701

    cors_origins: List[str] = Field(
        default_factory=lambda: ["http://localhost:5173", "http://127.0.0.1:5173"]
    )

    def ensure_directories(self) -> None:
        """Create required local storage directories safely."""
        self.media_storage_dir.mkdir(parents=True, exist_ok=True)
        self.report_storage_dir.mkdir(parents=True, exist_ok=True)
        if self.database_url.startswith("sqlite:///"):
            db_path_str = self.database_url.replace("sqlite:///", "", 1)
            if db_path_str != ":memory:":
                Path(db_path_str).parent.mkdir(parents=True, exist_ok=True)


settings = Settings()
settings.ensure_directories()
