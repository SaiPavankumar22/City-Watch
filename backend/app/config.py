import json
from typing import Any, List, Tuple, Type
from functools import lru_cache
from pydantic.fields import FieldInfo
from pydantic_settings import (
    BaseSettings,
    SettingsConfigDict,
    PydanticBaseSettingsSource,
    EnvSettingsSource,
    DotEnvSettingsSource,
)


class _CsvMixin:
    """
    Mixin that teaches env sources to accept comma-separated strings for
    complex (List / dict) fields, in addition to the default JSON-array format.

    pydantic_settings v2 calls decode_complex_value (which does json.loads) on
    every List/dict field from the environment. Overriding that method here lets
    CSV strings pass through as parsed lists before json.loads ever runs.
    """

    def decode_complex_value(self, field_name: str, field: FieldInfo, value: Any) -> Any:
        if not isinstance(value, str):
            return super().decode_complex_value(field_name, field, value)  # type: ignore[misc]
        v = value.strip()
        if not v:
            return []
        try:
            return json.loads(v)          # already valid JSON array/object → use as-is
        except json.JSONDecodeError:
            return [item.strip() for item in v.split(",") if item.strip()]


class _CsvEnvSource(_CsvMixin, EnvSettingsSource):
    """OS environment variable source with CSV support."""


class _CsvDotEnvSource(_CsvMixin, DotEnvSettingsSource):
    """.env file source with CSV support."""


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", case_sensitive=False)

    # MongoDB
    mongodb_uri: str = "mongodb://localhost:27017"
    mongodb_database: str = "city_watch"

    # FastAPI
    environment: str = "development"
    debug: bool = True
    api_port: int = 8000
    api_host: str = "0.0.0.0"
    allowed_origins: List[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://localhost:8000",
    ]

    # JWT
    secret_key: str = "your-super-secret-key-change-in-production"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 7

    # AI — Nebius (OpenAI-compatible)
    nebius_api_key: str = ""

    # File Upload
    max_file_size: int = 10485760  # 10 MB
    upload_dir: str = "./uploads"

    # Email (Optional)
    smtp_server: str = "smtp.gmail.com"
    smtp_port: int = 587
    smtp_email: str = ""
    smtp_password: str = ""

    # Application Settings
    default_duplicate_radius_meters: int = 100
    default_duplicate_days: int = 7
    duplicate_similarity_threshold: float = 0.7
    min_confidence_score: float = 0.6

    @classmethod
    def settings_customise_sources(
        cls,
        settings_cls: Type[BaseSettings],
        init_settings: PydanticBaseSettingsSource,
        env_settings: PydanticBaseSettingsSource,
        dotenv_settings: PydanticBaseSettingsSource,
        file_secret_settings: PydanticBaseSettingsSource,
    ) -> Tuple[PydanticBaseSettingsSource, ...]:
        return (
            init_settings,
            _CsvEnvSource(settings_cls),
            _CsvDotEnvSource(settings_cls),
            file_secret_settings,
        )


@lru_cache()
def get_settings() -> Settings:
    return Settings()
