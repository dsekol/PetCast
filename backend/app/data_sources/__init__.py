"""Data sources module initialization."""

from app.data_sources.base import (
    DataSource,
    PetDataSource,
    CrimeDataSource,
    WeatherDataSource,
    PetAlertData,
    CrimeAlertData,
    WeatherAlertData,
    DataSourceRegistry,
    registry,
)
from app.data_sources.nws_weather import NWSWeatherAPI
from app.data_sources.petfinder_api import PetfinderAPI
from app.data_sources.petfbi_scraper import PetFBIScraper

__all__ = [
    # Base classes
    "DataSource",
    "PetDataSource",
    "CrimeDataSource",
    "WeatherDataSource",
    # Data types
    "PetAlertData",
    "CrimeAlertData",
    "WeatherAlertData",
    # Registry
    "DataSourceRegistry",
    "registry",
    # Implementations
    "NWSWeatherAPI",
    "PetfinderAPI",
    "PetFBIScraper",
]


def setup_data_sources() -> DataSourceRegistry:
    """
    Initialize and register all data sources.
    Call this during application startup.
    """
    # Register weather source
    nws = NWSWeatherAPI()
    registry.register_weather_source(nws)
    
    # Register pet sources
    petfinder = PetfinderAPI()
    registry.register_pet_source(petfinder)
    
    petfbi = PetFBIScraper()
    registry.register_pet_source(petfbi)
    
    return registry
