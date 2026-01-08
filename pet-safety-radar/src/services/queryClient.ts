/**
 * React Query client configuration.
 */

import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Stale time: how long data is considered fresh
      staleTime: 1000 * 60 * 5, // 5 minutes
      
      // Cache time: how long inactive data stays in cache
      gcTime: 1000 * 60 * 30, // 30 minutes (formerly cacheTime)
      
      // Retry failed requests
      retry: 2,
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
      
      // Refetch on window focus (useful for mobile)
      refetchOnWindowFocus: false,
      
      // Don't refetch on mount if data is fresh
      refetchOnMount: true,
    },
    mutations: {
      retry: 1,
    },
  },
});

// Query keys for consistent cache management
export const queryKeys = {
  // Pet alerts
  petAlerts: {
    all: ['petAlerts'] as const,
    list: (params: { lat: number; lon: number; radius: number }) => 
      ['petAlerts', 'list', params] as const,
    detail: (id: number) => ['petAlerts', 'detail', id] as const,
    live: (params: { lat: number; lon: number; radius: number }) => 
      ['petAlerts', 'live', params] as const,
  },
  
  // Weather
  weather: {
    all: ['weather'] as const,
    current: (lat: number, lon: number) => 
      ['weather', 'current', { lat, lon }] as const,
    alerts: (lat: number, lon: number) => 
      ['weather', 'alerts', { lat, lon }] as const,
  },
  
  // User
  user: {
    all: ['user'] as const,
    me: () => ['user', 'me'] as const,
  },
  
  // Health
  health: {
    all: ['health'] as const,
    sources: () => ['health', 'sources'] as const,
  },
};
