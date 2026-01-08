/**
 * Hook for managing user location.
 */

import { useState, useEffect, useCallback } from 'react';
import * as Location from 'expo-location';
import { useUserStore } from '../store';
import { DEFAULT_LOCATION } from '../constants';
import type { UserLocation } from '../types';

interface UseLocationResult {
  location: UserLocation | null;
  error: string | null;
  isLoading: boolean;
  requestPermission: () => Promise<boolean>;
  refreshLocation: () => Promise<void>;
}

export function useLocation(): UseLocationResult {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  
  const currentLocation = useUserStore((state) => state.currentLocation);
  const setCurrentLocation = useUserStore((state) => state.setCurrentLocation);
  
  const requestPermission = useCallback(async (): Promise<boolean> => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      
      if (status !== 'granted') {
        setError('Location permission denied');
        return false;
      }
      
      setError(null);
      return true;
    } catch (err) {
      setError('Failed to request location permission');
      return false;
    }
  }, []);
  
  const refreshLocation = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    setError(null);
    
    try {
      // Check permission first
      const { status } = await Location.getForegroundPermissionsAsync();
      
      if (status !== 'granted') {
        // Use default location if permission not granted
        setCurrentLocation({
          latitude: DEFAULT_LOCATION.latitude,
          longitude: DEFAULT_LOCATION.longitude,
          timestamp: Date.now(),
        });
        setError('Using default location (permission not granted)');
        return;
      }
      
      // Get current position
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      
      setCurrentLocation({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        timestamp: position.timestamp,
      });
    } catch (err) {
      setError('Failed to get location');
      // Fall back to default
      setCurrentLocation({
        latitude: DEFAULT_LOCATION.latitude,
        longitude: DEFAULT_LOCATION.longitude,
        timestamp: Date.now(),
      });
    } finally {
      setIsLoading(false);
    }
  }, [setCurrentLocation]);
  
  // Get initial location on mount
  useEffect(() => {
    if (!currentLocation) {
      refreshLocation();
    }
  }, [currentLocation, refreshLocation]);
  
  return {
    location: currentLocation,
    error,
    isLoading,
    requestPermission,
    refreshLocation,
  };
}

/**
 * Watch location changes continuously.
 */
export function useWatchLocation(enabled: boolean = true) {
  const setCurrentLocation = useUserStore((state) => state.setCurrentLocation);
  const [error, setError] = useState<string | null>(null);
  
  useEffect(() => {
    if (!enabled) return;
    
    let subscription: Location.LocationSubscription | null = null;
    
    const startWatching = async () => {
      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        
        if (status !== 'granted') {
          return;
        }
        
        subscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            timeInterval: 30000, // Update every 30 seconds
            distanceInterval: 100, // Or when moved 100 meters
          },
          (location) => {
            setCurrentLocation({
              latitude: location.coords.latitude,
              longitude: location.coords.longitude,
              timestamp: location.timestamp,
            });
          }
        );
      } catch (err) {
        setError('Failed to watch location');
      }
    };
    
    startWatching();
    
    return () => {
      if (subscription) {
        subscription.remove();
      }
    };
  }, [enabled, setCurrentLocation]);
  
  return { error };
}
