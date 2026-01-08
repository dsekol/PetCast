"""
Pet Safety Radar - FastAPI Backend

Main application entry point.
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.db.database import init_db
from app.data_sources import setup_data_sources
from app.routers import (
    health_router,
    weather_router,
    alerts_router,
    auth_router,
    notifications_router,
)

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifespan handler.
    Runs on startup and shutdown.
    """
    # Startup
    print(f"🐾 Pet Safety Radar starting in {settings.environment} mode...")
    
    # Initialize data sources
    setup_data_sources()
    print("✅ Data sources registered")
    
    # Initialize database (use Alembic migrations in production)
    if settings.debug:
        try:
            await init_db()
            print("✅ Database tables created")
        except Exception as e:
            print(f"⚠️ Database init skipped: {e}")
    
    # Start background scheduler
    from app.services.scheduler import BackgroundScheduler
    try:
        BackgroundScheduler.start()
    except Exception as e:
        print(f"⚠️ Scheduler start failed: {e}")
    
    print("🚀 Application ready!")
    
    yield
    
    # Shutdown
    print("👋 Shutting down...")
    BackgroundScheduler.stop()


# Create FastAPI app
app = FastAPI(
    title="Pet Safety Radar API",
    description="""
    API for the Pet Safety Radar mobile app.
    
    Provides pet alerts, weather conditions, and safety information
    for the Youngstown, OH area.
    
    ## Features
    
    - **Pet Alerts**: Lost, found, and shelter pet listings
    - **Weather**: Current conditions with pet safety assessment
    - **User Accounts**: Registration, authentication, preferences
    - **Notifications**: Push notification registration
    """,
    version="0.1.0",
    lifespan=lifespan,
    docs_url="/api/docs" if settings.debug else None,
    redoc_url="/api/redoc" if settings.debug else None,
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers with /api/v1 prefix
API_PREFIX = "/api/v1"

app.include_router(health_router, prefix=API_PREFIX)
app.include_router(auth_router, prefix=API_PREFIX)
app.include_router(weather_router, prefix=API_PREFIX)
app.include_router(alerts_router, prefix=API_PREFIX)
app.include_router(notifications_router, prefix=API_PREFIX)


# Root endpoint
@app.get("/")
async def root():
    """Root endpoint with API info."""
    return {
        "name": "Pet Safety Radar API",
        "version": "0.1.0",
        "docs": "/api/docs" if settings.debug else "Disabled in production",
        "health": "/api/v1/health",
    }
