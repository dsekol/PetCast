"""
Notification endpoints for push notification management.
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel

from app.core.config import get_settings
from app.db.database import get_db
from app.services.notification_service import (
    NotificationService,
    NotificationPayload,
    AlertNotifier,
)

router = APIRouter(prefix="/notifications", tags=["Notifications"])
settings = get_settings()


class DeviceRegistration(BaseModel):
    """Device token registration request."""
    token: str
    platform: str  # "ios" or "android"
    topics: list[str] = []  # Topics to subscribe to


class TopicSubscription(BaseModel):
    """Topic subscription request."""
    token: str
    topic: str


class TestNotification(BaseModel):
    """Test notification request."""
    token: str
    title: str
    body: str


@router.post("/register")
async def register_device(
    registration: DeviceRegistration,
    db: AsyncSession = Depends(get_db),
) -> dict:
    """
    Register a device for push notifications.
    
    Optionally subscribe to topics during registration.
    """
    # Subscribe to default topics
    default_topics = ["weather_alerts", "daily_digest"]
    all_topics = list(set(default_topics + registration.topics))
    
    subscribed = []
    for topic in all_topics:
        success = await NotificationService.subscribe_to_topic(
            registration.token, 
            topic
        )
        if success:
            subscribed.append(topic)
    
    return {
        "success": True,
        "token": registration.token[:20] + "...",  # Truncate for privacy
        "platform": registration.platform,
        "subscribed_topics": subscribed,
    }


@router.post("/subscribe")
async def subscribe_to_topic(subscription: TopicSubscription) -> dict:
    """Subscribe device to a notification topic."""
    
    valid_topics = [
        "weather_alerts",
        "pet_alerts_lost",
        "pet_alerts_found", 
        "pet_alerts_sighting",
        "daily_digest",
    ]
    
    if subscription.topic not in valid_topics:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid topic. Valid topics: {valid_topics}"
        )
    
    success = await NotificationService.subscribe_to_topic(
        subscription.token,
        subscription.topic,
    )
    
    return {"success": success, "topic": subscription.topic}


@router.post("/unsubscribe")
async def unsubscribe_from_topic(subscription: TopicSubscription) -> dict:
    """Unsubscribe device from a notification topic."""
    
    success = await NotificationService.unsubscribe_from_topic(
        subscription.token,
        subscription.topic,
    )
    
    return {"success": success, "topic": subscription.topic}


@router.post("/test")
async def send_test_notification(test: TestNotification) -> dict:
    """
    Send a test notification to verify setup.
    
    Only available in debug mode.
    """
    if not settings.debug:
        raise HTTPException(status_code=403, detail="Only available in debug mode")
    
    payload = NotificationPayload(
        title=test.title,
        body=test.body,
        data={"type": "test"},
    )
    
    result = await NotificationService.send_to_token(test.token, payload)
    return result


@router.get("/topics")
async def list_available_topics() -> dict:
    """List all available notification topics."""
    
    return {
        "topics": [
            {
                "id": "weather_alerts",
                "name": "Weather Alerts",
                "description": "Severe weather warnings that may affect pet safety",
            },
            {
                "id": "pet_alerts_lost",
                "name": "Lost Pet Alerts",
                "description": "New lost pet reports in your area",
            },
            {
                "id": "pet_alerts_found",
                "name": "Found Pet Alerts", 
                "description": "New found pet reports in your area",
            },
            {
                "id": "pet_alerts_sighting",
                "name": "Pet Sightings",
                "description": "Pet sighting reports in your area",
            },
            {
                "id": "daily_digest",
                "name": "Daily Digest",
                "description": "Daily morning pet safety forecast",
            },
        ]
    }
