"""
Pet FBI scraper for lost/found pet reports.
https://petfbi.org - Nonprofit lost/found pet database.
"""

from datetime import datetime
from typing import AsyncIterator
import re

import httpx
from bs4 import BeautifulSoup

from app.core.config import get_settings
from app.data_sources.base import PetDataSource, PetAlertData

settings = get_settings()


class PetFBIScraper(PetDataSource):
    """
    Pet FBI website scraper.
    
    Pet FBI is a nonprofit that maintains a lost/found pet database.
    We scrape their search results for the Youngstown area.
    """
    
    BASE_URL = "https://petfbi.org"
    SEARCH_URL = "https://petfbi.org/search.html"
    
    # Youngstown area ZIP codes
    YOUNGSTOWN_ZIPS = [
        "44501", "44502", "44503", "44504", "44505", "44506", "44507",
        "44509", "44510", "44511", "44512", "44514", "44515",  # Youngstown
        "44406", "44429",  # Canfield area
        "44420", "44425", "44430",  # Warren area
        "44481", "44483", "44484", "44485",  # Niles/Girard area
        "44413", "44432", "44445",  # Columbiana County
    ]
    
    def __init__(self):
        self.client = httpx.AsyncClient(
            headers={
                "User-Agent": "PetSafetyRadar/1.0 (pet-reunification-project; learning)",
                "Accept": "text/html,application/xhtml+xml",
            },
            timeout=30.0,
            follow_redirects=True,
        )
        self._last_request: datetime | None = None
        self._min_delay = 5.0  # Seconds between requests (be respectful)
    
    @property
    def source_name(self) -> str:
        return "petfbi"
    
    async def health_check(self) -> bool:
        """Check if Pet FBI is accessible."""
        try:
            response = await self.client.get(self.BASE_URL)
            return response.status_code == 200
        except Exception:
            return False
    
    async def _rate_limit(self) -> None:
        """Enforce rate limiting between requests."""
        import asyncio
        
        if self._last_request:
            elapsed = (datetime.now() - self._last_request).total_seconds()
            if elapsed < self._min_delay:
                await asyncio.sleep(self._min_delay - elapsed)
        
        self._last_request = datetime.now()
    
    async def fetch_alerts(
        self,
        latitude: float | None = None,
        longitude: float | None = None,
        radius_miles: float = 25.0,
        since: datetime | None = None,
    ) -> AsyncIterator[PetAlertData]:
        """
        Fetch lost/found pet reports from Pet FBI.
        
        Searches by ZIP codes in the Youngstown area.
        """
        # Search for lost pets
        async for alert in self._search_pets("lost"):
            yield alert
        
        # Search for found pets
        async for alert in self._search_pets("found"):
            yield alert
    
    async def _search_pets(self, alert_type: str) -> AsyncIterator[PetAlertData]:
        """Search for pets of a specific type (lost/found)."""
        await self._rate_limit()
        
        try:
            # Pet FBI uses a search form; we'll search by state
            params = {
                "state": "OH",
                "type": alert_type,
            }
            
            response = await self.client.get(self.SEARCH_URL, params=params)
            response.raise_for_status()
            
            soup = BeautifulSoup(response.text, "html.parser")
            
            # Find pet listings (adjust selectors based on actual site structure)
            listings = soup.select(".pet-listing, .search-result, .animal-card")
            
            if not listings:
                # Try alternative selectors
                listings = soup.select("div[class*='pet'], div[class*='listing']")
            
            for listing in listings:
                try:
                    alert = self._parse_listing(listing, alert_type)
                    if alert:
                        # Filter to Youngstown area by checking ZIP or city
                        if self._is_youngstown_area(alert):
                            yield alert
                except Exception as e:
                    print(f"Error parsing Pet FBI listing: {e}")
                    continue
                    
        except Exception as e:
            print(f"Error searching Pet FBI for {alert_type}: {e}")
    
    def _parse_listing(self, listing: BeautifulSoup, alert_type: str) -> PetAlertData | None:
        """Parse a single listing into PetAlertData."""
        # Extract data from listing HTML
        # Note: Actual selectors depend on Pet FBI's HTML structure
        
        # Try to find key elements
        title_el = listing.select_one("h2, h3, .title, .name")
        desc_el = listing.select_one("p, .description, .details")
        img_el = listing.select_one("img")
        link_el = listing.select_one("a[href]")
        location_el = listing.select_one(".location, .city, .address")
        
        if not title_el:
            return None
        
        title = title_el.get_text(strip=True)
        description = desc_el.get_text(strip=True) if desc_el else ""
        
        # Try to extract species from title/description
        species = self._detect_species(title + " " + description)
        
        # Extract image URL
        image_urls = []
        if img_el and img_el.get("src"):
            img_url = img_el["src"]
            if not img_url.startswith("http"):
                img_url = f"{self.BASE_URL}{img_url}"
            image_urls.append(img_url)
        
        # Build source URL
        source_url = None
        if link_el and link_el.get("href"):
            href = link_el["href"]
            if not href.startswith("http"):
                source_url = f"{self.BASE_URL}{href}"
            else:
                source_url = href
        
        # Extract location info
        location_text = location_el.get_text(strip=True) if location_el else None
        city, state, zip_code = self._parse_location(location_text)
        
        # Generate a source ID from the URL or title
        source_id = ""
        if source_url:
            # Try to extract ID from URL
            match = re.search(r"/(\d+)", source_url)
            if match:
                source_id = match.group(1)
        if not source_id:
            # Use hash of title + description
            import hashlib
            source_id = hashlib.md5((title + description).encode()).hexdigest()[:12]
        
        return PetAlertData(
            source_id=source_id,
            source_name=self.source_name,
            source_url=source_url,
            alert_type=alert_type,
            species=species,
            breed=self._extract_breed(title + " " + description),
            color=self._extract_color(title + " " + description),
            size=None,
            name=self._extract_name(title),
            description=description if description else None,
            latitude=settings.default_lat,  # Will geocode later
            longitude=settings.default_lon,
            location_text=location_text,
            city=city,
            state=state,
            zip_code=zip_code,
            image_urls=image_urls,
            contact_info=source_url,
        )
    
    def _detect_species(self, text: str) -> str:
        """Detect pet species from text."""
        text_lower = text.lower()
        
        if any(word in text_lower for word in ["dog", "puppy", "canine"]):
            return "dog"
        if any(word in text_lower for word in ["cat", "kitten", "feline"]):
            return "cat"
        if any(word in text_lower for word in ["bird", "parrot", "parakeet"]):
            return "bird"
        
        return "other"
    
    def _extract_breed(self, text: str) -> str | None:
        """Try to extract breed from text."""
        # Common breeds to look for
        breeds = [
            "labrador", "lab", "german shepherd", "golden retriever",
            "bulldog", "poodle", "beagle", "rottweiler", "boxer",
            "husky", "chihuahua", "pitbull", "pit bull", "terrier",
            "siamese", "persian", "maine coon", "tabby", "calico",
        ]
        
        text_lower = text.lower()
        for breed in breeds:
            if breed in text_lower:
                return breed.title()
        
        return None
    
    def _extract_color(self, text: str) -> str | None:
        """Try to extract color from text."""
        colors = [
            "black", "white", "brown", "tan", "gray", "grey",
            "orange", "red", "yellow", "golden", "cream", "spotted",
            "brindle", "merle", "tricolor", "bi-color",
        ]
        
        text_lower = text.lower()
        found_colors = [c for c in colors if c in text_lower]
        
        if found_colors:
            return ", ".join(found_colors[:2])  # Return up to 2 colors
        
        return None
    
    def _extract_name(self, title: str) -> str | None:
        """Try to extract pet name from title."""
        # Common patterns: "Lost Dog: Max", "Max - Lost Dog", "LOST: Max the Dog"
        patterns = [
            r":\s*(\w+)",  # After colon
            r"^(\w+)\s*-",  # Before dash
            r"named\s+(\w+)",  # "named Max"
        ]
        
        for pattern in patterns:
            match = re.search(pattern, title, re.IGNORECASE)
            if match:
                name = match.group(1)
                # Filter out common non-name words
                if name.lower() not in ["lost", "found", "missing", "dog", "cat", "pet"]:
                    return name
        
        return None
    
    def _parse_location(self, location_text: str | None) -> tuple[str | None, str | None, str | None]:
        """Parse location text into city, state, zip."""
        if not location_text:
            return None, None, None
        
        # Try to find ZIP code
        zip_match = re.search(r"\b(\d{5})\b", location_text)
        zip_code = zip_match.group(1) if zip_match else None
        
        # Try to find state
        state = None
        if "OH" in location_text or "Ohio" in location_text:
            state = "OH"
        
        # Try to extract city (before comma or state)
        city_match = re.match(r"([^,]+)", location_text)
        city = city_match.group(1).strip() if city_match else None
        
        return city, state, zip_code
    
    def _is_youngstown_area(self, alert: PetAlertData) -> bool:
        """Check if alert is in Youngstown area."""
        # Check ZIP code
        if alert.zip_code and alert.zip_code in self.YOUNGSTOWN_ZIPS:
            return True
        
        # Check city name
        youngstown_cities = [
            "youngstown", "canfield", "warren", "niles", "girard",
            "boardman", "austintown", "poland", "struthers", "campbell",
            "hubbard", "liberty", "howland", "cortland", "salem",
        ]
        
        if alert.city:
            if alert.city.lower() in youngstown_cities:
                return True
        
        if alert.location_text:
            location_lower = alert.location_text.lower()
            for city in youngstown_cities:
                if city in location_lower:
                    return True
        
        return False
    
    async def close(self) -> None:
        """Close the HTTP client."""
        await self.client.aclose()
