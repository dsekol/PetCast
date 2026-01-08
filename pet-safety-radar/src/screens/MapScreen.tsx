/**
 * Map Screen - Interactive map with pet alert markers.
 */

import React, { useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Platform,
  ScrollView,
} from 'react-native';

import { useAlerts, useLocation } from '../hooks';
import { useAlertStore } from '../store';
import { colors, DEFAULT_LOCATION, ALERT_TYPES, PET_SPECIES } from '../constants';
import type { PetAlert } from '../types';

const { width, height } = Dimensions.get('window');
const ASPECT_RATIO = width / height;
const LATITUDE_DELTA = 0.3;
const LONGITUDE_DELTA = LATITUDE_DELTA * ASPECT_RATIO;

// Conditionally import MapView only on native
let MapView: any = null;
let Marker: any = null;
let PROVIDER_GOOGLE: any = null;

if (Platform.OS !== 'web') {
  const Maps = require('react-native-maps');
  MapView = Maps.default;
  Marker = Maps.Marker;
  PROVIDER_GOOGLE = Maps.PROVIDER_GOOGLE;
}

export default function MapScreen() {
  const mapRef = useRef<any>(null);
  const { location } = useLocation();
  const filters = useAlertStore((state) => state.filters);
  const selectedAlertId = useAlertStore((state) => state.selectedAlertId);
  const setSelectedAlert = useAlertStore((state) => state.setSelectedAlert);
  
  const { data } = useAlerts();
  
  // Flatten and filter alerts
  const alerts = useMemo(() => {
    if (!data?.pages) return [];
    return data.pages
      .flatMap((page) => page.alerts)
      .filter((alert) => {
        if (!filters.alertTypes.includes(alert.alert_type)) return false;
        if (!filters.species.includes(alert.species)) return false;
        return true;
      });
  }, [data, filters]);
  
  const selectedAlert = useMemo(() => {
    if (!selectedAlertId) return null;
    return alerts.find((a) => a.id === selectedAlertId) || null;
  }, [alerts, selectedAlertId]);
  
  const initialRegion = {
    latitude: location?.latitude ?? DEFAULT_LOCATION.latitude,
    longitude: location?.longitude ?? DEFAULT_LOCATION.longitude,
    latitudeDelta: LATITUDE_DELTA,
    longitudeDelta: LONGITUDE_DELTA,
  };
  
  const handleMarkerPress = useCallback((alert: PetAlert) => {
    setSelectedAlert(alert.id);
  }, [setSelectedAlert]);
  
  const handleMapPress = useCallback(() => {
    setSelectedAlert(null);
  }, [setSelectedAlert]);
  
  const centerOnUser = useCallback(() => {
    if (location && mapRef.current) {
      mapRef.current.animateToRegion({
        latitude: location.latitude,
        longitude: location.longitude,
        latitudeDelta: 0.1,
        longitudeDelta: 0.1 * ASPECT_RATIO,
      });
    }
  }, [location]);
  
  // Web fallback - show list view instead of map
  if (Platform.OS === 'web') {
    return (
      <View style={styles.container}>
        <View style={styles.webHeader}>
          <Text style={styles.webTitle}>🗺️ Pet Alerts Map</Text>
          <Text style={styles.webSubtitle}>
            Map view available on mobile. Showing {alerts.length} alerts as list.
          </Text>
        </View>
        
        <View style={styles.legend}>
          {Object.entries(ALERT_TYPES).map(([type, config]) => (
            <View key={type} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: config.color }]} />
              <Text style={styles.legendText}>{config.label}</Text>
            </View>
          ))}
        </View>
        
        <ScrollView style={styles.webList}>
          {alerts.length === 0 ? (
            <Text style={styles.emptyText}>No alerts in your area</Text>
          ) : (
            alerts.map((alert) => {
              const alertConfig = ALERT_TYPES[alert.alert_type];
              const speciesConfig = PET_SPECIES[alert.species];
              
              return (
                <TouchableOpacity
                  key={`${alert.source_name}-${alert.id}`}
                  style={styles.webAlertItem}
                  onPress={() => handleMarkerPress(alert)}
                >
                  <View style={[styles.webAlertDot, { backgroundColor: alertConfig.color }]} />
                  <View style={styles.webAlertContent}>
                    <Text style={styles.webAlertTitle}>
                      {speciesConfig.icon} {alert.name || speciesConfig.label}
                    </Text>
                    <Text style={styles.webAlertSubtitle}>
                      {alertConfig.label} • {alert.location_text || alert.city || 'Youngstown area'}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      </View>
    );
  }
  
  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        initialRegion={initialRegion}
        showsUserLocation
        showsMyLocationButton={false}
        onPress={handleMapPress}
      >
        {alerts.map((alert) => {
          const alertConfig = ALERT_TYPES[alert.alert_type];
          const speciesConfig = PET_SPECIES[alert.species];
          
          return (
            <Marker
              key={`${alert.source_name}-${alert.id}`}
              coordinate={{
                latitude: alert.latitude,
                longitude: alert.longitude,
              }}
              onPress={() => handleMarkerPress(alert)}
              pinColor={alertConfig.color}
            >
              {/* Custom marker view */}
              <View style={[styles.markerContainer, { backgroundColor: alertConfig.color }]}>
                <Text style={styles.markerEmoji}>{speciesConfig.icon}</Text>
              </View>
            </Marker>
          );
        })}
      </MapView>
      
      {/* Map Controls */}
      <View style={styles.controls}>
        <TouchableOpacity style={styles.controlButton} onPress={centerOnUser}>
          <Text style={styles.controlIcon}>📍</Text>
        </TouchableOpacity>
      </View>
      
      {/* Legend */}
      <View style={styles.legend}>
        {Object.entries(ALERT_TYPES).map(([type, config]) => (
          <View key={type} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: config.color }]} />
            <Text style={styles.legendText}>{config.label}</Text>
          </View>
        ))}
      </View>
      
      {/* Selected Alert Card */}
      {selectedAlert && (
        <View style={styles.alertCard}>
          <View style={styles.alertCardHeader}>
            <Text style={styles.alertCardTitle}>
              {selectedAlert.name || `${PET_SPECIES[selectedAlert.species].label}`}
            </Text>
            <TouchableOpacity onPress={() => setSelectedAlert(null)}>
              <Text style={styles.closeButton}>✕</Text>
            </TouchableOpacity>
          </View>
          
          <View style={[
            styles.alertTypeBadge,
            { backgroundColor: ALERT_TYPES[selectedAlert.alert_type].color }
          ]}>
            <Text style={styles.alertTypeBadgeText}>
              {ALERT_TYPES[selectedAlert.alert_type].label}
            </Text>
          </View>
          
          <Text style={styles.alertCardDetails}>
            {[selectedAlert.breed, selectedAlert.color].filter(Boolean).join(' • ') || 'No details'}
          </Text>
          
          <Text style={styles.alertCardLocation}>
            📍 {selectedAlert.location_text || selectedAlert.city || 'Youngstown area'}
          </Text>
          
          {selectedAlert.description && (
            <Text style={styles.alertCardDescription} numberOfLines={2}>
              {selectedAlert.description}
            </Text>
          )}
          
          <TouchableOpacity style={styles.viewButton}>
            <Text style={styles.viewButtonText}>View Details</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    width: '100%',
    height: '100%',
  },
  markerContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'white',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 3,
  },
  markerEmoji: {
    fontSize: 18,
  },
  controls: {
    position: 'absolute',
    top: 60,
    right: 16,
  },
  controlButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  controlIcon: {
    fontSize: 20,
  },
  legend: {
    position: 'absolute',
    top: 60,
    left: 16,
    backgroundColor: colors.background,
    borderRadius: 8,
    padding: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 2,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 6,
  },
  legendText: {
    fontSize: 11,
    color: colors.text.secondary,
  },
  alertCard: {
    position: 'absolute',
    bottom: 30,
    left: 16,
    right: 16,
    backgroundColor: colors.background,
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  alertCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  alertCardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text.primary,
  },
  closeButton: {
    fontSize: 20,
    color: colors.text.muted,
    padding: 4,
  },
  alertTypeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 8,
  },
  alertTypeBadgeText: {
    color: colors.text.inverse,
    fontSize: 12,
    fontWeight: '600',
  },
  alertCardDetails: {
    fontSize: 14,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  alertCardLocation: {
    fontSize: 13,
    color: colors.text.muted,
    marginBottom: 8,
  },
  alertCardDescription: {
    fontSize: 14,
    color: colors.text.secondary,
    marginBottom: 12,
  },
  viewButton: {
    backgroundColor: colors.primary[500],
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  viewButtonText: {
    color: colors.text.inverse,
    fontWeight: '600',
    fontSize: 14,
  },
  // Web-specific styles
  webHeader: {
    padding: 20,
    backgroundColor: colors.primary[500],
  },
  webTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.text.inverse,
  },
  webSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
  },
  webList: {
    flex: 1,
    padding: 16,
  },
  webAlertItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  webAlertDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
  },
  webAlertContent: {
    flex: 1,
  },
  webAlertTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text.primary,
  },
  webAlertSubtitle: {
    fontSize: 13,
    color: colors.text.secondary,
    marginTop: 2,
  },
  emptyText: {
    textAlign: 'center',
    color: colors.text.muted,
    fontSize: 16,
    marginTop: 40,
  },
});
