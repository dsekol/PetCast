/**
 * WeatherWidget - Displays current weather with pet safety info.
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors } from '../constants';

export interface WeatherData {
  temperature_f: number | null;
  feels_like_f: number | null;
  humidity: number | null;
  wind_speed_mph: number | null;
  conditions: string;
  icon: string;
  is_pet_safe: boolean;
  pet_safety_message: string | null;
}

interface WeatherWidgetProps {
  weather: WeatherData | null;
  isLoading?: boolean;
  onPress?: () => void;
  compact?: boolean;
}

const WEATHER_ICONS: Record<string, string> = {
  clear: 'sunny',
  sunny: 'sunny',
  'partly-cloudy': 'partly-sunny',
  cloudy: 'cloudy',
  overcast: 'cloudy',
  rain: 'rainy',
  drizzle: 'rainy',
  snow: 'snow',
  thunderstorm: 'thunderstorm',
  fog: 'cloudy',
  mist: 'cloudy',
  unknown: 'help-circle',
  error: 'alert-circle',
};

const getWeatherIcon = (icon: string): string => {
  return WEATHER_ICONS[icon.toLowerCase()] || WEATHER_ICONS.unknown;
};

const getSafetyColor = (isSafe: boolean): string => {
  return isSafe ? colors.success[500] : colors.danger[500];
};

const getSafetyBgColor = (isSafe: boolean): string => {
  return isSafe ? colors.success[50] : colors.danger[50];
};

export default function WeatherWidget({
  weather,
  isLoading = false,
  onPress,
  compact = false,
}: WeatherWidgetProps) {
  if (isLoading) {
    return (
      <View style={[styles.container, compact && styles.compactContainer]}>
        <ActivityIndicator size="small" color={colors.primary[500]} />
        <Text style={styles.loadingText}>Loading weather...</Text>
      </View>
    );
  }
  
  if (!weather) {
    return (
      <View style={[styles.container, compact && styles.compactContainer]}>
        <Ionicons name="cloud-offline" size={24} color={colors.gray[400]} />
        <Text style={styles.errorText}>Weather unavailable</Text>
      </View>
    );
  }
  
  const iconName = getWeatherIcon(weather.icon);
  const safetyColor = getSafetyColor(weather.is_pet_safe);
  const safetyBgColor = getSafetyBgColor(weather.is_pet_safe);
  
  if (compact) {
    return (
      <TouchableOpacity
        style={styles.compactContainer}
        onPress={onPress}
        activeOpacity={0.7}
        disabled={!onPress}
      >
        <Ionicons name={iconName as any} size={20} color={colors.gray[600]} />
        <Text style={styles.compactTemp}>
          {weather.temperature_f !== null ? `${Math.round(weather.temperature_f)}°` : '--'}
        </Text>
        <View style={[styles.compactSafety, { backgroundColor: safetyBgColor }]}>
          <Ionicons
            name={weather.is_pet_safe ? 'checkmark-circle' : 'warning'}
            size={14}
            color={safetyColor}
          />
        </View>
      </TouchableOpacity>
    );
  }
  
  return (
    <TouchableOpacity
      style={styles.container}
      onPress={onPress}
      activeOpacity={0.7}
      disabled={!onPress}
    >
      {/* Main Weather Info */}
      <View style={styles.mainInfo}>
        <Ionicons name={iconName as any} size={48} color={colors.primary[500]} />
        
        <View style={styles.tempContainer}>
          <Text style={styles.temperature}>
            {weather.temperature_f !== null ? `${Math.round(weather.temperature_f)}°` : '--'}
          </Text>
          {weather.feels_like_f !== null && weather.feels_like_f !== weather.temperature_f && (
            <Text style={styles.feelsLike}>
              Feels {Math.round(weather.feels_like_f)}°
            </Text>
          )}
        </View>
        
        <View style={styles.conditionsContainer}>
          <Text style={styles.conditions}>{weather.conditions}</Text>
          <View style={styles.detailsRow}>
            {weather.humidity !== null && (
              <View style={styles.detail}>
                <Ionicons name="water" size={12} color={colors.gray[500]} />
                <Text style={styles.detailText}>{weather.humidity}%</Text>
              </View>
            )}
            {weather.wind_speed_mph !== null && (
              <View style={styles.detail}>
                <Ionicons name="leaf" size={12} color={colors.gray[500]} />
                <Text style={styles.detailText}>{Math.round(weather.wind_speed_mph)} mph</Text>
              </View>
            )}
          </View>
        </View>
      </View>
      
      {/* Pet Safety Banner */}
      <View style={[styles.safetyBanner, { backgroundColor: safetyBgColor }]}>
        <Ionicons
          name={weather.is_pet_safe ? 'paw' : 'warning'}
          size={18}
          color={safetyColor}
        />
        <Text style={[styles.safetyText, { color: safetyColor }]}>
          {weather.pet_safety_message ?? (weather.is_pet_safe ? 'Safe for pets' : 'Use caution')}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  mainInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  tempContainer: {
    alignItems: 'center',
  },
  temperature: {
    fontSize: 42,
    fontWeight: '300',
    color: colors.gray[800],
  },
  feelsLike: {
    fontSize: 12,
    color: colors.gray[500],
    marginTop: -4,
  },
  conditionsContainer: {
    flex: 1,
    alignItems: 'flex-end',
  },
  conditions: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.gray[700],
    textAlign: 'right',
  },
  detailsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  detail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  detailText: {
    fontSize: 12,
    color: colors.gray[500],
  },
  safetyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    padding: 10,
    borderRadius: 8,
  },
  safetyText: {
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  
  // Compact styles
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  compactTemp: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.gray[800],
  },
  compactSafety: {
    width: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  // Loading/Error states
  loadingText: {
    fontSize: 14,
    color: colors.gray[500],
    marginTop: 8,
  },
  errorText: {
    fontSize: 14,
    color: colors.gray[400],
    marginTop: 8,
  },
});
