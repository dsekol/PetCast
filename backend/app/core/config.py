"""
Application configuration using pydantic-settings.
Loads from environment variables and .env file.
"""

from functools import lru_cache
from typing import Optional
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )
    
    # Environment
    environment: str = "development"
    debug: bool = True
    app_name: str = "PetCast"
    
    # Server
    host: str = "0.0.0.0"
    port: int = 8000
    
    # Database
    database_url: str = "postgresql+asyncpg://user:password@localhost:5432/petcast"
    
    # Redis (optional)
    redis_url: Optional[str] = None
    
    # Security
    secret_key: str = "change-me-in-production-use-secrets-generator"
    jwt_secret_key: str = ""  # Falls back to secret_key
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 1440  # 24 hours
    refresh_token_expire_days: int = 7
    
    # Petfinder API
    petfinder_api_key: str = ""
    petfinder_api_secret: str = ""
    
    # Firebase (push notifications)
    firebase_credentials_path: Optional[str] = None
    firebase_credentials_base64: Optional[str] = None
    
    # CORS
    cors_origins: str = "http://localhost:8081,http://localhost:19006,http://localhost:3000"
    
    # Rate Limiting
    rate_limit_requests: int = 100
    rate_limit_window_seconds: int = 60
    
    # Youngstown Area Defaults
    default_lat: float = 41.0998
    default_lon: float = -80.6495
    default_radius_miles: float = 25.0
    
    # Logging
    log_level: str = "INFO"
    
    @property
    def cors_origins_list(self) -> list[str]:
        """Parse CORS origins from comma-separated string."""
        return [origin.strip() for origin in self.cors_origins.split(",")]
    
    @property
    def effective_jwt_secret(self) -> str:
        """Get JWT secret key, falling back to main secret key."""
        return self.jwt_secret_key or self.secret_key
    
    @property
    def is_production(self) -> bool:
        """Check if running in production environment."""
        return self.environment.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    """Cached settings instance."""
    return Settings()
