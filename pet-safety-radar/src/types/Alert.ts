/**
 * TypeScript types for pet alerts.
 */

export type AlertType = 'lost' | 'found' | 'shelter' | 'sighting';
export type PetSpecies = 'dog' | 'cat' | 'bird' | 'other';
export type AlertSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface PetAlert {
  id: number;
  source_id: string;
  source_name: string;
  source_url: string | null;
  
  alert_type: AlertType;
  severity: AlertSeverity;
  is_active: boolean;
  
  species: PetSpecies;
  breed: string | null;
  color: string | null;
  size: string | null;
  name: string | null;
  description: string | null;
  
  latitude: number;
  longitude: number;
  location_text: string | null;
  city: string | null;
  state: string | null;
  zip_code: string | null;
  
  image_urls: string[] | null;
  contact_info: string | null;
  
  first_seen: string; // ISO datetime
  last_verified: string;
  
  // Computed fields (from API)
  distance_miles?: number;
}

export interface PetAlertListResponse {
  alerts: PetAlert[];
  total: number;
  page: number;
  page_size: number;
  has_more: boolean;
}

export interface CrimeAlert {
  id: number;
  source_id: string;
  source_name: string;
  source_url: string | null;
  
  crime_type: string;
  pet_relevance: string | null;
  severity_score: number;
  description: string | null;
  
  latitude: number;
  longitude: number;
  address_block: string | null;
  city: string | null;
  
  incident_date: string | null;
  reported_date: string;
}

export interface WeatherAlert {
  id: number;
  nws_id: string;
  event_type: string;
  severity: AlertSeverity | null;
  
  headline: string;
  description: string | null;
  instruction: string | null;
  area_desc: string | null;
  
  onset: string | null;
  expires: string | null;
}

export interface WeatherCurrent {
  temperature_f: number | null;
  feels_like_f: number | null;
  humidity: number | null;
  wind_speed_mph: number | null;
  conditions: string;
  icon: string;
  is_pet_safe: boolean;
  pet_safety_message: string | null;
}
