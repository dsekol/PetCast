"""
Health check router for monitoring and status.
"""

from datetime import datetime, timezone

from fastapi import APIRouter

from app.core.config import get_settings
from app.db.schemas import HealthResponse
from app.data_sources import registry

router = APIRouter(prefix="/health", tags=["Health"])
settings = get_settings()


@router.get("", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    """
    Basic health check endpoint.
    Returns application status and environment.
    """
    return HealthResponse(
        status="healthy",
        environment=settings.environment,
        timestamp=datetime.now(timezone.utc),
        version="0.1.0",
    )


@router.get("/sources")
async def check_data_sources() -> dict:
    """
    Check health of all registered data sources.
    Useful for monitoring scraper/API connectivity.
    """
    source_health = await registry.check_all_health()
    
    all_healthy = all(source_health.values())
    
    return {
        "status": "healthy" if all_healthy else "degraded",
        "sources": source_health,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
