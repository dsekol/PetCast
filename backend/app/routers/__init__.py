"""Routers module initialization."""

from app.routers.health import router as health_router
from app.routers.weather import router as weather_router
from app.routers.alerts import router as alerts_router
from app.routers.auth import router as auth_router
from app.routers.notifications import router as notifications_router

__all__ = [
    "health_router",
    "weather_router",
    "alerts_router",
    "auth_router",
    "notifications_router",
]
