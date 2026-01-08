"""Database module initialization."""

from app.db.database import Base, engine, async_session_maker, get_db, init_db
from app.db.models import (
    User,
    UserPreference,
    PetAlert,
    CrimeAlert,
    WeatherAlert,
    CommunityReport,
    AlertType,
    PetSpecies,
    AlertSeverity,
    CrimeRelevance,
)
from app.db.schemas import (
    UserCreate,
    UserLogin,
    UserResponse,
    TokenResponse,
    TokenRefresh,
    PetAlertCreate,
    PetAlertResponse,
    PetAlertListResponse,
    CrimeAlertResponse,
    WeatherAlertResponse,
    WeatherCurrentResponse,
    CommunityReportCreate,
    CommunityReportResponse,
    FCMTokenUpdate,
    NotificationPreferenceUpdate,
    LocationQuery,
    HealthResponse,
)

__all__ = [
    # Database
    "Base",
    "engine",
    "async_session_maker",
    "get_db",
    "init_db",
    # Models
    "User",
    "UserPreference",
    "PetAlert",
    "CrimeAlert",
    "WeatherAlert",
    "CommunityReport",
    # Enums
    "AlertType",
    "PetSpecies",
    "AlertSeverity",
    "CrimeRelevance",
    # Schemas
    "UserCreate",
    "UserLogin",
    "UserResponse",
    "TokenResponse",
    "TokenRefresh",
    "PetAlertCreate",
    "PetAlertResponse",
    "PetAlertListResponse",
    "CrimeAlertResponse",
    "WeatherAlertResponse",
    "WeatherCurrentResponse",
    "CommunityReportCreate",
    "CommunityReportResponse",
    "FCMTokenUpdate",
    "NotificationPreferenceUpdate",
    "LocationQuery",
    "HealthResponse",
]
