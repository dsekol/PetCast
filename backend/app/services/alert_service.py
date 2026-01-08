"""
Alert service - aggregates all alert types for unified feed.
"""

from datetime import datetime, timedelta
from typing import Optional
from math import radians, sin, cos, sqrt, atan2

from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.db.models import (
    PetAlert as PetAlertModel,
    WeatherAlert as WeatherAlertModel,
    AlertType as AlertTypeModel,
)
from app.db.schemas import (
    PetAlertResponse,
    WeatherAlertResponse,
    AlertType,
    PetSpecies,
)
from app.data_sources import registry
from app.services.weather_service import WeatherService

settings = get_settings()


class AlertService:
    """
    Unified alert service for all alert types.
    
    Aggregates pet alerts, weather alerts, and community reports.
    """
    
    # In-memory cache (replace with Redis later)
    _cache: dict[str, tuple[datetime, any]] = {}
    CACHE_TTL = timedelta(minutes=5)
    
    @staticmethod
    def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        """Calculate distance between two points in miles."""
        R = 3959  # Earth's radius in miles
        
        lat1_rad, lat2_rad = radians(lat1), radians(lat2)
        dlat = radians(lat2 - lat1)
        dlon = radians(lon2 - lon1)
        
        a = sin(dlat/2)**2 + cos(lat1_rad) * cos(lat2_rad) * sin(dlon/2)**2
        c = 2 * atan2(sqrt(a), sqrt(1-a))
        
        return R * c
    
    @classmethod
    async def get_unified_feed(
        cls,
        latitude: float | None = None,
        longitude: float | None = None,
        radius_miles: float = 25.0,
        include_weather: bool = True,
        include_pets: bool = True,
        db: AsyncSession | None = None,
    ) -> dict:
        """
        Get unified alert feed with all alert types.
        
        Returns:
            Dict with categorized alerts and summary
        """
        lat = latitude if latitude is not None else settings.default_lat
        lon = longitude if longitude is not None else settings.default_lon
        
        result = {
            "location": {"latitude": lat, "longitude": lon},
            "radius_miles": radius_miles,
            "generated_at": datetime.now().isoformat(),
            "weather_alerts": [],
            "pet_alerts": [],
            "summary": {
                "total_alerts": 0,
                "critical_count": 0,
                "pet_safety_status": "unknown",
            },
        }
        
        # Fetch weather alerts
        if include_weather:
            weather_alerts = await WeatherService.get_weather_alerts(lat, lon)
            result["weather_alerts"] = weather_alerts
            
            # Get pet safety recommendation
            recommendation = await WeatherService.get_pet_outdoor_recommendation(lat, lon)
            result["summary"]["pet_safety_status"] = (
                "safe" if recommendation["can_go_outside"] else "unsafe"
            )
        
        # Fetch pet alerts from database
        if include_pets and db:
            pet_alerts = await cls.get_nearby_pet_alerts(db, lat, lon, radius_miles)
            result["pet_alerts"] = pet_alerts
        
        # Calculate summary
        total = len(result["weather_alerts"]) + len(result["pet_alerts"])
        critical = len([
            a for a in result["weather_alerts"]
            if getattr(a, 'severity', '') in ('Extreme', 'Severe')
        ])
        
        result["summary"]["total_alerts"] = total
        result["summary"]["critical_count"] = critical
        
        return result
    
    @classmethod
    async def get_nearby_pet_alerts(
        cls,
        db: AsyncSession,
        latitude: float,
        longitude: float,
        radius_miles: float = 25.0,
        alert_type: AlertType | None = None,
        species: PetSpecies | None = None,
        limit: int = 50,
    ) -> list[PetAlertResponse]:
        """
        Get pet alerts within radius of location.
        
        Uses bounding box for initial filter, then precise distance.
        """
        # Approximate bounding box
        lat_delta = radius_miles / 69.0
        lon_delta = radius_miles / (69.0 * abs(cos(radians(latitude))))
        
        query = (
            select(PetAlertModel)
            .where(PetAlertModel.is_active == True)
            .where(
                PetAlertModel.latitude.between(
                    latitude - lat_delta, 
                    latitude + lat_delta
                )
            )
            .where(
                PetAlertModel.longitude.between(
                    longitude - lon_delta,
                    longitude + lon_delta
                )
            )
        )
        
        if alert_type:
            query = query.where(
                PetAlertModel.alert_type == AlertTypeModel(alert_type.value)
            )
        
        if species:
            from app.db.models import PetSpecies as PetSpeciesModel
            query = query.where(
                PetAlertModel.species == PetSpeciesModel(species.value)
            )
        
        query = query.order_by(PetAlertModel.first_seen.desc()).limit(limit * 2)
        
        result = await db.execute(query)
        alerts = result.scalars().all()
        
        # Filter by precise distance
        filtered = []
        for alert in alerts:
            distance = cls.haversine_distance(
                latitude, longitude,
                alert.latitude, alert.longitude
            )
            if distance <= radius_miles:
                response = PetAlertResponse.model_validate(alert)
                response.distance_miles = round(distance, 1)
                filtered.append(response)
        
        # Sort by distance and limit
        filtered.sort(key=lambda a: a.distance_miles or 999)
        return filtered[:limit]
    
    @classmethod
    async def get_alert_stats(
        cls,
        db: AsyncSession,
        latitude: float | None = None,
        longitude: float | None = None,
        radius_miles: float = 25.0,
    ) -> dict:
        """
        Get statistics about alerts in the area.
        
        Returns counts by type, species, and recent activity.
        """
        lat = latitude if latitude is not None else settings.default_lat
        lon = longitude if longitude is not None else settings.default_lon
        
        # Bounding box
        lat_delta = radius_miles / 69.0
        lon_delta = radius_miles / (69.0 * abs(cos(radians(lat))))
        
        # Count by alert type
        type_counts = {}
        for alert_type in AlertTypeModel:
            query = (
                select(func.count())
                .select_from(PetAlertModel)
                .where(PetAlertModel.is_active == True)
                .where(PetAlertModel.alert_type == alert_type)
                .where(
                    PetAlertModel.latitude.between(lat - lat_delta, lat + lat_delta)
                )
                .where(
                    PetAlertModel.longitude.between(lon - lon_delta, lon + lon_delta)
                )
            )
            result = await db.execute(query)
            type_counts[alert_type.value] = result.scalar() or 0
        
        # Recent alerts (last 24 hours)
        yesterday = datetime.now() - timedelta(days=1)
        recent_query = (
            select(func.count())
            .select_from(PetAlertModel)
            .where(PetAlertModel.is_active == True)
            .where(PetAlertModel.first_seen >= yesterday)
            .where(
                PetAlertModel.latitude.between(lat - lat_delta, lat + lat_delta)
            )
            .where(
                PetAlertModel.longitude.between(lon - lon_delta, lon + lon_delta)
            )
        )
        recent_result = await db.execute(recent_query)
        recent_count = recent_result.scalar() or 0
        
        return {
            "location": {"latitude": lat, "longitude": lon},
            "radius_miles": radius_miles,
            "by_type": type_counts,
            "total_active": sum(type_counts.values()),
            "recent_24h": recent_count,
            "generated_at": datetime.now().isoformat(),
        }
    
    @classmethod
    async def fetch_live_alerts(
        cls,
        latitude: float | None = None,
        longitude: float | None = None,
        radius_miles: float = 25.0,
    ) -> list[dict]:
        """
        Fetch live alerts directly from data sources.
        
        Bypasses database for real-time data. Use sparingly.
        """
        lat = latitude if latitude is not None else settings.default_lat
        lon = longitude if longitude is not None else settings.default_lon
        
        alerts = []
        
        # Fetch from all registered pet sources
        for source in registry.get_pet_sources():
            try:
                async for alert in source.fetch_alerts(lat, lon, radius_miles):
                    alerts.append({
                        "source": source.source_name,
                        "type": alert.alert_type,
                        "species": alert.species,
                        "breed": alert.breed,
                        "color": alert.color,
                        "description": alert.description,
                        "latitude": alert.latitude,
                        "longitude": alert.longitude,
                        "location_text": alert.location_text,
                        "image_urls": alert.image_urls,
                        "posted_date": alert.posted_date.isoformat() if alert.posted_date else None,
                        "source_url": alert.source_url,
                    })
            except Exception as e:
                # Log but continue with other sources
                print(f"Error fetching from {source.source_name}: {e}")
        
        return alerts
