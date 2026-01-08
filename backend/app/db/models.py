"""
SQLAlchemy models for Pet Safety Radar.
Uses simple lat/lon columns for location queries.
"""

from datetime import datetime
from enum import Enum as PyEnum

from sqlalchemy import (
    Boolean,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


# ============================================================================
# Enums
# ============================================================================

class AlertType(str, PyEnum):
    """Type of pet alert."""
    LOST = "lost"
    FOUND = "found"
    SHELTER = "shelter"
    SIGHTING = "sighting"


class PetSpecies(str, PyEnum):
    """Pet species categories."""
    DOG = "dog"
    CAT = "cat"
    BIRD = "bird"
    OTHER = "other"


class AlertSeverity(str, PyEnum):
    """Alert severity levels."""
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class CrimeRelevance(str, PyEnum):
    """How the crime relates to pet safety."""
    PET_THEFT = "pet_theft"
    ANIMAL_CRUELTY = "animal_cruelty"
    BURGLARY = "burglary"
    TRESPASSING = "trespassing"
    WILDLIFE = "wildlife"
    OTHER = "other"


# ============================================================================
# User Models
# ============================================================================

class User(Base):
    """User account model."""
    
    __tablename__ = "users"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    
    # Location
    home_lat: Mapped[float | None] = mapped_column(Float)
    home_lon: Mapped[float | None] = mapped_column(Float)
    
    # Status
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    email_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    
    # Push notifications
    fcm_token: Mapped[str | None] = mapped_column(String(255))
    
    # Timestamps
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    
    # Relationships
    preferences: Mapped[list["UserPreference"]] = relationship(
        "UserPreference", back_populates="user", cascade="all, delete-orphan"
    )
    reports: Mapped[list["CommunityReport"]] = relationship(
        "CommunityReport", back_populates="user", cascade="all, delete-orphan"
    )


class UserPreference(Base):
    """User notification preferences."""
    
    __tablename__ = "user_preferences"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    
    alert_type: Mapped[AlertType] = mapped_column(Enum(AlertType), nullable=False)
    radius_miles: Mapped[float] = mapped_column(Float, default=10.0)
    min_severity: Mapped[AlertSeverity] = mapped_column(
        Enum(AlertSeverity), default=AlertSeverity.LOW
    )
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    
    # Relationship
    user: Mapped["User"] = relationship("User", back_populates="preferences")


# ============================================================================
# Alert Models
# ============================================================================

class PetAlert(Base):
    """Pet alert from any source (scrapers, APIs, community)."""
    
    __tablename__ = "pet_alerts"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    
    # Source tracking
    source_id: Mapped[str] = mapped_column(String(255), nullable=False)
    source_name: Mapped[str] = mapped_column(String(100), nullable=False)
    source_url: Mapped[str | None] = mapped_column(String(500))
    
    # Alert metadata
    alert_type: Mapped[AlertType] = mapped_column(Enum(AlertType), nullable=False)
    severity: Mapped[AlertSeverity] = mapped_column(
        Enum(AlertSeverity), default=AlertSeverity.MEDIUM
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    
    # Pet details
    species: Mapped[PetSpecies] = mapped_column(Enum(PetSpecies), nullable=False)
    breed: Mapped[str | None] = mapped_column(String(100))
    color: Mapped[str | None] = mapped_column(String(100))
    size: Mapped[str | None] = mapped_column(String(50))  # small, medium, large
    name: Mapped[str | None] = mapped_column(String(100))
    description: Mapped[str | None] = mapped_column(Text)
    
    # Location (separate columns for simple queries)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    location_text: Mapped[str | None] = mapped_column(String(255))
    city: Mapped[str | None] = mapped_column(String(100))
    state: Mapped[str | None] = mapped_column(String(50))
    zip_code: Mapped[str | None] = mapped_column(String(20))
    
    # Media
    image_urls: Mapped[list[str] | None] = mapped_column(ARRAY(String))
    
    # Contact (anonymized or link to source)
    contact_info: Mapped[str | None] = mapped_column(String(255))
    
    # Timestamps
    first_seen: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    last_verified: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    
    # Indexes for common queries
    __table_args__ = (
        Index("idx_pet_alerts_location", "latitude", "longitude"),
        Index("idx_pet_alerts_type", "alert_type"),
        Index("idx_pet_alerts_active", "is_active"),
        Index("idx_pet_alerts_source", "source_name", "source_id", unique=True),
    )


class CrimeAlert(Base):
    """Crime incidents relevant to pet safety."""
    
    __tablename__ = "crime_alerts"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    
    # Source tracking
    source_id: Mapped[str] = mapped_column(String(255), nullable=False)
    source_name: Mapped[str] = mapped_column(String(100), nullable=False)
    source_url: Mapped[str | None] = mapped_column(String(500))
    
    # Crime details
    crime_type: Mapped[str] = mapped_column(String(100), nullable=False)
    pet_relevance: Mapped[CrimeRelevance] = mapped_column(Enum(CrimeRelevance))
    severity_score: Mapped[int] = mapped_column(Integer, default=1)  # 1-5
    description: Mapped[str | None] = mapped_column(Text)
    
    # Location
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    address_block: Mapped[str | None] = mapped_column(String(255))
    city: Mapped[str | None] = mapped_column(String(100))
    
    # Timestamps
    incident_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    reported_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    
    __table_args__ = (
        Index("idx_crime_alerts_location", "latitude", "longitude"),
        Index("idx_crime_alerts_date", "incident_date"),
    )


class WeatherAlert(Base):
    """Weather alerts relevant to pet safety."""
    
    __tablename__ = "weather_alerts"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    
    # NWS alert identifiers
    nws_id: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    event_type: Mapped[str] = mapped_column(String(100), nullable=False)
    severity: Mapped[AlertSeverity] = mapped_column(Enum(AlertSeverity))
    
    headline: Mapped[str] = mapped_column(String(500), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    instruction: Mapped[str | None] = mapped_column(Text)
    
    # Affected area
    area_desc: Mapped[str | None] = mapped_column(String(500))
    
    # Timestamps
    onset: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    expires: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class CommunityReport(Base):
    """User-submitted pet reports."""
    
    __tablename__ = "community_reports"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    
    # Report type
    alert_type: Mapped[AlertType] = mapped_column(Enum(AlertType), nullable=False)
    
    # Pet details
    species: Mapped[PetSpecies] = mapped_column(Enum(PetSpecies), nullable=False)
    breed: Mapped[str | None] = mapped_column(String(100))
    color: Mapped[str | None] = mapped_column(String(100))
    name: Mapped[str | None] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(Text, nullable=False)
    
    # Location
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    location_text: Mapped[str | None] = mapped_column(String(255))
    
    # Media
    photo_urls: Mapped[list[str] | None] = mapped_column(ARRAY(String))
    
    # Status
    status: Mapped[str] = mapped_column(String(50), default="pending")  # pending, verified, resolved, rejected
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    
    # Timestamps
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    
    # Relationship
    user: Mapped["User"] = relationship("User", back_populates="reports")
    
    __table_args__ = (
        Index("idx_community_reports_location", "latitude", "longitude"),
        Index("idx_community_reports_status", "status"),
    )
