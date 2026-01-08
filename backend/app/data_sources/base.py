"""
Abstract base class for all data sources.
This abstraction allows scrapers to be swapped for official APIs later.
"""

from abc import ABC, abstractmethod
from datetime import datetime
from typing import AsyncIterator

from pydantic import BaseModel


class PetAlertData(BaseModel):
    """Unified pet alert data structure from any source."""
    
    # Source identification
    source_id: str
    source_name: str
    source_url: str | None = None
    
    # Alert type
    alert_type: str  # "lost", "found", "shelter", "sighting"
    
    # Pet details
    species: str  # "dog", "cat", "bird", "other"
    breed: str | None = None
    color: str | None = None
    size: str | None = None  # "small", "medium", "large"
    name: str | None = None
    description: str | None = None
    
    # Location
    latitude: float
    longitude: float
    location_text: str | None = None
    city: str | None = None
    state: str | None = None
    zip_code: str | None = None
    
    # Media
    image_urls: list[str] = []
    
    # Contact
    contact_info: str | None = None
    
    # Timestamps
    posted_date: datetime | None = None


class CrimeAlertData(BaseModel):
    """Unified crime alert data structure from any source."""
    
    source_id: str
    source_name: str
    source_url: str | None = None
    
    crime_type: str
    pet_relevance: str | None = None  # "pet_theft", "animal_cruelty", etc.
    severity_score: int = 1  # 1-5
    description: str | None = None
    
    latitude: float
    longitude: float
    address_block: str | None = None
    city: str | None = None
    
    incident_date: datetime | None = None


class WeatherAlertData(BaseModel):
    """Unified weather alert data structure."""
    
    nws_id: str
    event_type: str
    severity: str  # "low", "medium", "high", "critical"
    
    headline: str
    description: str | None = None
    instruction: str | None = None
    area_desc: str | None = None
    
    onset: datetime | None = None
    expires: datetime | None = None


class DataSource(ABC):
    """
    Abstract base class for all data sources.
    
    Implement this interface for both scrapers and official APIs.
    This allows seamless swapping of data sources as partnerships form.
    """
    
    @property
    @abstractmethod
    def source_name(self) -> str:
        """Unique identifier for this data source."""
        pass
    
    @property
    def is_official_api(self) -> bool:
        """Whether this is an official API (vs scraper)."""
        return False
    
    @abstractmethod
    async def health_check(self) -> bool:
        """Check if the data source is currently accessible."""
        pass


class PetDataSource(DataSource):
    """Base class for pet alert data sources."""
    
    @abstractmethod
    async def fetch_alerts(
        self,
        latitude: float | None = None,
        longitude: float | None = None,
        radius_miles: float = 25.0,
        since: datetime | None = None,
    ) -> AsyncIterator[PetAlertData]:
        """
        Fetch pet alerts from this source.
        
        Args:
            latitude: Center latitude for search
            longitude: Center longitude for search
            radius_miles: Search radius in miles
            since: Only fetch alerts since this datetime
            
        Yields:
            PetAlertData objects
        """
        pass


class CrimeDataSource(DataSource):
    """Base class for crime data sources."""
    
    @abstractmethod
    async def fetch_alerts(
        self,
        latitude: float,
        longitude: float,
        radius_miles: float = 10.0,
        since: datetime | None = None,
    ) -> AsyncIterator[CrimeAlertData]:
        """
        Fetch crime alerts from this source.
        
        Args:
            latitude: Center latitude for search
            longitude: Center longitude for search
            radius_miles: Search radius in miles
            since: Only fetch alerts since this datetime
            
        Yields:
            CrimeAlertData objects
        """
        pass


class WeatherDataSource(DataSource):
    """Base class for weather data sources."""
    
    @abstractmethod
    async def fetch_alerts(
        self,
        latitude: float,
        longitude: float,
    ) -> AsyncIterator[WeatherAlertData]:
        """
        Fetch active weather alerts for a location.
        
        Args:
            latitude: Location latitude
            longitude: Location longitude
            
        Yields:
            WeatherAlertData objects
        """
        pass
    
    @abstractmethod
    async def get_current_conditions(
        self,
        latitude: float,
        longitude: float,
    ) -> dict:
        """
        Get current weather conditions.
        
        Args:
            latitude: Location latitude
            longitude: Location longitude
            
        Returns:
            Dict with current conditions
        """
        pass


class DataSourceRegistry:
    """
    Registry for managing multiple data sources.
    Allows adding/removing sources without changing business logic.
    """
    
    def __init__(self):
        self._pet_sources: dict[str, PetDataSource] = {}
        self._crime_sources: dict[str, CrimeDataSource] = {}
        self._weather_sources: dict[str, WeatherDataSource] = {}
    
    def register_pet_source(self, source: PetDataSource) -> None:
        """Register a pet data source."""
        self._pet_sources[source.source_name] = source
    
    def register_crime_source(self, source: CrimeDataSource) -> None:
        """Register a crime data source."""
        self._crime_sources[source.source_name] = source
    
    def register_weather_source(self, source: WeatherDataSource) -> None:
        """Register a weather data source."""
        self._weather_sources[source.source_name] = source
    
    def get_pet_sources(self) -> list[PetDataSource]:
        """Get all registered pet data sources."""
        return list(self._pet_sources.values())
    
    def get_crime_sources(self) -> list[CrimeDataSource]:
        """Get all registered crime data sources."""
        return list(self._crime_sources.values())
    
    def get_weather_source(self) -> WeatherDataSource | None:
        """Get the primary weather data source."""
        sources = list(self._weather_sources.values())
        return sources[0] if sources else None
    
    async def fetch_all_pet_alerts(
        self,
        latitude: float,
        longitude: float,
        radius_miles: float = 25.0,
        since: datetime | None = None,
    ) -> AsyncIterator[PetAlertData]:
        """Fetch pet alerts from all registered sources."""
        for source in self._pet_sources.values():
            try:
                async for alert in source.fetch_alerts(
                    latitude=latitude,
                    longitude=longitude,
                    radius_miles=radius_miles,
                    since=since,
                ):
                    yield alert
            except Exception as e:
                # Log error but continue with other sources
                print(f"Error fetching from {source.source_name}: {e}")
    
    async def check_all_health(self) -> dict[str, bool]:
        """Check health of all registered sources."""
        results = {}
        
        for name, source in self._pet_sources.items():
            try:
                results[f"pet_{name}"] = await source.health_check()
            except Exception:
                results[f"pet_{name}"] = False
        
        for name, source in self._crime_sources.items():
            try:
                results[f"crime_{name}"] = await source.health_check()
            except Exception:
                results[f"crime_{name}"] = False
        
        for name, source in self._weather_sources.items():
            try:
                results[f"weather_{name}"] = await source.health_check()
            except Exception:
                results[f"weather_{name}"] = False
        
        return results


# Global registry instance
registry = DataSourceRegistry()
