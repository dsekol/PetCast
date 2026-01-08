"""
Weather service - orchestrates weather data sources and caching.
"""

from datetime import datetime, timedelta
from typing import Optional

from app.core.config import get_settings
from app.data_sources import registry
from app.db.schemas import WeatherCurrentResponse, WeatherAlertResponse

settings = get_settings()


class WeatherService:
    """
    Service for weather data with pet safety assessments.
    
    Handles caching, data aggregation, and pet-specific analysis.
    """
    
    # In-memory cache (replace with Redis later)
    _cache: dict[str, tuple[datetime, any]] = {}
    CACHE_TTL = timedelta(minutes=10)
    
    # Pet safety thresholds
    COLD_DANGER_F = 20
    COLD_WARNING_F = 32
    HEAT_WARNING_F = 85
    HEAT_DANGER_F = 95
    
    @classmethod
    def _get_cache_key(cls, lat: float, lon: float, data_type: str) -> str:
        """Generate cache key for location."""
        return f"{data_type}:{lat:.3f},{lon:.3f}"
    
    @classmethod
    def _get_cached(cls, key: str) -> Optional[any]:
        """Get cached data if not expired."""
        if key in cls._cache:
            cached_time, data = cls._cache[key]
            if datetime.now() - cached_time < cls.CACHE_TTL:
                return data
            del cls._cache[key]
        return None
    
    @classmethod
    def _set_cache(cls, key: str, data: any) -> None:
        """Cache data with timestamp."""
        cls._cache[key] = (datetime.now(), data)
    
    @classmethod
    async def get_current_conditions(
        cls,
        latitude: float | None = None,
        longitude: float | None = None,
    ) -> WeatherCurrentResponse:
        """
        Get current weather with pet safety assessment.
        
        Args:
            latitude: Location latitude (defaults to Youngstown)
            longitude: Location longitude (defaults to Youngstown)
            
        Returns:
            Weather conditions with pet safety info
        """
        lat = latitude if latitude is not None else settings.default_lat
        lon = longitude if longitude is not None else settings.default_lon
        
        # Check cache
        cache_key = cls._get_cache_key(lat, lon, "current")
        cached = cls._get_cached(cache_key)
        if cached:
            return cached
        
        # Fetch from data source
        weather_source = registry.get_weather_source()
        
        if not weather_source:
            return WeatherCurrentResponse(
                temperature_f=None,
                feels_like_f=None,
                humidity=None,
                wind_speed_mph=None,
                conditions="Weather service unavailable",
                icon="unknown",
                is_pet_safe=True,
                pet_safety_message="Unable to assess conditions",
            )
        
        try:
            conditions = await weather_source.get_current_conditions(lat, lon)
            response = WeatherCurrentResponse(**conditions)
            
            # Cache the result
            cls._set_cache(cache_key, response)
            
            return response
        except Exception as e:
            return WeatherCurrentResponse(
                temperature_f=None,
                feels_like_f=None,
                humidity=None,
                wind_speed_mph=None,
                conditions=f"Error: {str(e)}",
                icon="error",
                is_pet_safe=True,
                pet_safety_message="Unable to assess conditions",
            )
    
    @classmethod
    async def get_weather_alerts(
        cls,
        latitude: float | None = None,
        longitude: float | None = None,
    ) -> list[WeatherAlertResponse]:
        """
        Get active weather alerts for location.
        
        Args:
            latitude: Location latitude
            longitude: Location longitude
            
        Returns:
            List of weather alerts
        """
        lat = latitude if latitude is not None else settings.default_lat
        lon = longitude if longitude is not None else settings.default_lon
        
        # Check cache
        cache_key = cls._get_cache_key(lat, lon, "alerts")
        cached = cls._get_cached(cache_key)
        if cached:
            return cached
        
        weather_source = registry.get_weather_source()
        
        if not weather_source:
            return []
        
        try:
            alerts = []
            async for alert in weather_source.fetch_alerts(lat, lon):
                alerts.append(WeatherAlertResponse(
                    id=0,
                    nws_id=alert.nws_id,
                    event_type=alert.event_type,
                    severity=alert.severity,
                    headline=alert.headline,
                    description=alert.description,
                    instruction=alert.instruction,
                    area_desc=alert.area_desc,
                    onset=alert.onset,
                    expires=alert.expires,
                ))
            
            # Cache results
            cls._set_cache(cache_key, alerts)
            
            return alerts
        except Exception:
            return []
    
    @classmethod
    def assess_pet_safety(
        cls,
        temperature_f: float | None,
        feels_like_f: float | None = None,
        wind_speed_mph: float | None = None,
        humidity: float | None = None,
    ) -> tuple[bool, str]:
        """
        Assess whether current conditions are safe for pets.
        
        Returns:
            Tuple of (is_safe, message)
        """
        if temperature_f is None:
            return True, "Unable to assess - temperature unknown"
        
        # Use feels-like if available
        effective_temp = feels_like_f if feels_like_f is not None else temperature_f
        
        # Dangerous cold
        if effective_temp <= cls.COLD_DANGER_F:
            return False, f"🥶 DANGER: {effective_temp:.0f}°F is too cold! Keep pets indoors."
        
        # Warning cold
        if effective_temp <= cls.COLD_WARNING_F:
            return True, f"❄️ Cold Warning: Limit outdoor time. Watch for frostbite signs."
        
        # Dangerous heat
        if effective_temp >= cls.HEAT_DANGER_F:
            return False, f"🔥 DANGER: {effective_temp:.0f}°F is too hot! Pavement can burn paws."
        
        # Warning heat
        if effective_temp >= cls.HEAT_WARNING_F:
            return True, f"☀️ Heat Warning: Provide shade and water. Avoid hot pavement."
        
        # Good conditions
        return True, "✅ Good conditions for outdoor activities with pets."
    
    @classmethod
    async def get_pet_outdoor_recommendation(
        cls,
        latitude: float | None = None,
        longitude: float | None = None,
    ) -> dict:
        """
        Get comprehensive outdoor recommendation for pets.
        
        Returns dict with:
        - can_go_outside: bool
        - recommendation: str
        - duration_minutes: recommended max outdoor time
        - precautions: list of precautions to take
        """
        weather = await cls.get_current_conditions(latitude, longitude)
        alerts = await cls.get_weather_alerts(latitude, longitude)
        
        # Check for severe weather alerts
        severe_alerts = [a for a in alerts if a.severity in ("Extreme", "Severe")]
        
        if severe_alerts:
            return {
                "can_go_outside": False,
                "recommendation": f"Stay indoors - {severe_alerts[0].event_type} in effect",
                "duration_minutes": 0,
                "precautions": [a.headline for a in severe_alerts],
            }
        
        # Assess based on temperature
        is_safe, message = cls.assess_pet_safety(
            weather.temperature_f,
            weather.feels_like_f,
            weather.wind_speed_mph,
            weather.humidity,
        )
        
        if not is_safe:
            return {
                "can_go_outside": False,
                "recommendation": message,
                "duration_minutes": 5,  # Quick potty break only
                "precautions": ["Keep outdoor time minimal", "Watch for distress signs"],
            }
        
        # Calculate recommended duration based on conditions
        temp = weather.feels_like_f or weather.temperature_f or 70
        
        if temp < 40 or temp > 80:
            duration = 30
            precautions = ["Monitor for discomfort", "Bring water"]
        elif temp < 50 or temp > 75:
            duration = 60
            precautions = ["Watch for fatigue"]
        else:
            duration = 120
            precautions = []
        
        return {
            "can_go_outside": True,
            "recommendation": message,
            "duration_minutes": duration,
            "precautions": precautions,
        }
