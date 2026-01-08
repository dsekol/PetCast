/**
 * TypeScript types for user-related data.
 */

export interface User {
  id: number;
  email: string;
  home_lat: number | null;
  home_lon: number | null;
  is_active: boolean;
  email_verified: boolean;
  created_at: string;
}

export interface UserCreateRequest {
  email: string;
  password: string;
  home_lat?: number;
  home_lon?: number;
}

export interface UserLoginRequest {
  username: string; // OAuth2 uses 'username' field for email
  password: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface NotificationPreference {
  alert_type: 'lost' | 'found' | 'shelter' | 'sighting';
  radius_miles: number;
  min_severity: 'low' | 'medium' | 'high' | 'critical';
  enabled: boolean;
}

export interface UserLocation {
  latitude: number;
  longitude: number;
  timestamp?: number;
}
