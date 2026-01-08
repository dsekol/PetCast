/**
 * Zustand store for alerts state management.
 */

import { create } from 'zustand';
import type { PetAlert, AlertType, PetSpecies } from '../types';

interface AlertFilters {
  alertTypes: AlertType[];
  species: PetSpecies[];
  radiusMiles: number;
}

interface AlertState {
  // Cached alerts for offline access
  cachedAlerts: PetAlert[];
  lastFetchedAt: number | null;
  
  // Filter state
  filters: AlertFilters;
  
  // Map state
  selectedAlertId: number | null;
  mapRegion: {
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
  } | null;
  
  // Actions
  setCachedAlerts: (alerts: PetAlert[]) => void;
  addAlerts: (alerts: PetAlert[]) => void;
  setFilters: (filters: Partial<AlertFilters>) => void;
  resetFilters: () => void;
  setSelectedAlert: (id: number | null) => void;
  setMapRegion: (region: AlertState['mapRegion']) => void;
}

const DEFAULT_FILTERS: AlertFilters = {
  alertTypes: ['lost', 'found', 'shelter', 'sighting'],
  species: ['dog', 'cat', 'bird', 'other'],
  radiusMiles: 25,
};

export const useAlertStore = create<AlertState>()((set, get) => ({
  // Initial state
  cachedAlerts: [],
  lastFetchedAt: null,
  filters: DEFAULT_FILTERS,
  selectedAlertId: null,
  mapRegion: null,
  
  // Actions
  setCachedAlerts: (alerts) => set({ 
    cachedAlerts: alerts,
    lastFetchedAt: Date.now(),
  }),
  
  addAlerts: (alerts) => {
    const existing = get().cachedAlerts;
    const existingIds = new Set(existing.map(a => a.id));
    const newAlerts = alerts.filter(a => !existingIds.has(a.id));
    
    set({
      cachedAlerts: [...existing, ...newAlerts],
      lastFetchedAt: Date.now(),
    });
  },
  
  setFilters: (newFilters) => set((state) => ({
    filters: { ...state.filters, ...newFilters },
  })),
  
  resetFilters: () => set({ filters: DEFAULT_FILTERS }),
  
  setSelectedAlert: (selectedAlertId) => set({ selectedAlertId }),
  
  setMapRegion: (mapRegion) => set({ mapRegion }),
}));

// Selector for filtered alerts
export const useFilteredAlerts = () => {
  const alerts = useAlertStore((state) => state.cachedAlerts);
  const filters = useAlertStore((state) => state.filters);
  
  return alerts.filter((alert) => {
    // Filter by alert type
    if (!filters.alertTypes.includes(alert.alert_type)) {
      return false;
    }
    
    // Filter by species
    if (!filters.species.includes(alert.species)) {
      return false;
    }
    
    return true;
  });
};
