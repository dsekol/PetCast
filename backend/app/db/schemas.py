"""
Pydantic schemas for API request/response validation.
"""

from datetime import datetime
from enum import Enum

from pydantic import BaseModel, ConfigDict, EmailStr, Field


# ============================================================================
# Enums (matching SQLAlchemy models)
# ============================================================================

class AlertType(str, Enum):
    LOST = "lost"
    FOUND = "found"
    SHELTER = "shelter"
    SIGHTING = "sighting"


class PetSpecies(str, Enum):
    DOG = "dog"
    CAT = "cat"
    BIRD = "bird"
    OTHER = "other"


class AlertSeverity(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


# ============================================================================
# Auth Schemas
# ============================================================================

class UserCreate(BaseModel):
    """Schema for user registration."""
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=100)
    home_lat: float | None = None
    home_lon: float | None = None


class UserLogin(BaseModel):
    """Schema for user login."""
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    """Schema for user data in responses."""
    model_config = ConfigDict(from_attributes=True)
    
    id: int
    email: str
    home_lat: float | None
    home_lon: float | None
    is_active: bool
    email_verified: bool
    created_at: datetime


class TokenResponse(BaseModel):
    """Schema for JWT token response."""
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class TokenRefresh(BaseModel):
    """Schema for token refresh request."""
    refresh_token: str


# ============================================================================
# Pet Alert Schemas
# ============================================================================

class PetAlertBase(BaseModel):
    """Base schema for pet alerts."""
    alert_type: AlertType
    species: PetSpecies
    breed: str | None = None
    color: str | None = None
    size: str | None = None
    name: str | None = None
    description: str | None = None
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    location_text: str | None = None
    city: str | None = None
    state: str | None = None
    zip_code: str | None = None
    image_urls: list[str] | None = None
    contact_info: str | None = None


class PetAlertCreate(PetAlertBase):
    """Schema for creating a pet alert."""
    source_id: str
    source_name: str
    source_url: str | None = None


class PetAlertResponse(PetAlertBase):
    """Schema for pet alert in responses."""
    model_config = ConfigDict(from_attributes=True)
    
    id: int
    source_id: str
    source_name: str
    source_url: str | None
    severity: AlertSeverity
    is_active: bool
    first_seen: datetime
    last_verified: datetime


class PetAlertListResponse(BaseModel):
    """Paginated list of pet alerts."""
    alerts: list[PetAlertResponse]
    total: int
    page: int
    page_size: int
    has_more: bool


# ============================================================================
# Crime Alert Schemas
# ============================================================================

class CrimeAlertResponse(BaseModel):
    """Schema for crime alert in responses."""
    model_config = ConfigDict(from_attributes=True)
    
    id: int
    source_id: str
    source_name: str
    source_url: str | None
    crime_type: str
    pet_relevance: str | None
    severity_score: int
    description: str | None
    latitude: float
    longitude: float
    address_block: str | None
    city: str | None
    incident_date: datetime | None
    reported_date: datetime


# ============================================================================
# Weather Alert Schemas
# ============================================================================

class WeatherAlertResponse(BaseModel):
    """Schema for weather alert in responses."""
    model_config = ConfigDict(from_attributes=True)
    
    id: int
    nws_id: str
    event_type: str
    severity: AlertSeverity | None
    headline: str
    description: str | None
    instruction: str | None
    area_desc: str | None
    onset: datetime | None
    expires: datetime | None


class WeatherCurrentResponse(BaseModel):
    """Current weather conditions."""
    temperature_f: float
    feels_like_f: float
    humidity: int
    wind_speed_mph: float
    conditions: str
    icon: str
    is_pet_safe: bool
    pet_safety_message: str | None = None


# ============================================================================
# Community Report Schemas
# ============================================================================

class CommunityReportCreate(BaseModel):
    """Schema for creating a community report."""
    alert_type: AlertType
    species: PetSpecies
    breed: str | None = None
    color: str | None = None
    name: str | None = None
    description: str = Field(..., min_length=10, max_length=2000)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    location_text: str | None = None
    photo_urls: list[str] | None = None


class CommunityReportResponse(BaseModel):
    """Schema for community report in responses."""
    model_config = ConfigDict(from_attributes=True)
    
    id: int
    user_id: int
    alert_type: AlertType
    species: PetSpecies
    breed: str | None
    color: str | None
    name: str | None
    description: str
    latitude: float
    longitude: float
    location_text: str | None
    photo_urls: list[str] | None
    status: str
    created_at: datetime
    updated_at: datetime


# ============================================================================
# Notification Schemas
# ============================================================================

class FCMTokenUpdate(BaseModel):
    """Schema for updating FCM token."""
    fcm_token: str


class NotificationPreferenceUpdate(BaseModel):
    """Schema for updating notification preferences."""
    alert_type: AlertType
    radius_miles: float = Field(10.0, ge=1, le=100)
    min_severity: AlertSeverity = AlertSeverity.LOW
    enabled: bool = True


# ============================================================================
# Query Schemas
# ============================================================================

class LocationQuery(BaseModel):
    """Schema for location-based queries."""
    lat: float = Field(..., ge=-90, le=90)
    lon: float = Field(..., ge=-180, le=180)
    radius_miles: float = Field(10.0, ge=1, le=100)
    page: int = Field(1, ge=1)
    page_size: int = Field(20, ge=1, le=100)


# ============================================================================
# Health Check
# ============================================================================

class HealthResponse(BaseModel):
    """Health check response."""
    status: str
    environment: str
    timestamp: datetime
    version: str = "0.1.0"
