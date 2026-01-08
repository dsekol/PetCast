"""
Notification service - handles push notifications via Firebase and APNs.
"""

from datetime import datetime, timedelta
from typing import Optional
import json

from pydantic import BaseModel

from app.core.config import get_settings

settings = get_settings()


class NotificationPayload(BaseModel):
    """Push notification payload."""
    title: str
    body: str
    data: dict = {}
    badge: int | None = None
    sound: str = "default"
    priority: str = "high"  # "high" or "normal"
    topic: str | None = None  # For topic-based notifications


class NotificationService:
    """
    Service for sending push notifications.
    
    Supports both FCM (Android) and APNs (iOS) via Firebase.
    """
    
    _fcm_client = None
    
    @classmethod
    def _get_fcm_client(cls):
        """Get or initialize Firebase Admin SDK client."""
        if cls._fcm_client is None:
            try:
                import firebase_admin
                from firebase_admin import credentials, messaging
                
                if not firebase_admin._apps:
                    # Initialize with service account
                    if settings.firebase_credentials_path:
                        cred = credentials.Certificate(settings.firebase_credentials_path)
                        firebase_admin.initialize_app(cred)
                    else:
                        # Try default credentials (for Cloud Run, etc.)
                        firebase_admin.initialize_app()
                
                cls._fcm_client = messaging
            except ImportError:
                print("⚠️ firebase-admin not installed. Push notifications disabled.")
                return None
            except Exception as e:
                print(f"⚠️ Firebase initialization failed: {e}")
                return None
        
        return cls._fcm_client
    
    @classmethod
    async def send_to_token(
        cls,
        token: str,
        payload: NotificationPayload,
    ) -> dict:
        """
        Send notification to a specific device token.
        
        Args:
            token: FCM device token
            payload: Notification content
            
        Returns:
            Dict with success status and message_id or error
        """
        messaging = cls._get_fcm_client()
        
        if not messaging:
            return {"success": False, "error": "FCM not configured"}
        
        try:
            message = messaging.Message(
                notification=messaging.Notification(
                    title=payload.title,
                    body=payload.body,
                ),
                data={k: str(v) for k, v in payload.data.items()},
                token=token,
                android=messaging.AndroidConfig(
                    priority=payload.priority,
                    notification=messaging.AndroidNotification(
                        sound=payload.sound,
                        default_sound=True,
                        notification_priority="PRIORITY_HIGH" if payload.priority == "high" else "PRIORITY_DEFAULT",
                    ),
                ),
                apns=messaging.APNSConfig(
                    payload=messaging.APNSPayload(
                        aps=messaging.Aps(
                            sound=payload.sound,
                            badge=payload.badge,
                        ),
                    ),
                ),
            )
            
            response = messaging.send(message)
            return {"success": True, "message_id": response}
            
        except Exception as e:
            return {"success": False, "error": str(e)}
    
    @classmethod
    async def send_to_topic(
        cls,
        topic: str,
        payload: NotificationPayload,
    ) -> dict:
        """
        Send notification to all subscribers of a topic.
        
        Topics: "weather_alerts", "pet_alerts_lost", "pet_alerts_found", etc.
        """
        messaging = cls._get_fcm_client()
        
        if not messaging:
            return {"success": False, "error": "FCM not configured"}
        
        try:
            message = messaging.Message(
                notification=messaging.Notification(
                    title=payload.title,
                    body=payload.body,
                ),
                data={k: str(v) for k, v in payload.data.items()},
                topic=topic,
            )
            
            response = messaging.send(message)
            return {"success": True, "message_id": response}
            
        except Exception as e:
            return {"success": False, "error": str(e)}
    
    @classmethod
    async def send_to_tokens(
        cls,
        tokens: list[str],
        payload: NotificationPayload,
    ) -> dict:
        """
        Send notification to multiple device tokens.
        
        More efficient than sending individually.
        """
        messaging = cls._get_fcm_client()
        
        if not messaging:
            return {"success": False, "error": "FCM not configured"}
        
        if not tokens:
            return {"success": True, "sent": 0}
        
        try:
            message = messaging.MulticastMessage(
                notification=messaging.Notification(
                    title=payload.title,
                    body=payload.body,
                ),
                data={k: str(v) for k, v in payload.data.items()},
                tokens=tokens,
            )
            
            response = messaging.send_multicast(message)
            
            return {
                "success": True,
                "sent": response.success_count,
                "failed": response.failure_count,
            }
            
        except Exception as e:
            return {"success": False, "error": str(e)}
    
    @classmethod
    async def subscribe_to_topic(cls, token: str, topic: str) -> bool:
        """Subscribe a device to a topic."""
        messaging = cls._get_fcm_client()
        
        if not messaging:
            return False
        
        try:
            messaging.subscribe_to_topic([token], topic)
            return True
        except Exception:
            return False
    
    @classmethod
    async def unsubscribe_from_topic(cls, token: str, topic: str) -> bool:
        """Unsubscribe a device from a topic."""
        messaging = cls._get_fcm_client()
        
        if not messaging:
            return False
        
        try:
            messaging.unsubscribe_from_topic([token], topic)
            return True
        except Exception:
            return False


