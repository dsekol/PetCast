"""
Weather endpoints for current conditions and alerts.
"""

from fastapi import APIRouter, Query

from app.core.config import get_settings
from app.db.schemas import WeatherCurrentResponse, WeatherAlertResponse
from app.services import WeatherService

router = APIRouter(prefix="/weather", tags=["Weather"])
settings = get_settings()


@router.get("/current", response_model=WeatherCurrentResponse)
async def get_current_weather(
    lat: float = Query(default=None, ge=-90, le=90, description="Latitude"),
    lon: float = Query(default=None, ge=-180, le=180, description="Longitude"),
) -> WeatherCurrentResponse:
    """
    Get current weather conditions with pet safety assessment.
    
    If coordinates not provided, uses default Youngstown location.
    """
    return await WeatherService.get_current_conditions(lat, lon)


@router.get("/alerts", response_model=list[WeatherAlertResponse])
async def get_weather_alerts(
    lat: float = Query(default=None, ge=-90, le=90, description="Latitude"),
    lon: float = Query(default=None, ge=-180, le=180, description="Longitude"),
) -> list[WeatherAlertResponse]:
    """
    Get active weather alerts for a location.
    
    Returns NWS alerts that may affect pet safety.
    """
    return await WeatherService.get_weather_alerts(lat, lon)


@router.get("/recommendation")
async def get_outdoor_recommendation(
    lat: float = Query(default=None, ge=-90, le=90, description="Latitude"),
    lon: float = Query(default=None, ge=-180, le=180, description="Longitude"),
) -> dict:
    """
    Get pet outdoor activity recommendation.
    
    Returns whether it's safe to go outside and for how long.
    """
    return await WeatherService.get_pet_outdoor_recommendation(lat, lon)
