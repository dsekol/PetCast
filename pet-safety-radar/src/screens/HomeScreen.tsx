/**
 * Home Screen - Dashboard with weather, safety score, and quick actions.
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { useCurrentWeather, useWeatherAlerts, useAlerts, useLocation } from '../hooks';
import { 
  WeatherWidget, 
  SafetyScore, 
  AlertCard,
  getSafetyLevel,
  calculateSafetyScore,
} from '../components';
import { colors } from '../constants';
import type { RootStackParamList } from '../navigation/types';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function HomeScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { location, isLoading: locationLoading, refreshLocation } = useLocation();
  
  const { 
    data: weather, 
    isLoading: weatherLoading,
    refetch: refetchWeather,
  } = useCurrentWeather();
  
  const {
    data: weatherAlerts,
    refetch: refetchWeatherAlerts,
  } = useWeatherAlerts();
  
  const { 
    data: alertsData,
    isLoading: alertsLoading,
    refetch: refetchAlerts,
  } = useAlerts();
  
  const isRefreshing = weatherLoading || alertsLoading || locationLoading;
  
  const handleRefresh = async () => {
    await refreshLocation();
    await Promise.all([refetchWeather(), refetchWeatherAlerts(), refetchAlerts()]);
  };
  
  // Get total alerts count and recent alerts from first page
  const totalAlerts = alertsData?.pages?.[0]?.total ?? 0;
  const recentAlerts = alertsData?.pages?.[0]?.alerts?.slice(0, 3) ?? [];
  const activeWeatherAlerts = weatherAlerts?.length ?? 0;
  
  // Calculate safety score
  const safetyScore = calculateSafetyScore(
    weather?.temperature_f ?? null,
    activeWeatherAlerts,
    weather?.humidity ?? null,
    weather?.wind_speed_mph ?? null,
  );
  
  const safetyLevel = getSafetyLevel(
    weather?.temperature_f ?? null,
    activeWeatherAlerts > 0,
  );
  
  // Get outdoor recommendation
  const getOutdoorDuration = (): number => {
    const temp = weather?.feels_like_f ?? weather?.temperature_f ?? 65;
    if (temp <= 20 || temp >= 95) return 5;
    if (temp <= 32 || temp >= 85) return 30;
    if (temp <= 40 || temp >= 80) return 60;
    return 120;
  };
  
  const getPrecautions = (): string[] => {
    const precautions: string[] = [];
    const temp = weather?.feels_like_f ?? weather?.temperature_f ?? 65;
    
    if (temp <= 32) precautions.push('Watch for frostbite on ears and paws');
    if (temp >= 85) precautions.push('Avoid hot pavement - it can burn paws');
    if (temp >= 80 || temp <= 40) precautions.push('Bring water for your pet');
    if (activeWeatherAlerts > 0) precautions.push('Weather alerts active - check conditions');
    
    return precautions;
  };
  
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            colors={[colors.primary[500]]}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Pet Safety Radar</Text>
            <Text style={styles.subtitle}>Youngstown Area</Text>
          </View>
          <TouchableOpacity 
            style={styles.settingsButton}
            onPress={() => navigation.navigate('Settings')}
          >
            <Ionicons name="settings-outline" size={24} color={colors.gray[600]} />
          </TouchableOpacity>
        </View>
        
        {/* Safety Score Card */}
        <View style={styles.section}>
          <SafetyScore
            level={safetyLevel}
            score={safetyScore}
            title="Current Conditions"
            message={weather?.pet_safety_message ?? 'Checking conditions...'}
            durationMinutes={getOutdoorDuration()}
            recommendations={getPrecautions()}
          />
        </View>
        
        {/* Weather Widget */}
        <View style={styles.section}>
          <WeatherWidget 
            weather={weather ?? null}
            isLoading={weatherLoading}
          />
        </View>
        
        {/* Weather Alerts Banner (if any) */}
        {weatherAlerts && weatherAlerts.length > 0 && (
          <View style={styles.weatherAlertsBanner}>
            <Ionicons name="warning" size={20} color={colors.warning[600]} />
            <View style={styles.weatherAlertsText}>
              <Text style={styles.weatherAlertsTitle}>
                {weatherAlerts.length} Weather {weatherAlerts.length === 1 ? 'Alert' : 'Alerts'}
              </Text>
              <Text style={styles.weatherAlertsHeadline} numberOfLines={1}>
                {weatherAlerts[0].headline}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.gray[400]} />
          </View>
        )}
        
        {/* Alerts Summary Card */}
        <TouchableOpacity 
          style={styles.alertsCard}
          onPress={() => navigation.navigate('Alerts')}
          activeOpacity={0.7}
        >
          <View style={styles.alertsHeader}>
            <Text style={styles.sectionTitle}>Pet Alerts Nearby</Text>
            <View style={styles.alertsCountBadge}>
              <Text style={styles.alertsCountText}>{totalAlerts}</Text>
            </View>
          </View>
          
          {recentAlerts.length > 0 ? (
            <View style={styles.recentAlerts}>
              {recentAlerts.map((alert) => (
                <AlertCard
                  key={`${alert.source_name}-${alert.id}`}
                  alert={alert}
                  compact
                  onPress={() => navigation.navigate('Alerts')}
                />
              ))}
            </View>
          ) : (
            <View style={styles.noAlerts}>
              <Text style={styles.noAlertsEmoji}>🐾</Text>
              <Text style={styles.noAlertsText}>No pet alerts in your area</Text>
            </View>
          )}
          
          <View style={styles.viewAllRow}>
            <Text style={styles.viewAllText}>View all alerts</Text>
            <Ionicons name="arrow-forward" size={16} color={colors.primary[500]} />
          </View>
        </TouchableOpacity>
        
        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          
          <View style={styles.actionsRow}>
            <TouchableOpacity 
              style={[styles.actionButton, { backgroundColor: colors.primary[500] }]}
              onPress={() => navigation.navigate('Map')}
            >
              <Ionicons name="map" size={28} color="white" />
              <Text style={styles.actionLabel}>View Map</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.actionButton, { backgroundColor: colors.info[500] }]}
              onPress={() => navigation.navigate('Alerts')}
            >
              <Ionicons name="paw" size={28} color="white" />
              <Text style={styles.actionLabel}>All Alerts</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.actionsRow}>
            <TouchableOpacity 
              style={[styles.actionButton, styles.actionButtonSecondary]}
              onPress={() => {/* Report lost pet */}}
            >
              <Ionicons name="search" size={24} color={colors.danger[500]} />
              <Text style={[styles.actionLabel, { color: colors.danger[500] }]}>Report Lost</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.actionButton, styles.actionButtonSecondary]}
              onPress={() => {/* Report found pet */}}
            >
              <Ionicons name="heart" size={24} color={colors.success[500]} />
              <Text style={[styles.actionLabel, { color: colors.success[500] }]}>Report Found</Text>
            </TouchableOpacity>
          </View>
        </View>
        
        {/* Location Status */}
        <View style={styles.locationStatus}>
          <Ionicons name="location" size={14} color={colors.gray[400]} />
          <Text style={styles.locationText}>
            {location 
              ? `${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`
              : 'Getting location...'}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.gray[50],
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.gray[900],
  },
  subtitle: {
    fontSize: 15,
    color: colors.gray[500],
    marginTop: 2,
  },
  settingsButton: {
    padding: 8,
  },
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.gray[800],
    marginBottom: 12,
  },
  
  // Weather alerts banner
  weatherAlertsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.warning[50],
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    gap: 12,
  },
  weatherAlertsText: {
    flex: 1,
  },
  weatherAlertsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.warning[600],
  },
  weatherAlertsHeadline: {
    fontSize: 13,
    color: colors.warning[600],
    marginTop: 2,
  },
  
  // Alerts card
  alertsCard: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  alertsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  alertsCountBadge: {
    backgroundColor: colors.primary[500],
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  alertsCountText: {
    color: 'white',
    fontWeight: '700',
    fontSize: 13,
  },
  recentAlerts: {
    marginHorizontal: -16,
  },
  noAlerts: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  noAlertsEmoji: {
    fontSize: 32,
    marginBottom: 8,
  },
  noAlertsText: {
    color: colors.gray[500],
    fontSize: 14,
  },
  viewAllRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.gray[100],
    marginTop: 12,
  },
  viewAllText: {
    color: colors.primary[500],
    fontWeight: '600',
    fontSize: 14,
  },
  
  // Quick actions
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  actionButton: {
    flex: 1,
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    gap: 8,
  },
  actionButtonSecondary: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: colors.gray[200],
  },
  actionLabel: {
    color: 'white',
    fontWeight: '600',
    fontSize: 13,
  },
  
  // Location
  locationStatus: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
  },
  locationText: {
    fontSize: 12,
    color: colors.gray[400],
  },
});
