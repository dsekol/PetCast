"""
Pet service - handles pet-specific logic and data synchronization.
"""

from datetime import datetime, timedelta
from typing import AsyncIterator

from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.db.models import PetAlert as PetAlertModel, AlertType, PetSpecies
from app.db.schemas import PetAlertCreate, PetAlertResponse
from app.data_sources import registry
from app.data_sources.base import PetAlertData

settings = get_settings()


class PetService:
    """
    Service for pet-related operations.
    
    Handles data sync from sources, deduplication, and enrichment.
    """
    
    @classmethod
    async def sync_from_sources(
        cls,
        db: AsyncSession,
        latitude: float | None = None,
        longitude: float | None = None,
        radius_miles: float = 50.0,
    ) -> dict:
        """
        Sync pet alerts from all data sources to database.
        
        This should be called periodically (e.g., every hour).
        
        Returns:
            Dict with sync statistics
        """
        lat = latitude if latitude is not None else settings.default_lat
        lon = longitude if longitude is not None else settings.default_lon
        
        stats = {
            "sources_checked": 0,
            "new_alerts": 0,
            "updated_alerts": 0,
            "errors": [],
            "started_at": datetime.now().isoformat(),
        }
        
        for source in registry.get_pet_sources():
            stats["sources_checked"] += 1
            
            try:
                async for alert_data in source.fetch_alerts(lat, lon, radius_miles):
                    result = await cls._upsert_alert(db, alert_data)
                    if result == "created":
                        stats["new_alerts"] += 1
                    elif result == "updated":
                        stats["updated_alerts"] += 1
            except Exception as e:
                stats["errors"].append({
                    "source": source.source_name,
                    "error": str(e),
                })
        
        await db.commit()
        stats["completed_at"] = datetime.now().isoformat()
        
        return stats
    
    @classmethod
    async def _upsert_alert(
        cls,
        db: AsyncSession,
        alert_data: PetAlertData,
    ) -> str:
        """
        Insert or update a pet alert.
        
        Uses source_id + source_name as unique identifier.
        
        Returns:
            "created", "updated", or "unchanged"
        """
        # Check if alert exists
        query = select(PetAlertModel).where(
            and_(
                PetAlertModel.source_id == alert_data.source_id,
                PetAlertModel.source_name == alert_data.source_name,
            )
        )
        result = await db.execute(query)
        existing = result.scalar_one_or_none()
        
        if existing:
            # Update last_verified timestamp
            existing.last_verified = datetime.now()
            
            # Update fields if changed
            changed = False
            for field in ["description", "image_urls", "contact_info"]:
                new_value = getattr(alert_data, field, None)
                if new_value and new_value != getattr(existing, field):
                    setattr(existing, field, new_value)
                    changed = True
            
            return "updated" if changed else "unchanged"
        
        # Create new alert
        new_alert = PetAlertModel(
            source_id=alert_data.source_id,
            source_name=alert_data.source_name,
            source_url=alert_data.source_url,
            alert_type=AlertType(alert_data.alert_type),
            species=PetSpecies(alert_data.species),
            breed=alert_data.breed,
            color=alert_data.color,
            size=alert_data.size,
            name=alert_data.name,
            description=alert_data.description,
            latitude=alert_data.latitude,
            longitude=alert_data.longitude,
            location_text=alert_data.location_text,
            city=alert_data.city,
            state=alert_data.state,
            zip_code=alert_data.zip_code,
            image_urls=alert_data.image_urls,
            contact_info=alert_data.contact_info,
            first_seen=datetime.now(),
            last_verified=datetime.now(),
            is_active=True,
        )
        
        db.add(new_alert)
        return "created"
    
    @classmethod
    async def mark_stale_alerts(
        cls,
        db: AsyncSession,
        stale_days: int = 30,
    ) -> int:
        """
        Mark alerts as inactive if not verified recently.
        
        Returns count of alerts marked inactive.
        """
        cutoff = datetime.now() - timedelta(days=stale_days)
        
        query = (
            select(PetAlertModel)
            .where(PetAlertModel.is_active == True)
            .where(PetAlertModel.last_verified < cutoff)
        )
        
        result = await db.execute(query)
        stale_alerts = result.scalars().all()
        
        for alert in stale_alerts:
            alert.is_active = False
        
        await db.commit()
        return len(stale_alerts)
    
    @classmethod
    async def search_pets(
        cls,
        db: AsyncSession,
        species: str | None = None,
        breed: str | None = None,
        color: str | None = None,
        alert_type: str | None = None,
        limit: int = 50,
    ) -> list[PetAlertResponse]:
        """
        Search pet alerts by attributes.
        
        Useful for matching found pets with lost reports.
        """
        query = select(PetAlertModel).where(PetAlertModel.is_active == True)
        
        if species:
            query = query.where(PetAlertModel.species == PetSpecies(species))
        
        if breed:
            query = query.where(PetAlertModel.breed.ilike(f"%{breed}%"))
        
        if color:
            query = query.where(PetAlertModel.color.ilike(f"%{color}%"))
        
        if alert_type:
            query = query.where(PetAlertModel.alert_type == AlertType(alert_type))
        
        query = query.order_by(PetAlertModel.first_seen.desc()).limit(limit)
        
        result = await db.execute(query)
        alerts = result.scalars().all()
        
        return [PetAlertResponse.model_validate(a) for a in alerts]
    
    @classmethod
    async def find_potential_matches(
        cls,
        db: AsyncSession,
        alert_id: int,
        radius_miles: float = 10.0,
    ) -> list[dict]:
        """
        Find potential matches for a lost/found pet.
        
        Matches lost pets with found reports and vice versa.
        """
        from math import radians, cos
        
        # Get the source alert
        query = select(PetAlertModel).where(PetAlertModel.id == alert_id)
        result = await db.execute(query)
        source_alert = result.scalar_one_or_none()
        
        if not source_alert:
            return []
        
        # Determine what type to match against
        if source_alert.alert_type == AlertType.lost:
            match_types = [AlertType.found, AlertType.sighting]
        elif source_alert.alert_type == AlertType.found:
            match_types = [AlertType.lost]
        else:
            return []
        
        # Bounding box
        lat_delta = radius_miles / 69.0
        lon_delta = radius_miles / (69.0 * abs(cos(radians(source_alert.latitude))))
        
        # Find potential matches
        match_query = (
            select(PetAlertModel)
            .where(PetAlertModel.is_active == True)
            .where(PetAlertModel.alert_type.in_(match_types))
            .where(PetAlertModel.species == source_alert.species)
            .where(
                PetAlertModel.latitude.between(
                    source_alert.latitude - lat_delta,
                    source_alert.latitude + lat_delta
                )
            )
            .where(
                PetAlertModel.longitude.between(
                    source_alert.longitude - lon_delta,
                    source_alert.longitude + lon_delta
                )
            )
            .limit(20)
        )
        
        result = await db.execute(match_query)
        candidates = result.scalars().all()
        
        # Score matches
        matches = []
        for candidate in candidates:
            score = cls._calculate_match_score(source_alert, candidate)
            if score > 0.3:  # Minimum threshold
                matches.append({
                    "alert": PetAlertResponse.model_validate(candidate),
                    "match_score": round(score, 2),
                    "match_reasons": cls._get_match_reasons(source_alert, candidate),
                })
        
        # Sort by score
        matches.sort(key=lambda m: m["match_score"], reverse=True)
        return matches[:10]
    
    @staticmethod
    def _calculate_match_score(source: PetAlertModel, candidate: PetAlertModel) -> float:
        """Calculate similarity score between two alerts."""
        score = 0.0
        
        # Same species is required (already filtered)
        score += 0.3
        
        # Breed match
        if source.breed and candidate.breed:
            if source.breed.lower() == candidate.breed.lower():
                score += 0.3
            elif source.breed.lower() in candidate.breed.lower() or \
                 candidate.breed.lower() in source.breed.lower():
                score += 0.15
        
        # Color match
        if source.color and candidate.color:
            source_colors = set(source.color.lower().split())
            candidate_colors = set(candidate.color.lower().split())
            if source_colors & candidate_colors:
                score += 0.2
        
        # Size match
        if source.size and candidate.size:
            if source.size == candidate.size:
                score += 0.1
        
        # Time proximity (alerts close in time more likely to match)
        if source.first_seen and candidate.first_seen:
            days_apart = abs((source.first_seen - candidate.first_seen).days)
            if days_apart <= 7:
                score += 0.1
        
        return min(score, 1.0)
    
    @staticmethod
    def _get_match_reasons(source: PetAlertModel, candidate: PetAlertModel) -> list[str]:
        """Get human-readable reasons for match."""
        reasons = []
        
        reasons.append(f"Same species: {source.species.value}")
        
        if source.breed and candidate.breed:
            if source.breed.lower() == candidate.breed.lower():
                reasons.append(f"Same breed: {source.breed}")
        
        if source.color and candidate.color:
            source_colors = set(source.color.lower().split())
            candidate_colors = set(candidate.color.lower().split())
            overlap = source_colors & candidate_colors
            if overlap:
                reasons.append(f"Matching colors: {', '.join(overlap)}")
        
        if source.size and candidate.size and source.size == candidate.size:
            reasons.append(f"Same size: {source.size}")
        
        return reasons
