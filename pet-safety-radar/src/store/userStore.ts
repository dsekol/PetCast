/**
 * Zustand store for user state management.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User, UserLocation, NotificationPreference } from '../types';

interface UserState {
  // User data
  user: User | null;
  isAuthenticated: boolean;
  
  // Location
  currentLocation: UserLocation | null;
  homeLocation: UserLocation | null;
  
  // Preferences
  notificationPreferences: NotificationPreference[];
  notificationsEnabled: boolean;
  
  // Actions
  setUser: (user: User | null) => void;
  setCurrentLocation: (location: UserLocation | null) => void;
  setHomeLocation: (location: UserLocation | null) => void;
  setNotificationPreferences: (prefs: NotificationPreference[]) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  logout: () => void;
}

export const useUserStore = create<UserState>()(
  persist(
    (set) => ({
      // Initial state
      user: null,
      isAuthenticated: false,
      currentLocation: null,
      homeLocation: null,
      notificationPreferences: [],
      notificationsEnabled: false,
      
      // Actions
      setUser: (user) => set({ 
        user, 
        isAuthenticated: !!user,
      }),
      
      setCurrentLocation: (currentLocation) => set({ currentLocation }),
      
      setHomeLocation: (homeLocation) => set({ homeLocation }),
      
      setNotificationPreferences: (notificationPreferences) => 
        set({ notificationPreferences }),
      
      setNotificationsEnabled: (notificationsEnabled) =>
        set({ notificationsEnabled }),
      
      logout: () => set({
        user: null,
        isAuthenticated: false,
        currentLocation: null,
        // Keep home location and preferences
      }),
    }),
    {
      name: 'user-storage',
      storage: createJSONStorage(() => AsyncStorage),
      // Only persist certain fields
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        homeLocation: state.homeLocation,
        notificationPreferences: state.notificationPreferences,
      }),
    }
  )
);
