"""Application configuration settings."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuration loaded from environment variables or defaults."""

    app_name: str = "Smart Image Padding Studio API"
    app_version: str = "2.0.0"
    cors_origins: list[str] = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://smart-image-padding-studio.vercel.app",
]
    max_upload_size_mb: int = 20
    max_image_dimension: int = 8192

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
