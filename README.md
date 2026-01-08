# 🐾 PetCast

**Pet Safety Radar** - Real-time pet alerts and weather safety for pet owners.

> **Last Updated:** January 3, 2026

PetCast helps pet owners stay informed about:
- 🔍 Lost and found pets in their area
- 🌦️ Weather conditions affecting pet safety
- 🚨 Weather alerts and warnings
- 📍 Location-based pet safety scores

## 📊 Development Progress

### ✅ Completed
- [x] Project structure setup (FastAPI backend + React Native Expo frontend)
- [x] Mobile app GUI working (Home, Alerts, Map, Settings screens)
- [x] Weather widget and safety score components
- [x] Navigation with bottom tabs
- [x] Zustand state management (v4.5.2)
- [x] API client with axios + React Query
- [x] Docker Compose configuration
- [x] Backend API server running locally (FastAPI on port 8000)
- [x] Database connected to Supabase (PostgreSQL with pooler for IPv4)
- [x] All database tables auto-created (users, alerts, weather_alerts, etc.)
- [x] NWS Weather API integration verified working
- [x] Frontend-to-backend connectivity (API URL + CORS configured)
- [x] Background job scheduler running

### 🔄 In Progress
- [ ] Test full stack with real weather/pet data in browser
- [ ] Build and test on mobile device with Expo Go

### 📋 TODO
- [ ] Deploy backend to Render (free)
- [ ] Configure production DATABASE_URL for Render
- [ ] Build mobile app with EAS
- [ ] Submit to app stores

> **Note:** PetFinder API was decommissioned Dec 2, 2025. We now use **Pet FBI** (petfbi.org) for lost/found pets - no API key needed!

## 💰 100% Free Deployment Stack