class AlertNotifier:
    """
    Higher-level service for sending pet safety alerts.
    """
    
    @classmethod
    async def notify_weather_alert(
        cls,
        headline: str,
        severity: str,
        event_type: str,
        area: str,
    ) -> dict:
        """Send weather alert notification to subscribers."""
        
        # Determine urgency
        is_severe = severity in ("Extreme", "Severe")
        
        payload = NotificationPayload(
            title=f"⚠️ {event_type}" if is_severe else f"Weather Alert: {event_type}",
            body=headline[:200],  # Truncate for notification
            data={
                "type": "weather_alert",
                "event_type": event_type,
                "severity": severity,
                "area": area,
            },
            priority="high" if is_severe else "normal",
        )
        
        return await NotificationService.send_to_topic("weather_alerts", payload)
    
    @classmethod
    async def notify_new_pet_alert(
        cls,
        alert_type: str,  # "lost", "found", "sighting"
        species: str,
        breed: str | None,
        location: str,
        alert_id: int,
    ) -> dict:
        """Send pet alert notification."""
        
        species_emoji = {"dog": "🐕", "cat": "🐈", "bird": "🐦"}.get(species, "🐾")
        
        if alert_type == "lost":
            title = f"{species_emoji} Lost {species.title()} Reported"
            topic = "pet_alerts_lost"
        elif alert_type == "found":
            title = f"{species_emoji} {species.title()} Found!"
            topic = "pet_alerts_found"
        else:
            title = f"{species_emoji} {species.title()} Sighting"
            topic = "pet_alerts_sighting"
        
        breed_text = breed or f"Unknown {species}"
        
        payload = NotificationPayload(
            title=title,
            body=f"{breed_text} near {location}",
            data={
                "type": "pet_alert",
                "alert_type": alert_type,
                "alert_id": str(alert_id),
                "species": species,
            },
        )
        
        return await NotificationService.send_to_topic(topic, payload)
    
    @classmethod
    async def notify_potential_match(
        cls,
        user_token: str,
        lost_pet_name: str | None,
        match_type: str,  # "found" or "sighting"
        location: str,
        match_score: float,
        alert_id: int,
    ) -> dict:
        """Send notification about a potential match for a lost pet."""
        
        pet_name = lost_pet_name or "your pet"
        
        payload = NotificationPayload(
            title=f"🔔 Potential Match for {pet_name}!",
            body=f"A {match_type} report ({int(match_score * 100)}% match) was posted near {location}",
            data={
                "type": "match_alert",
                "alert_id": str(alert_id),
                "match_score": str(match_score),
            },
            priority="high",
        )
        
        return await NotificationService.send_to_token(user_token, payload)
    
    @classmethod
    async def notify_safety_warning(
        cls,
        user_token: str,
        message: str,
        temperature: float | None = None,
    ) -> dict:
        """Send pet safety warning (e.g., extreme temps)."""
        
        payload = NotificationPayload(
            title="🐾 Pet Safety Warning",
            body=message,
            data={
                "type": "safety_warning",
                "temperature": str(temperature) if temperature else "",
            },
        )
        
        return await NotificationService.send_to_token(user_token, payload)
