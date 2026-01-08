"""
Pet alerts endpoints for lost, found, and shelter pets.
"""

from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.db.database import get_db
from app.db.models import PetAlert as PetAlertModel, AlertType as AlertTypeModel, PetSpecies as PetSpeciesModel
from app.db.schemas import PetAlertResponse, PetAlertListResponse, AlertType, PetSpecies
from app.data_sources import registry

router = APIRouter(prefix="/alerts", tags=["Alerts"])
settings = get_settings()


@router.get("/pets", response_model=PetAlertListResponse)
async def get_pet_alerts(
    lat: float = Query(default=None, ge=-90, le=90, description="Center latitude"),
    lon: float = Query(default=None, ge=-180, le=180, description="Center longitude"),
    radius: float = Query(default=25.0, ge=1, le=100, description="Radius in miles"),
    alert_type: AlertType | None = Query(default=None, description="Filter by alert type"),
    species: PetSpecies | None = Query(default=None, description="Filter by species"),
    page: int = Query(default=1, ge=1, description="Page number"),
    page_size: int = Query(default=20, ge=1, le=100, description="Items per page"),
    db: AsyncSession = Depends(get_db),
) -> PetAlertListResponse:
    """
    Get pet alerts within a radius of the specified location.
    
    Fetches from database (previously scraped/synced data).
    """
    latitude = lat if lat is not None else settings.default_lat
    longitude = lon if lon is not None else settings.default_lon
    
    # Build query
    query = select(PetAlertModel).where(PetAlertModel.is_active == True)
    
    # Filter by type if specified
    if alert_type:
        query = query.where(PetAlertModel.alert_type == AlertTypeModel(alert_type.value))
    
    # Filter by species if specified
    if species:
        query = query.where(PetAlertModel.species == PetSpeciesModel(species.value))
    
    # Simple bounding box filter (approximate, for performance)
    # 1 degree latitude ≈ 69 miles
    lat_delta = radius / 69.0
    # 1 degree longitude varies by latitude
    lon_delta = radius / (69.0 * abs(cos_deg(latitude)))
    
    query = query.where(
        PetAlertModel.latitude.between(latitude - lat_delta, latitude + lat_delta),
        PetAlertModel.longitude.between(longitude - lon_delta, longitude + lon_delta),
    )
    
    # Order by most recent
    query = query.order_by(PetAlertModel.first_seen.desc())
    
    # Get total count
    count_query = select(func.count()).select_from(query.subquery())
    total_result = await db.execute(count_query)
    total = total_result.scalar() or 0
    
    # Paginate
    offset = (page - 1) * page_size
    query = query.offset(offset).limit(page_size)
    
    result = await db.execute(query)
    alerts = result.scalars().all()
    
    return PetAlertListResponse(
        alerts=[PetAlertResponse.model_validate(a) for a in alerts],
        total=total,
        page=page,
        page_size=page_size,
        has_more=(offset + len(alerts)) < total,
    )


@router.get("/pets/live")
async def get_live_pet_alerts(
    lat: float = Query(default=None, ge=-90, le=90, description="Center latitude"),
    lon: float = Query(default=None, ge=-180, le=180, description="Center longitude"),
    radius: float = Query(default=25.0, ge=1, le=100, description="Radius in miles"),
) -> list[dict]:
    """
    Fetch live pet alerts directly from data sources.
    
    Use this for real-time data; prefer /pets for cached data.
    Note: This may be slower as it queries external sources.
    """
    from app.services import AlertService
    return await AlertService.fetch_live_alerts(lat, lon, radius)


@router.get("/feed")
async def get_unified_feed(
    lat: float = Query(default=None, ge=-90, le=90, description="Center latitude"),
    lon: float = Query(default=None, ge=-180, le=180, description="Center longitude"),
    radius: float = Query(default=25.0, ge=1, le=100, description="Radius in miles"),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """
    Get unified alert feed with weather and pet alerts.
    
    Returns all alert types in a single response for the dashboard.
    """
    from app.services import AlertService
    return await AlertService.get_unified_feed(
        latitude=lat,
        longitude=lon,
        radius_miles=radius,
        db=db,
    )


@router.get("/stats")
async def get_alert_stats(
    lat: float = Query(default=None, ge=-90, le=90, description="Center latitude"),
    lon: float = Query(default=None, ge=-180, le=180, description="Center longitude"),
    radius: float = Query(default=25.0, ge=1, le=100, description="Radius in miles"),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Get statistics about alerts in the area."""
    from app.services import AlertService
    return await AlertService.get_alert_stats(db, lat, lon, radius)


@router.get("/pets/{alert_id}", response_model=PetAlertResponse)
async def get_pet_alert(
    alert_id: int,
    db: AsyncSession = Depends(get_db),
) -> PetAlertResponse:
    """Get a single pet alert by ID."""
    from fastapi import HTTPException
    
    result = await db.execute(
        select(PetAlertModel).where(PetAlertModel.id == alert_id)
    )
    alert = result.scalar_one_or_none()
    
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    
    return PetAlertResponse.model_validate(alert)


def cos_deg(degrees: float) -> float:
    """Cosine of degrees."""
    import math
    return math.cos(math.radians(degrees))
