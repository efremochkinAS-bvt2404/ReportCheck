from pydantic_settings import BaseSettings
from pydantic import Field


class Settings(BaseSettings):
    database_url: str
    jwt_secret: str = Field(min_length=32)
    app_env: str = "local"
    trusted_origins: str = "http://localhost:5173"
    access_token_ttl_minutes: int = 15
    refresh_token_ttl_days: int = 7


settings = Settings(_env_file=".env")
