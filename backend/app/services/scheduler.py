"""
Background scheduler for periodic tasks.
"""

import asyncio
from datetime import datetime, timedelta
from typing import Callable, Awaitable

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger
from apscheduler.triggers.cron import CronTrigger

from app.core.config import get_settings

settings = get_settings()


class BackgroundScheduler:
    """
    Manages background tasks for the application.
    
    Tasks include:
    - Syncing pet alerts from data sources
    - Checking for weather alerts
    - Cleaning up stale data
    - Sending scheduled notifications
    """
    
    _scheduler: AsyncIOScheduler | None = None
    _is_running: bool = False
    
    @classmethod
    def get_scheduler(cls) -> AsyncIOScheduler:
        """Get or create the scheduler instance."""
        if cls._scheduler is None:
            cls._scheduler = AsyncIOScheduler(
                timezone="America/New_York",  # Youngstown timezone
                job_defaults={
                    "coalesce": True,  # Combine missed runs
                    "max_instances": 1,  # Only one instance per job
                    "misfire_grace_time": 60,  # Allow 60s grace period
                },
            )
        return cls._scheduler
    
    @classmethod
    def start(cls) -> None:
        """Start the scheduler with all registered jobs."""
        scheduler = cls.get_scheduler()
        
        if cls._is_running:
            print("⚠️ Scheduler already running")
            return
        
        # Register all jobs
        cls._register_jobs(scheduler)
        
        # Start
        scheduler.start()
        cls._is_running = True
        print("✅ Background scheduler started")
    
    @classmethod
    def stop(cls) -> None:
        """Stop the scheduler gracefully."""
        if cls._scheduler and cls._is_running:
            cls._scheduler.shutdown(wait=True)
            cls._is_running = False
            print("✅ Background scheduler stopped")
    
    @classmethod
    def _register_jobs(cls, scheduler: AsyncIOScheduler) -> None:
        """Register all background jobs."""
        
        # Sync pet alerts every 30 minutes
        scheduler.add_job(
            cls._sync_pet_alerts_job,
            trigger=IntervalTrigger(minutes=30),
            id="sync_pet_alerts",
            name="Sync pet alerts from data sources",
            replace_existing=True,
        )
        
        # Check weather alerts every 10 minutes
        scheduler.add_job(
            cls._check_weather_alerts_job,
            trigger=IntervalTrigger(minutes=10),
            id="check_weather_alerts",
            name="Check for new weather alerts",
            replace_existing=True,
        )
        
        # Clean up stale alerts daily at 3 AM
        scheduler.add_job(
            cls._cleanup_stale_alerts_job,
            trigger=CronTrigger(hour=3, minute=0),
            id="cleanup_stale_alerts",
            name="Clean up stale alerts",
            replace_existing=True,
        )
        
        # Send daily safety digest at 7 AM
        scheduler.add_job(
            cls._send_daily_digest_job,
            trigger=CronTrigger(hour=7, minute=0),
            id="daily_digest",
            name="Send daily safety digest",
            replace_existing=True,
        )
        
        print(f"📋 Registered {len(scheduler.get_jobs())} background jobs")
    
    @classmethod
    async def _sync_pet_alerts_job(cls) -> None:
        """Sync pet alerts from all data sources."""
        print(f"🔄 [{datetime.now()}] Starting pet alerts sync...")
        
        try:
            from app.db.database import async_session
            from app.services import PetService
            
            async with async_session() as db:
                stats = await PetService.sync_from_sources(
                    db,
                    latitude=settings.default_lat,
                    longitude=settings.default_lon,
                    radius_miles=50.0,
                )
                
                print(f"✅ Pet alerts sync complete: {stats['new_alerts']} new, {stats['updated_alerts']} updated")
                
                # Send notifications for new alerts
                if stats['new_alerts'] > 0:
                    await cls._notify_new_alerts(db)
                    
        except Exception as e:
            print(f"❌ Pet alerts sync failed: {e}")
    
    @classmethod
    async def _check_weather_alerts_job(cls) -> None:
        """Check for new weather alerts and notify subscribers."""
        print(f"🌤️ [{datetime.now()}] Checking weather alerts...")
        
        try:
            from app.services import WeatherService
            from app.services.notification_service import AlertNotifier
            
            alerts = await WeatherService.get_weather_alerts(
                settings.default_lat,
                settings.default_lon,
            )
            
            # Check for severe alerts
            severe_alerts = [a for a in alerts if a.severity in ("Extreme", "Severe")]
            
            if severe_alerts:
                for alert in severe_alerts:
                    await AlertNotifier.notify_weather_alert(
                        headline=alert.headline,
                        severity=alert.severity,
                        event_type=alert.event_type,
                        area=alert.area_desc or "Youngstown area",
                    )
                print(f"⚠️ Sent {len(severe_alerts)} weather alert notifications")
            else:
                print(f"✅ No severe weather alerts")
                
        except Exception as e:
            print(f"❌ Weather alert check failed: {e}")
    
    @classmethod
    async def _cleanup_stale_alerts_job(cls) -> None:
        """Mark old alerts as inactive."""
        print(f"🧹 [{datetime.now()}] Cleaning up stale alerts...")
        
        try:
            from app.db.database import async_session
            from app.services import PetService
            
            async with async_session() as db:
                count = await PetService.mark_stale_alerts(db, stale_days=30)
                print(f"✅ Marked {count} alerts as inactive")
                
        except Exception as e:
            print(f"❌ Cleanup failed: {e}")
    
    @classmethod
    async def _send_daily_digest_job(cls) -> None:
        """Send daily digest to subscribed users."""
        print(f"📨 [{datetime.now()}] Sending daily digest...")
        
        try:
            from app.services import WeatherService
            from app.services.notification_service import NotificationService, NotificationPayload
            
            # Get today's conditions
            recommendation = await WeatherService.get_pet_outdoor_recommendation(
                settings.default_lat,
                settings.default_lon,
            )
            
            # Create digest message
            if recommendation["can_go_outside"]:
                title = "🐾 Good Morning! Today's Pet Forecast"
                body = f"{recommendation['recommendation']} Safe outdoor time: {recommendation['duration_minutes']} min"
            else:
                title = "⚠️ Pet Safety Alert for Today"
                body = recommendation['recommendation']
            
            payload = NotificationPayload(
                title=title,
                body=body,
                data={"type": "daily_digest"},
            )
            
            await NotificationService.send_to_topic("daily_digest", payload)
            print("✅ Daily digest sent")
            
        except Exception as e:
            print(f"❌ Daily digest failed: {e}")
    
    @classmethod
    async def _notify_new_alerts(cls, db) -> None:
        """Send notifications for new pet alerts."""
        from app.services.notification_service import AlertNotifier
        from app.db.models import PetAlert as PetAlertModel
        from sqlalchemy import select
        
        # Get alerts from last 30 minutes
        cutoff = datetime.now() - timedelta(minutes=30)
        
        query = (
            select(PetAlertModel)
            .where(PetAlertModel.first_seen >= cutoff)
            .where(PetAlertModel.is_active == True)
        )
        
        result = await db.execute(query)
        new_alerts = result.scalars().all()
        
        for alert in new_alerts:
            await AlertNotifier.notify_new_pet_alert(
                alert_type=alert.alert_type.value,
                species=alert.species.value,
                breed=alert.breed,
                location=alert.location_text or alert.city or "Youngstown area",
                alert_id=alert.id,
            )
    
    @classmethod
    def run_job_now(cls, job_id: str) -> bool:
        """Manually trigger a job to run immediately."""
        scheduler = cls.get_scheduler()
        
        job = scheduler.get_job(job_id)
        if job:
            job.modify(next_run_time=datetime.now())
            return True
        return False
