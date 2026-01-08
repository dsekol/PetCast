/**
 * Hook for fetching weather data.
 */

import { useQuery } from '@tanstack/react-query';
import { apiClient, queryKeys } from '../services';
import { useUserStore } from '../store';
import { DEFAULT_LOCATION } from '../constants';
import type { WeatherCurrent, WeatherAlert } from '../types';

interface UseWeatherOptions {
  lat?: number;
  lon?: number;
  enabled?: boolean;
}

/**
 * Fetch current weather conditions with pet safety assessment.
 */
export function useCurrentWeather(options: UseWeatherOptions = {}) {
  const currentLocation = useUserStore((state) => state.currentLocation);
  const homeLocation = useUserStore((state) => state.homeLocation);
  
  const lat = options.lat 
    ?? currentLocation?.latitude 
    ?? homeLocation?.latitude 
    ?? DEFAULT_LOCATION.latitude;
  const lon = options.lon 
    ?? currentLocation?.longitude 
    ?? homeLocation?.longitude 
    ?? DEFAULT_LOCATION.longitude;
  
  return useQuery({
    queryKey: queryKeys.weather.current(lat, lon),
    queryFn: () => apiClient.get<WeatherCurrent>('/weather/current', { lat, lon }),
    enabled: options.enabled !== false,
    staleTime: 1000 * 60 * 10, // 10 minutes
    refetchInterval: 1000 * 60 * 15, // Refetch every 15 minutes
  });
}

/**
 * Fetch active weather alerts.
 */
export function useWeatherAlerts(options: UseWeatherOptions = {}) {
  const currentLocation = useUserStore((state) => state.currentLocation);
  const homeLocation = useUserStore((state) => state.homeLocation);
  
  const lat = options.lat 
    ?? currentLocation?.latitude 
    ?? homeLocation?.latitude 
    ?? DEFAULT_LOCATION.latitude;
  const lon = options.lon 
    ?? currentLocation?.longitude 
    ?? homeLocation?.longitude 
    ?? DEFAULT_LOCATION.longitude;
  
  return useQuery({
    queryKey: queryKeys.weather.alerts(lat, lon),
    queryFn: () => apiClient.get<WeatherAlert[]>('/weather/alerts', { lat, lon }),
    enabled: options.enabled !== false,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}
