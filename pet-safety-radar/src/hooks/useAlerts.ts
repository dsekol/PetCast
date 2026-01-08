/**
 * Hook for fetching pet alerts with React Query.
 */

import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { apiClient, queryKeys } from '../services';
import { useUserStore } from '../store';
import { DEFAULT_LOCATION, DEFAULT_RADIUS_MILES } from '../constants';
import type { PetAlertListResponse, PetAlert, AlertType, PetSpecies } from '../types';

interface UseAlertsOptions {
  lat?: number;
  lon?: number;
  radius?: number;
  alertType?: AlertType;
  species?: PetSpecies;
  enabled?: boolean;
}

/**
 * Fetch paginated pet alerts.
 */
export function useAlerts(options: UseAlertsOptions = {}) {
  const currentLocation = useUserStore((state) => state.currentLocation);
  const homeLocation = useUserStore((state) => state.homeLocation);
  
  // Use provided location, or current, or home, or default
  const lat = options.lat 
    ?? currentLocation?.latitude 
    ?? homeLocation?.latitude 
    ?? DEFAULT_LOCATION.latitude;
  const lon = options.lon 
    ?? currentLocation?.longitude 
    ?? homeLocation?.longitude 
    ?? DEFAULT_LOCATION.longitude;
  const radius = options.radius ?? DEFAULT_RADIUS_MILES;
  
  return useInfiniteQuery({
    queryKey: queryKeys.petAlerts.list({ lat, lon, radius }),
    queryFn: async ({ pageParam = 1 }) => {
      const params: Record<string, string | number> = {
        lat,
        lon,
        radius,
        page: pageParam,
        page_size: 20,
      };
      
      if (options.alertType) {
        params.alert_type = options.alertType;
      }
      if (options.species) {
        params.species = options.species;
      }
      
      return apiClient.get<PetAlertListResponse>('/alerts/pets', params);
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      if (lastPage.has_more) {
        return lastPage.page + 1;
      }
      return undefined;
    },
    enabled: options.enabled !== false,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

/**
 * Fetch a single pet alert by ID.
 */
export function useAlert(alertId: number | null) {
  return useQuery({
    queryKey: queryKeys.petAlerts.detail(alertId!),
    queryFn: () => apiClient.get<PetAlert>(`/alerts/pets/${alertId}`),
    enabled: alertId !== null,
  });
}

/**
 * Fetch live alerts directly from data sources (slower, but fresh).
 */
export function useLiveAlerts(options: UseAlertsOptions = {}) {
  const currentLocation = useUserStore((state) => state.currentLocation);
  
  const lat = options.lat ?? currentLocation?.latitude ?? DEFAULT_LOCATION.latitude;
  const lon = options.lon ?? currentLocation?.longitude ?? DEFAULT_LOCATION.longitude;
  const radius = options.radius ?? DEFAULT_RADIUS_MILES;
  
  return useQuery({
    queryKey: queryKeys.petAlerts.live({ lat, lon, radius }),
    queryFn: () => apiClient.get<PetAlert[]>('/alerts/pets/live', { lat, lon, radius }),
    enabled: options.enabled !== false,
    staleTime: 1000 * 60 * 15, // 15 minutes (live data is expensive)
  });
}
