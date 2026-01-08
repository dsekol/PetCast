/**
 * Application configuration and constants.
 */

import Constants from 'expo-constants';

// Get API URL from app.json extra or fallback
const getApiUrl = (): string => {
  // DEVELOPMENT: Hardcode localhost for local testing
  // TODO: For production, use Constants.expoConfig?.extra?.apiUrl
  if (__DEV__) {
    return 'http://localhost:8000/api/v1';
  }
  
  // Production URL from EAS config
  const configuredUrl = Constants.expoConfig?.extra?.apiUrl;
  if (configuredUrl) return configuredUrl;
  
  return 'http://localhost:8000/api/v1';
};

// API Configuration
export const API_CONFIG = {
  BASE_URL: getApiUrl(),
  TIMEOUT: 30000, // 30 seconds
  
  // Retry configuration
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000,
};

// Youngstown, OH coordinates (center point)
export const DEFAULT_LOCATION = {
  latitude: 41.0998,
  longitude: -80.6495,
  latitudeDelta: 0.5,  // Zoom level for map
  longitudeDelta: 0.5,
};

// Default search radius in miles
export const DEFAULT_RADIUS_MILES = 25;

// Map configuration
export const MAP_CONFIG = {
  DEFAULT_ZOOM: 10,
  MIN_ZOOM: 5,
  MAX_ZOOM: 18,
  CLUSTER_RADIUS: 50, // pixels
};

// Alert types with colors
export const ALERT_TYPES = {
  lost: {
    label: 'Lost',
    color: '#EF4444', // red
    icon: 'search',
  },
  found: {
    label: 'Found',
    color: '#22C55E', // green
    icon: 'check-circle',
  },
  shelter: {
    label: 'Shelter',
    color: '#3B82F6', // blue
    icon: 'home',
  },
  sighting: {
    label: 'Sighting',
    color: '#F59E0B', // amber
    icon: 'eye',
  },
};

// Pet species with icons
export const PET_SPECIES = {
  dog: {
    label: 'Dog',
    icon: '🐕',
  },
  cat: {
    label: 'Cat',
    icon: '🐈',
  },
  bird: {
    label: 'Bird',
    icon: '🐦',
  },
  other: {
    label: 'Other',
    icon: '🐾',
  },
};

// Weather safety thresholds (Fahrenheit)
export const WEATHER_THRESHOLDS = {
  COLD_DANGER: 20,
  COLD_WARNING: 32,
  HEAT_WARNING: 85,
  HEAT_DANGER: 95,
};

// Storage keys for AsyncStorage/SecureStore
export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
  USER_DATA: 'user_data',
  HOME_LOCATION: 'home_location',
  NOTIFICATION_PREFS: 'notification_prefs',
  ONBOARDING_COMPLETE: 'onboarding_complete',
};

// Feature flags
export const FEATURES = {
  CRIME_DATA: false,      // Enable when crime layer is ready
  COMMUNITY_REPORTS: false, // Enable when moderation is ready
  PUSH_NOTIFICATIONS: true,
};
