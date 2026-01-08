# Pet Safety Radar Developer Flow

> **Last Updated:** January 3, 2026

## Overview

A pet safety app using React Native (TypeScript) for the mobile frontend and FastAPI (Python) for the backend. Provides real-time weather alerts, lost/found pet tracking, and safety scoring for pet owners.

## Architecture

- **Frontend:** React Native Expo SDK 54 (iOS, Android, Web)
- **Backend:** FastAPI with async SQLAlchemy
- **Database:** Supabase PostgreSQL (free tier)
- **Weather Data:** NWS API (free, no key needed)
- **Pet Data:** Pet FBI scraper (free, no key needed)
- **State Management:** Zustand v4.5.2

## Quick Start

### Backend

```bash
cd backend
.\venv\Scripts\activate  # Windows (or source venv/bin/activate on Mac/Linux)
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend

```bash
cd pet-safety-radar
npm install
npx expo start --web
```

### Test Backend API

```powershell
# PowerShell
Invoke-WebRequest -Uri "http://localhost:8000/api/v1/weather/current?lat=41.0998&lon=-80.6495" -UseBasicParsing | Select-Object -ExpandProperty Content

# Or curl
curl http://localhost:8000/api/v1/weather/current?lat=41.0998&lon=-80.6495
```

## API Endpoints

### Weather
- `GET /api/v1/weather/current?lat={lat}&lon={lon}` - Current conditions
- `GET /api/v1/weather/forecast?lat={lat}&lon={lon}` - Forecast
- `GET /api/v1/weather/alerts?lat={lat}&lon={lon}` - Weather alerts
- `GET /api/v1/weather/pet-safety?lat={lat}&lon={lon}` - Pet safety score

### Alerts
- `GET /api/v1/alerts/` - All alerts
- `GET /api/v1/alerts/nearby?lat={lat}&lon={lon}` - Nearby alerts
- `GET /api/v1/alerts/feed?lat={lat}&lon={lon}` - Combined feed

### Auth
- `POST /api/v1/auth/register` - Register
- `POST /api/v1/auth/login` - Login (returns JWT)
- `GET /api/v1/auth/me` - Current user

### Health
- `GET /health` - Health check

## Database Schema (Auto-created)

```
users: id, email, hashed_password, home_lat, home_lon, is_active, created_at
user_preferences: id, user_id, alert_radius_miles, push_enabled
pet_alerts: id, type, species, name, description, lat, lon, severity, source
weather_alerts: id, event, headline, severity, lat, lon, effective, expires
crime_alerts: id, type, description, lat, lon, severity, source
community_reports: id, user_id, category, description, lat, lon, is_verified
```

## Environment Variables (backend/.env)

```env
ENVIRONMENT=development
DEBUG=true
DATABASE_URL=postgresql+asyncpg://user:pass@host:5432/db
JWT_SECRET_KEY=your-secret-key
CORS_ORIGINS=http://localhost:8081,http://localhost:8082,http://localhost:8083
DEFAULT_LAT=41.0998
DEFAULT_LON=-80.6495
```

## Development Progress

### ✅ Phase 1: Initialization - COMPLETE
- FastAPI backend structure
- React Native Expo frontend
- Health check endpoints
- Database connection to Supabase

### ✅ Phase 2: Core Engines - COMPLETE  
- NWS Weather API integration
- Pet FBI scraper
- Background job scheduler

### ✅ Phase 3: App Core - COMPLETE
- Home screen with weather widget
- Alerts feed screen
- Map screen with location
- Settings screen
- Zustand state management
- React Query for API calls

### 🔄 Phase 4: Testing - IN PROGRESS
- Test full stack locally
- Mobile device testing with Expo Go

### 📋 Phase 5: Deployment - TODO
- Deploy backend to Render
- Configure production env vars
- Build mobile apps with EAS

## Known Issues & Fixes

| Issue | Solution |
|-------|----------|
| Zustand v5 `import.meta` error | Downgrade to v4.5.2: `npm install zustand@4.5.2` |
| Expo caching stale API URL | Use `__DEV__` check in `config.ts` to hardcode localhost |
| CORS errors | Add frontend port to `CORS_ORIGINS` in `backend/.env` |
| IPv6 database connection fails | Use Supabase pooler connection (port 5432, not 6543) |
| Port 8081 in use | Expo auto-picks next port; add it to CORS_ORIGINS |

## Costs

| Service | Cost |
|---------|------|
| Supabase PostgreSQL | Free (500MB, 2 projects) |
| Render hosting | Free (750 hrs/month, sleeps after 15min) |
| NWS Weather API | Free (US Government) |
| Pet FBI | Free (web scraping) |
| Firebase Push | Free |
| **Total** | **$0/month** |

App store fees (optional): Google Play $25 one-time, Apple $99/year