| Component | Service | Free Tier Limits |
|-----------|---------|------------------|
| **Backend API** | [Render](https://render.com) | 750 hrs/month, sleeps after 15min inactivity |
| **Database** | [Supabase](https://supabase.com) | 500MB, 2 projects |
| **Mobile Builds** | [EAS Build](https://expo.dev) | 30 builds/month |
| **Weather API** | [NWS](https://weather.gov/documentation/services-web-api) | Unlimited (US Gov) |
| **Pet Data** | [Pet FBI](https://petfbi.org) | Free (scraper) |

**Total Cost: $0/month** (within free tier limits)

> **Note:** App Store submission requires $99/yr (Apple) and $25 one-time (Google), but you can test on your own devices for free using Expo Go.

## 🏗️ Project Structure

```
PetCast/
├── backend/                 # FastAPI Python backend
│   ├── app/
│   │   ├── core/           # Config, security
│   │   ├── data_sources/   # NWS, PetFinder, PetFBI integrations
│   │   ├── db/             # Database models, schemas
│   │   ├── routers/        # API endpoints
│   │   └── services/       # Business logic
│   ├── Dockerfile
│   └── requirements.txt
│
├── pet-safety-radar/        # React Native Expo app
│   ├── src/
│   │   ├── components/     # UI components
│   │   ├── hooks/          # Custom React hooks
│   │   ├── navigation/     # App navigation
│   │   ├── screens/        # Screen components
│   │   ├── services/       # API clients
│   │   ├── store/          # Zustand state
│   │   └── types/          # TypeScript types
│   ├── app.json
│   └── eas.json
│
└── docker-compose.yml       # Local development setup
```

## 🚀 Quick Start

### Prerequisites

- **Python 3.11+** (backend)
- **Node.js 18+** (mobile app)
- **Docker** (optional, for database)
- **Expo CLI** (`npm install -g expo-cli`)

### Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv
.\venv\Scripts\activate  # Windows
# or: source venv/bin/activate  # Linux/Mac

# Install dependencies
pip install -r requirements.txt

# Configure environment
# Copy .env.example to .env and set:
#   DATABASE_URL=postgresql+asyncpg://user:pass@host:5432/db
#   JWT_SECRET_KEY=your-secret-key
#   CORS_ORIGINS=http://localhost:8081,http://localhost:8082,http://localhost:8083

# Start server
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Mobile App Setup

```bash
cd pet-safety-radar

# Install dependencies
npm install

# Start Expo development server (web)
npx expo start --web

# For mobile testing:
# Press 'a' for Android emulator
# Press 'i' for iOS simulator
# Or scan QR code with Expo Go app on your phone
```

> **Tip:** Frontend runs on port 8081 by default. If that's busy, Expo will pick another port (8082, 8083, etc). Make sure your backend's `CORS_ORIGINS` includes that port!

### Docker Development (Full Stack)

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f backend

# Stop services
docker-compose down
```

## 📡 API Endpoints

### Health & Status
- `GET /health` - Health check
- `GET /` - API info

### Weather
- `GET /weather/current` - Current conditions
- `GET /weather/forecast` - Weather forecast
- `GET /weather/alerts` - Active weather alerts
- `GET /weather/pet-safety` - Pet safety assessment

### Alerts
- `GET /alerts/` - All pet alerts
- `GET /alerts/nearby` - Nearby alerts (with lat/lon)
- `GET /alerts/feed` - Combined pet + weather alerts
- `GET /alerts/{id}` - Single alert details

### Authentication
- `POST /auth/register` - Create account
- `POST /auth/login` - Login (JWT)
- `GET /auth/me` - Current user

### Notifications
- `POST /notifications/register` - Register device
- `POST /notifications/subscribe` - Subscribe to topic
- `POST /notifications/unsubscribe` - Unsubscribe
- `GET /notifications/topics` - Available topics

## 🔑 Environment Variables

### Backend (.env)

| Variable | Description | Required |
|----------|-------------|----------|
| `DATABASE_URL` | PostgreSQL connection string (async) | Yes |
| `JWT_SECRET_KEY` | JWT signing key | Yes |
| `CORS_ORIGINS` | Comma-separated allowed origins | Yes |
| `DEFAULT_LAT` | Default location latitude | No (default: 41.0998 Youngstown) |
| `DEFAULT_LON` | Default location longitude | No (default: -80.6495) |

> **Note:** Weather uses free NWS API (no key). Pet data uses Pet FBI scraper (no key).

### Mobile App

Configure in `app.json` under `extra`:
- `apiUrl` - Backend API URL
- `eas.projectId` - EAS project ID

## 🛠️ Development

### Backend Development

```bash
# Run tests
pytest

# Format code
black app/
isort app/

# Type checking
mypy app/
```

### Mobile Development

```bash
# Run linter
npm run lint

# Type check
npx tsc --noEmit

# Run tests
npm test
```

## 📦 Deployment

### Backend (Render/Railway)

1. Connect your GitHub repository
2. Set environment variables
3. Deploy with Dockerfile

**Render:**
- Create new Web Service
- Connect repo, select backend folder
- Set `DATABASE_URL` from Render PostgreSQL

**Railway:**
```bash
railway init
railway link
railway up
```

### Database (Supabase/Neon)

**Supabase:**
1. Create project at supabase.com
2. Get connection string from Settings > Database
3. Use `postgresql+asyncpg://...` format

**Neon:**
1. Create project at neon.tech
2. Get connection string (add `?sslmode=require`)

### Mobile App (EAS Build)

```bash
# Install EAS CLI
npm install -g eas-cli

# Login to Expo
eas login

# Configure project
eas build:configure

# Build for development
eas build --profile development --platform all

# Build for production
eas build --profile production --platform all

# Submit to stores
eas submit --platform ios
eas submit --platform android
```

## 🔔 Push Notifications Setup

### Firebase (Android)

1. Create Firebase project
2. Add Android app with package `com.petcast.app`
3. Download `google-services.json` to mobile app root
4. Download service account JSON for backend

### APNs (iOS)

1. Enable Push Notifications in Apple Developer Portal
2. Create APNs key or certificate
3. Upload to Firebase or configure directly

## 📋 Features Roadmap

- [x] Weather data from NWS
- [x] Pet alerts aggregation
- [x] Push notifications (setup)
- [x] Background sync (setup)
- [x] Mobile app GUI
- [ ] Backend deployment
- [ ] Lost pet reporting
- [ ] Pet profile management
- [ ] Social sharing
- [ ] Premium features

## 🚀 Free Deployment Guide

### Step 1: Database (Supabase - Free)

1. Go to [supabase.com](https://supabase.com) and create account
2. Create new project (choose region closest to you)
3. Go to **Settings > Database** 
4. Copy the connection string (use "URI" format)
5. Replace password placeholder with your DB password
6. Format: `postgresql+asyncpg://postgres:[PASSWORD]@db.[PROJECT].supabase.co:5432/postgres`

### Step 2: Backend (Render - Free)

1. Go to [render.com](https://render.com) and connect GitHub
2. Click **New > Web Service**
3. Connect your PetCast repo
4. Settings:
   - **Root Directory:** `backend`
   - **Runtime:** Docker
   - **Instance Type:** Free
5. Add environment variables:
   - `DATABASE_URL` = (from Supabase)
   - `SECRET_KEY` = (generate random string)
6. Deploy!

### Step 3: Update Mobile App

Update `pet-safety-radar/app.json`:
```json
"extra": {
  "apiUrl": "https://your-app.onrender.com/api/v1"
}
```

### Step 4: Test on Phone (Free)

1. Install **Expo Go** on your phone
2. Run `npx expo start` in pet-safety-radar folder
3. Scan QR code with your phone

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing`)
5. Open Pull Request

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

---

Built with ❤️ for pet owners everywhere 🐕 🐈
