from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field
from typing import List


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    SUPABASE_URL: str
    SUPABASE_SERVICE_ROLE_KEY: str

    CORS_ORIGINS: str = Field(default="http://localhost:5500")
    API_V1_PREFIX: str = Field(default="/api/v1")
    WEAKNESS_CACHE_TTL_SECONDS: int = Field(default=60)
    LOG_LEVEL: str = Field(default="INFO")

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


settings = Settings()
