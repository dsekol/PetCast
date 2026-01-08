/**
 * Settings Screen - User preferences and app configuration.
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  ActivityIndicator,
  Platform,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// Conditionally import Slider only on native
let Slider: any = null;
if (Platform.OS !== 'web') {
  Slider = require('@react-native-community/slider').default;
}

import { useUserStore, useAlertStore } from '../store';
import { authService, NotificationTopic } from '../services';
import { useNotifications } from '../hooks';
import { colors, ALERT_TYPES, PET_SPECIES, DEFAULT_RADIUS_MILES } from '../constants';

export default function SettingsScreen() {
  const user = useUserStore((state) => state.user);
  const isAuthenticated = useUserStore((state) => state.isAuthenticated);
  const homeLocation = useUserStore((state) => state.homeLocation);
  const setHomeLocation = useUserStore((state) => state.setHomeLocation);
  const logout = useUserStore((state) => state.logout);
  
  const filters = useAlertStore((state) => state.filters);
  const setFilters = useAlertStore((state) => state.setFilters);
  const resetFilters = useAlertStore((state) => state.resetFilters);
  
  const [radius, setRadius] = useState(filters.radiusMiles);
  
  // Notifications
  const { 
    enabled: notificationsEnabled, 
    requestPermissions, 
    subscribe, 
    unsubscribe,
    getTopics,
  } = useNotifications();
  
  const [topics, setTopics] = useState<NotificationTopic[]>([]);
  const [subscribedTopics, setSubscribedTopics] = useState<Set<string>>(
    new Set(['weather_alerts', 'daily_digest'])
  );
  const [loadingTopics, setLoadingTopics] = useState(false);
  
  // Load notification topics
  useEffect(() => {
    const loadTopics = async () => {
      setLoadingTopics(true);
      const fetchedTopics = await getTopics();
      setTopics(fetchedTopics);
      setLoadingTopics(false);
    };
    loadTopics();
  }, []);
  
  const handleToggleTopic = async (topicId: string) => {
    const isSubscribed = subscribedTopics.has(topicId);
    
    if (isSubscribed) {
      const success = await unsubscribe(topicId);
      if (success) {
        setSubscribedTopics(prev => {
          const next = new Set(prev);
          next.delete(topicId);
          return next;
        });
      }
    } else {
      const success = await subscribe(topicId);
      if (success) {
        setSubscribedTopics(prev => new Set([...prev, topicId]));
      }
    }
  };
  
  const handleEnableNotifications = async () => {
    const success = await requestPermissions();
    if (!success) {
      Alert.alert(
        'Notifications Disabled',
        'Please enable notifications in your device settings to receive pet alerts.',
        [{ text: 'OK' }]
      );
    }
  };
  
  const handleLogout = async () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await authService.logout();
            logout();
          },
        },
      ]
    );
  };
  
  const toggleAlertType = (type: keyof typeof ALERT_TYPES) => {
    const current = filters.alertTypes;
    const newTypes = current.includes(type)
      ? current.filter((t) => t !== type)
      : [...current, type];
    
    // Don't allow empty selection
    if (newTypes.length > 0) {
      setFilters({ alertTypes: newTypes as any });
    }
  };
  
  const toggleSpecies = (species: keyof typeof PET_SPECIES) => {
    const current = filters.species;
    const newSpecies = current.includes(species)
      ? current.filter((s) => s !== species)
      : [...current, species];
    
    if (newSpecies.length > 0) {
      setFilters({ species: newSpecies as any });
    }
  };
  
  const handleRadiusChange = (value: number) => {
    setRadius(Math.round(value));
  };
  
  const handleRadiusSave = () => {
    setFilters({ radiusMiles: radius });
  };
  
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Header */}
        <Text style={styles.title}>Settings</Text>
        
        {/* Account Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          
          {isAuthenticated && user ? (
            <View style={styles.card}>
              <View style={styles.accountInfo}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {user.email.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View>
                  <Text style={styles.email}>{user.email}</Text>
                  <Text style={styles.accountStatus}>
                    {user.email_verified ? '✓ Verified' : 'Not verified'}
                  </Text>
                </View>
              </View>
              
              <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
                <Text style={styles.logoutButtonText}>Logout</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.card}>
              <Text style={styles.guestText}>
                Sign in to save your preferences and get personalized alerts.
              </Text>
              <TouchableOpacity style={styles.loginButton}>
                <Text style={styles.loginButtonText}>Sign In</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
        
        {/* Location Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Home Location</Text>
          
          <View style={styles.card}>
            {homeLocation ? (
              <View>
                <Text style={styles.locationText}>
                  📍 {homeLocation.latitude.toFixed(4)}, {homeLocation.longitude.toFixed(4)}
                </Text>
                <TouchableOpacity 
                  style={styles.updateLocationButton}
                  onPress={() => setHomeLocation(null)}
                >
                  <Text style={styles.updateLocationText}>Clear Home Location</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View>
                <Text style={styles.noLocationText}>
                  No home location set. Set your home to get location-based alerts.
                </Text>
                <TouchableOpacity style={styles.setLocationButton}>
                  <Text style={styles.setLocationText}>Set Home Location</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
        
        {/* Notifications Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notifications</Text>
          
          <View style={styles.card}>
            {!notificationsEnabled ? (
              <View>
                <Text style={styles.noLocationText}>
                  Enable push notifications to get alerts about lost pets and weather warnings.
                </Text>
                <TouchableOpacity 
                  style={styles.setLocationButton}
                  onPress={handleEnableNotifications}
                >
                  <Text style={styles.setLocationText}>Enable Notifications</Text>
                </TouchableOpacity>
              </View>
            ) : loadingTopics ? (
              <ActivityIndicator color={colors.primary[500]} />
            ) : (
              topics.map((topic) => {
                const isSubscribed = subscribedTopics.has(topic.id);
                return (
                  <TouchableOpacity
                    key={topic.id}
                    style={styles.filterRow}
                    onPress={() => handleToggleTopic(topic.id)}
                  >
                    <View style={styles.topicInfo}>
                      <Text style={styles.filterLabel}>{topic.name}</Text>
                      <Text style={styles.topicDescription}>{topic.description}</Text>
                    </View>
                    <Switch
                      value={isSubscribed}
                      onValueChange={() => handleToggleTopic(topic.id)}
                      trackColor={{ false: colors.gray[200], true: colors.primary[200] }}
                      thumbColor={isSubscribed ? colors.primary[500] : colors.gray[400]}
                    />
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        </View>
        
        {/* Alert Filters Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Alert Types</Text>
          
          <View style={styles.card}>
            {Object.entries(ALERT_TYPES).map(([type, config]) => {
              const isActive = filters.alertTypes.includes(type as any);
              return (
                <TouchableOpacity
                  key={type}
                  style={styles.filterRow}
                  onPress={() => toggleAlertType(type as any)}
                >
                  <View style={styles.filterInfo}>
                    <View style={[styles.filterDot, { backgroundColor: config.color }]} />
                    <Text style={styles.filterLabel}>{config.label}</Text>
                  </View>
                  <Switch
                    value={isActive}
                    onValueChange={() => toggleAlertType(type as any)}
                    trackColor={{ false: colors.gray[200], true: colors.primary[200] }}
                    thumbColor={isActive ? colors.primary[500] : colors.gray[400]}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
        
        {/* Species Filters */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Pet Types</Text>
          
          <View style={styles.card}>
            {Object.entries(PET_SPECIES).map(([species, config]) => {
              const isActive = filters.species.includes(species as any);
              return (
                <TouchableOpacity
                  key={species}
                  style={styles.filterRow}
                  onPress={() => toggleSpecies(species as any)}
                >
                  <View style={styles.filterInfo}>
                    <Text style={styles.filterEmoji}>{config.icon}</Text>
                    <Text style={styles.filterLabel}>{config.label}</Text>
                  </View>
                  <Switch
                    value={isActive}
                    onValueChange={() => toggleSpecies(species as any)}
                    trackColor={{ false: colors.gray[200], true: colors.primary[200] }}
                    thumbColor={isActive ? colors.primary[500] : colors.gray[400]}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
        
        {/* Search Radius */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Search Radius</Text>
          
          <View style={styles.card}>
            <Text style={styles.radiusValue}>{radius} miles</Text>
            {Platform.OS === 'web' ? (
              <View style={styles.webSliderContainer}>
                <TouchableOpacity 
                  style={styles.radiusButton} 
                  onPress={() => { 
                    const newVal = Math.max(5, radius - 5);
                    setRadius(newVal);
                    setFilters({ radiusMiles: newVal });
                  }}
                >
                  <Text style={styles.radiusButtonText}>-</Text>
                </TouchableOpacity>
                <View style={styles.radiusBar}>
                  <View style={[styles.radiusFill, { width: `${((radius - 5) / 95) * 100}%` }]} />
                </View>
                <TouchableOpacity 
                  style={styles.radiusButton} 
                  onPress={() => {
                    const newVal = Math.min(100, radius + 5);
                    setRadius(newVal);
                    setFilters({ radiusMiles: newVal });
                  }}
                >
                  <Text style={styles.radiusButtonText}>+</Text>
                </TouchableOpacity>
              </View>
            ) : Slider && (
              <Slider
                style={styles.slider}
                minimumValue={5}
                maximumValue={100}
                step={5}
                value={radius}
                onValueChange={handleRadiusChange}
                onSlidingComplete={handleRadiusSave}
                minimumTrackTintColor={colors.primary[500]}
                maximumTrackTintColor={colors.gray[200]}
                thumbTintColor={colors.primary[500]}
              />
            )}
            <View style={styles.radiusLabels}>
              <Text style={styles.radiusLabel}>5 mi</Text>
              <Text style={styles.radiusLabel}>100 mi</Text>
            </View>
          </View>
        </View>
        
        {/* Reset */}
        <TouchableOpacity style={styles.resetButton} onPress={resetFilters}>
          <Text style={styles.resetButtonText}>Reset All Filters</Text>
        </TouchableOpacity>
        
        {/* App Info */}
        <View style={styles.appInfo}>
          <Text style={styles.appInfoText}>Pet Safety Radar v0.1.0</Text>
          <Text style={styles.appInfoText}>Youngstown, OH Area</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.text.primary,
    marginBottom: 24,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text.secondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
  },
  accountInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primary[500],
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: colors.text.inverse,
    fontSize: 20,
    fontWeight: 'bold',
  },
  email: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.text.primary,
  },
  accountStatus: {
    fontSize: 13,
    color: colors.text.secondary,
    marginTop: 2,
  },
  logoutButton: {
    backgroundColor: colors.error,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  logoutButtonText: {
    color: colors.text.inverse,
    fontWeight: '600',
  },
  guestText: {
    fontSize: 14,
    color: colors.text.secondary,
    marginBottom: 12,
  },
  loginButton: {
    backgroundColor: colors.primary[500],
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  loginButtonText: {
    color: colors.text.inverse,
    fontWeight: '600',
  },
  locationText: {
    fontSize: 14,
    color: colors.text.primary,
    marginBottom: 8,
  },
  noLocationText: {
    fontSize: 14,
    color: colors.text.secondary,
    marginBottom: 12,
  },
  updateLocationButton: {
    paddingVertical: 8,
  },
  updateLocationText: {
    color: colors.error,
    fontWeight: '500',
  },
  setLocationButton: {
    backgroundColor: colors.primary[500],
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  setLocationText: {
    color: colors.text.inverse,
    fontWeight: '600',
  },
  filterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  filterInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  filterDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 10,
  },
  filterEmoji: {
    fontSize: 20,
    marginRight: 10,
  },
  filterLabel: {
    fontSize: 16,
    color: colors.text.primary,
  },
  topicInfo: {
    flex: 1,
    marginRight: 12,
  },
  topicDescription: {
    fontSize: 12,
    color: colors.text.muted,
    marginTop: 2,
  },
  radiusValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.primary[500],
    textAlign: 'center',
    marginBottom: 8,
  },
  slider: {
    width: '100%',
    height: 40,
  },
  webSliderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 10,
  },
  radiusButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary[500],
    justifyContent: 'center',
    alignItems: 'center',
  },
  radiusButtonText: {
    color: colors.text.inverse,
    fontSize: 20,
    fontWeight: 'bold',
  },
  radiusBar: {
    flex: 1,
    height: 8,
    backgroundColor: colors.gray[200],
    borderRadius: 4,
    marginHorizontal: 12,
  },
  radiusFill: {
    height: 8,
    backgroundColor: colors.primary[500],
    borderRadius: 4,
  },
  radiusLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  radiusLabel: {
    fontSize: 12,
    color: colors.text.muted,
  },
  resetButton: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  resetButtonText: {
    color: colors.text.secondary,
    fontSize: 14,
  },
  appInfo: {
    marginTop: 24,
    alignItems: 'center',
  },
  appInfoText: {
    fontSize: 12,
    color: colors.text.muted,
  },
});
