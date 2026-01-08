"""
NWS (National Weather Service) API integration.
Free, no API key required. Covers Youngstown via NWS Cleveland.
"""

from datetime import datetime
from typing import AsyncIterator

import httpx

from app.data_sources.base import (
    WeatherDataSource,
    WeatherAlertData,
)


class NWSWeatherAPI(WeatherDataSource):
    """
    National Weather Service API integration.
    
    API Docs: https://www.weather.gov/documentation/services-web-api
    """
    
    BASE_URL = "https://api.weather.gov"
    
    # Pet safety thresholds
    COLD_DANGER_F = 20  # Below this is dangerous for pets
    COLD_WARNING_F = 32
    HEAT_WARNING_F = 85
    HEAT_DANGER_F = 95  # Above this is dangerous
    
    def __init__(self):
        self.client = httpx.AsyncClient(
            headers={
                "User-Agent": "PetSafetyRadar/1.0 (pet-safety-app)",
                "Accept": "application/geo+json",
            },
            timeout=30.0,
        )
        self._point_cache: dict[str, dict] = {}
    
    @property
    def source_name(self) -> str:
        return "nws_api"
    
    @property
    def is_official_api(self) -> bool:
        return True
    
    async def health_check(self) -> bool:
        """Check if NWS API is accessible."""
        try:
            response = await self.client.get(f"{self.BASE_URL}/")
            return response.status_code == 200
        except Exception:
            return False
    
    async def _get_point_metadata(self, lat: float, lon: float) -> dict:
        """
        Get NWS metadata for a point (grid, forecast office, etc).
        Results are cached since this rarely changes.
        """
        cache_key = f"{lat:.4f},{lon:.4f}"
        
        if cache_key in self._point_cache:
            return self._point_cache[cache_key]
        
        response = await self.client.get(
            f"{self.BASE_URL}/points/{lat},{lon}"
        )
        response.raise_for_status()
        
        data = response.json()
        self._point_cache[cache_key] = data["properties"]
        return data["properties"]
    
    async def fetch_alerts(
        self,
        latitude: float,
        longitude: float,
    ) -> AsyncIterator[WeatherAlertData]:
        """
        Fetch active weather alerts for a location.
        
        Uses the NWS alerts endpoint with point filter.
        """
        try:
            # Get point metadata to find the zone
            point_data = await self._get_point_metadata(latitude, longitude)
            zone = point_data.get("forecastZone", "").split("/")[-1]
            
            # Fetch alerts for the zone
            response = await self.client.get(
                f"{self.BASE_URL}/alerts/active",
                params={"zone": zone} if zone else {"point": f"{latitude},{longitude}"}
            )
            response.raise_for_status()
            
            data = response.json()
            features = data.get("features", [])
            
            for feature in features:
                props = feature.get("properties", {})
                
                # Map NWS severity to our levels
                severity = self._map_severity(props.get("severity", ""))
                
                yield WeatherAlertData(
                    nws_id=props.get("id", ""),
                    event_type=props.get("event", "Unknown"),
                    severity=severity,
                    headline=props.get("headline", ""),
                    description=props.get("description"),
                    instruction=props.get("instruction"),
                    area_desc=props.get("areaDesc"),
                    onset=self._parse_datetime(props.get("onset")),
                    expires=self._parse_datetime(props.get("expires")),
                )
                
        except Exception as e:
            print(f"Error fetching NWS alerts: {e}")
    
    async def get_current_conditions(
        self,
        latitude: float,
        longitude: float,
    ) -> dict:
        """
        Get current weather conditions for a location.
        
        Returns conditions with pet safety assessment.
        """
        try:
            # Get point metadata
            point_data = await self._get_point_metadata(latitude, longitude)
            
            # Get observation stations
            stations_url = point_data.get("observationStations", "")
            if not stations_url:
                return self._default_conditions()
            
            stations_response = await self.client.get(stations_url)
            stations_response.raise_for_status()
            stations = stations_response.json().get("features", [])
            
            if not stations:
                return self._default_conditions()
            
            # Get latest observation from nearest station
            station_id = stations[0]["properties"]["stationIdentifier"]
            obs_response = await self.client.get(
                f"{self.BASE_URL}/stations/{station_id}/observations/latest"
            )
            obs_response.raise_for_status()
            
            obs = obs_response.json().get("properties", {})
            
            # Extract values (NWS uses Celsius, convert to Fahrenheit)
            temp_c = obs.get("temperature", {}).get("value")
            temp_f = self._c_to_f(temp_c) if temp_c is not None else None
            
            feels_like_c = obs.get("heatIndex", {}).get("value") or obs.get("windChill", {}).get("value") or temp_c
            feels_like_f = self._c_to_f(feels_like_c) if feels_like_c is not None else temp_f
            
            humidity = obs.get("relativeHumidity", {}).get("value")
            
            wind_speed_kmh = obs.get("windSpeed", {}).get("value")
            wind_speed_mph = self._kmh_to_mph(wind_speed_kmh) if wind_speed_kmh else 0
            
            description = obs.get("textDescription", "Unknown")
            
            # Assess pet safety
            is_safe, safety_message = self._assess_pet_safety(
                temp_f, feels_like_f, wind_speed_mph
            )
            
            return {
                "temperature_f": round(temp_f, 1) if temp_f else None,
                "feels_like_f": round(feels_like_f, 1) if feels_like_f else None,
                "humidity": round(humidity) if humidity else None,
                "wind_speed_mph": round(wind_speed_mph, 1),
                "conditions": description,
                "icon": self._get_icon(description),
                "is_pet_safe": is_safe,
                "pet_safety_message": safety_message,
            }
            
        except Exception as e:
            print(f"Error fetching current conditions: {e}")
            return self._default_conditions()
    
    def _map_severity(self, nws_severity: str) -> str:
        """Map NWS severity to our levels."""
        mapping = {
            "Extreme": "critical",
            "Severe": "high",
            "Moderate": "medium",
            "Minor": "low",
            "Unknown": "low",
        }
        return mapping.get(nws_severity, "low")
    
    def _parse_datetime(self, dt_str: str | None) -> datetime | None:
        """Parse ISO datetime string."""
        if not dt_str:
            return None
        try:
            return datetime.fromisoformat(dt_str.replace("Z", "+00:00"))
        except Exception:
            return None
    
    def _c_to_f(self, celsius: float) -> float:
        """Convert Celsius to Fahrenheit."""
        return (celsius * 9 / 5) + 32
    
    def _kmh_to_mph(self, kmh: float) -> float:
        """Convert km/h to mph."""
        return kmh * 0.621371
    
    def _assess_pet_safety(
        self,
        temp_f: float | None,
        feels_like_f: float | None,
        wind_mph: float,
    ) -> tuple[bool, str | None]:
        """
        Assess whether current conditions are safe for pets.
        
        Returns (is_safe, message).
        """
        if temp_f is None:
            return True, None
        
        effective_temp = feels_like_f or temp_f
        
        # Dangerous cold
        if effective_temp < self.COLD_DANGER_F:
            return False, f"DANGER: {effective_temp:.0f}°F is too cold for pets. Limit outdoor time to bathroom breaks only."
        
        # Cold warning
        if effective_temp < self.COLD_WARNING_F:
            return True, f"CAUTION: {effective_temp:.0f}°F - Limit outdoor time for small or short-haired pets."
        
        # Dangerous heat
        if effective_temp > self.HEAT_DANGER_F:
            return False, f"DANGER: {effective_temp:.0f}°F is too hot. Keep pets indoors with water and AC."
        
        # Heat warning
        if effective_temp > self.HEAT_WARNING_F:
            return True, f"CAUTION: {effective_temp:.0f}°F - Avoid hot pavement, provide shade and water."
        
        # High winds
        if wind_mph > 40:
            return True, f"Strong winds ({wind_mph:.0f} mph) may frighten pets. Keep them leashed."
        
        return True, None
    
    def _get_icon(self, description: str) -> str:
        """Map weather description to icon name."""
        desc_lower = description.lower()
        
        if "snow" in desc_lower:
            return "snow"
        if "rain" in desc_lower or "shower" in desc_lower:
            return "rain"
        if "thunder" in desc_lower or "storm" in desc_lower:
            return "thunderstorm"
        if "cloud" in desc_lower or "overcast" in desc_lower:
            return "cloudy"
        if "fog" in desc_lower or "mist" in desc_lower:
            return "fog"
        if "clear" in desc_lower or "sunny" in desc_lower or "fair" in desc_lower:
            return "clear"
        
        return "unknown"
    
    def _default_conditions(self) -> dict:
        """Return default conditions when API fails."""
        return {
            "temperature_f": None,
            "feels_like_f": None,
            "humidity": None,
            "wind_speed_mph": None,
            "conditions": "Unknown",
            "icon": "unknown",
            "is_pet_safe": True,
            "pet_safety_message": "Unable to fetch current conditions",
        }
    
    async def close(self) -> None:
        """Close the HTTP client."""
        await self.client.aclose()
