"""
Petfinder API integration.
Official API - requires free API key from https://www.petfinder.com/developers/
"""

from datetime import datetime
from typing import AsyncIterator
from math import radians, sin, cos, sqrt, atan2

import httpx

from app.core.config import get_settings
from app.data_sources.base import PetDataSource, PetAlertData

settings = get_settings()


class PetfinderAPI(PetDataSource):
    """
    Petfinder API integration for shelter pet listings.
    
    API Docs: https://www.petfinder.com/developers/v2/docs/
    """
    
    BASE_URL = "https://api.petfinder.com/v2"
    AUTH_URL = "https://api.petfinder.com/v2/oauth2/token"
    
    def __init__(self):
        self.client = httpx.AsyncClient(timeout=30.0)
        self._access_token: str | None = None
        self._token_expires: datetime | None = None
    
    @property
    def source_name(self) -> str:
        return "petfinder"
    
    @property
    def is_official_api(self) -> bool:
        return True
    
    async def health_check(self) -> bool:
        """Check if Petfinder API is accessible and credentials work."""
        try:
            await self._ensure_token()
            return self._access_token is not None
        except Exception:
            return False
    
    async def _ensure_token(self) -> None:
        """Ensure we have a valid access token."""
        if self._access_token and self._token_expires:
            if datetime.now() < self._token_expires:
                return
        
        if not settings.petfinder_api_key or not settings.petfinder_api_secret:
            raise ValueError("Petfinder API credentials not configured")
        
        response = await self.client.post(
            self.AUTH_URL,
            data={
                "grant_type": "client_credentials",
                "client_id": settings.petfinder_api_key,
                "client_secret": settings.petfinder_api_secret,
            }
        )
        response.raise_for_status()
        
        data = response.json()
        self._access_token = data["access_token"]
        # Token expires in 3600 seconds, refresh a bit early
        from datetime import timedelta
        self._token_expires = datetime.now() + timedelta(seconds=data["expires_in"] - 300)
    
    async def fetch_alerts(
        self,
        latitude: float | None = None,
        longitude: float | None = None,
        radius_miles: float = 25.0,
        since: datetime | None = None,
    ) -> AsyncIterator[PetAlertData]:
        """
        Fetch adoptable pets from Petfinder.
        
        Note: Petfinder is for shelter/adoptable pets, so these are
        treated as "shelter" type alerts.
        """
        await self._ensure_token()
        
        # Build location parameter
        location = None
        if latitude and longitude:
            location = f"{latitude},{longitude}"
        else:
            # Default to Youngstown
            location = f"{settings.default_lat},{settings.default_lon}"
        
        params = {
            "location": location,
            "distance": int(radius_miles),
            "limit": 100,  # Max per page
            "sort": "recent",
        }
        
        headers = {
            "Authorization": f"Bearer {self._access_token}",
        }
        
        try:
            # Fetch dogs
            params["type"] = "dog"
            async for alert in self._fetch_page(params, headers, latitude, longitude, radius_miles):
                yield alert
            
            # Fetch cats
            params["type"] = "cat"
            async for alert in self._fetch_page(params, headers, latitude, longitude, radius_miles):
                yield alert
                
        except Exception as e:
            print(f"Error fetching from Petfinder: {e}")
    
    async def _fetch_page(
        self,
        params: dict,
        headers: dict,
        center_lat: float | None,
        center_lon: float | None,
        radius_miles: float,
    ) -> AsyncIterator[PetAlertData]:
        """Fetch a page of results and convert to PetAlertData."""
        response = await self.client.get(
            f"{self.BASE_URL}/animals",
            params=params,
            headers=headers,
        )
        response.raise_for_status()
        
        data = response.json()
        animals = data.get("animals", [])
        
        for animal in animals:
            try:
                # Get location from contact address
                contact = animal.get("contact", {})
                address = contact.get("address", {})
                
                # Petfinder doesn't provide exact coordinates
                # Use organization's city/state for now
                city = address.get("city", "")
                state = address.get("state", "")
                postcode = address.get("postcode", "")
                
                # Skip if no location info
                if not city:
                    continue
                
                # Get first photo URL
                photos = animal.get("photos", [])
                image_urls = []
                for photo in photos[:5]:  # Limit to 5 photos
                    if "medium" in photo:
                        image_urls.append(photo["medium"])
                    elif "small" in photo:
                        image_urls.append(photo["small"])
                
                # Build description
                description_parts = []
                if animal.get("description"):
                    description_parts.append(animal["description"])
                if animal.get("age"):
                    description_parts.append(f"Age: {animal['age']}")
                if animal.get("gender"):
                    description_parts.append(f"Gender: {animal['gender']}")
                if animal.get("size"):
                    description_parts.append(f"Size: {animal['size']}")
                
                # Map species
                species = animal.get("type", "").lower()
                if species not in ["dog", "cat", "bird"]:
                    species = "other"
                
                # Get primary breed
                breeds = animal.get("breeds", {})
                breed = breeds.get("primary", "")
                if breeds.get("secondary"):
                    breed = f"{breed} / {breeds['secondary']}"
                
                # Get colors
                colors = animal.get("colors", {})
                color = colors.get("primary", "")
                
                # Size mapping
                size_map = {
                    "Small": "small",
                    "Medium": "medium",
                    "Large": "large",
                    "Extra Large": "large",
                }
                size = size_map.get(animal.get("size", ""), None)
                
                yield PetAlertData(
                    source_id=str(animal["id"]),
                    source_name=self.source_name,
                    source_url=animal.get("url"),
                    alert_type="shelter",
                    species=species,
                    breed=breed if breed else None,
                    color=color if color else None,
                    size=size,
                    name=animal.get("name"),
                    description="\n".join(description_parts) if description_parts else None,
                    latitude=settings.default_lat,  # Use default; Petfinder doesn't give exact coords
                    longitude=settings.default_lon,
                    location_text=f"{city}, {state}" if city else None,
                    city=city if city else None,
                    state=state if state else None,
                    zip_code=postcode if postcode else None,
                    image_urls=image_urls,
                    contact_info=animal.get("url"),  # Link to Petfinder page
                    posted_date=self._parse_date(animal.get("published_at")),
                )
                
            except Exception as e:
                print(f"Error parsing Petfinder animal {animal.get('id')}: {e}")
                continue
    
    def _parse_date(self, date_str: str | None) -> datetime | None:
        """Parse ISO date string."""
        if not date_str:
            return None
        try:
            return datetime.fromisoformat(date_str.replace("Z", "+00:00"))
        except Exception:
            return None
    
    def _haversine_distance(
        self,
        lat1: float,
        lon1: float,
        lat2: float,
        lon2: float,
    ) -> float:
        """Calculate distance between two points in miles."""
        R = 3959  # Earth's radius in miles
        
        lat1, lon1, lat2, lon2 = map(radians, [lat1, lon1, lat2, lon2])
        dlat = lat2 - lat1
        dlon = lon2 - lon1
        
        a = sin(dlat/2)**2 + cos(lat1) * cos(lat2) * sin(dlon/2)**2
        c = 2 * atan2(sqrt(a), sqrt(1-a))
        
        return R * c
    
    async def close(self) -> None:
        """Close the HTTP client."""
        await self.client.aclose()
