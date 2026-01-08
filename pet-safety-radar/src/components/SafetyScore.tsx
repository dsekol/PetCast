/**
 * SafetyScore - Visual pet safety score indicator.
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors } from '../constants';

export type SafetyLevel = 'safe' | 'caution' | 'warning' | 'danger';

interface SafetyScoreProps {
  level: SafetyLevel;
  score?: number; // 0-100
  title?: string;
  message?: string;
  recommendations?: string[];
  durationMinutes?: number;
  onPress?: () => void;
  compact?: boolean;
}

const LEVEL_CONFIG: Record<SafetyLevel, {
  color: string;
  bgColor: string;
  icon: string;
  label: string;
}> = {
  safe: {
    color: colors.success[600],
    bgColor: colors.success[50],
    icon: 'checkmark-circle',
    label: 'SAFE',
  },
  caution: {
    color: colors.warning[600],
    bgColor: colors.warning[50],
    icon: 'alert-circle',
    label: 'CAUTION',
  },
  warning: {
    color: '#F59E0B', // Amber
    bgColor: '#FFFBEB',
    icon: 'warning',
    label: 'WARNING',
  },
  danger: {
    color: colors.danger[600],
    bgColor: colors.danger[50],
    icon: 'close-circle',
    label: 'DANGER',
  },
};

export default function SafetyScore({
  level,
  score,
  title,
  message,
  recommendations = [],
  durationMinutes,
  onPress,
  compact = false,
}: SafetyScoreProps) {
  const config = LEVEL_CONFIG[level];
  
  if (compact) {
    return (
      <TouchableOpacity
        style={[styles.compactContainer, { backgroundColor: config.bgColor }]}
        onPress={onPress}
        activeOpacity={0.7}
        disabled={!onPress}
      >
        <Ionicons name={config.icon as any} size={20} color={config.color} />
        <Text style={[styles.compactLabel, { color: config.color }]}>
          {config.label}
        </Text>
        {score !== undefined && (
          <View style={[styles.compactScore, { backgroundColor: config.color }]}>
            <Text style={styles.compactScoreText}>{score}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  }
  
  return (
    <TouchableOpacity
      style={[styles.container, { borderColor: config.color }]}
      onPress={onPress}
      activeOpacity={0.7}
      disabled={!onPress}
    >
      {/* Header */}
      <View style={[styles.header, { backgroundColor: config.bgColor }]}>
        <View style={styles.headerLeft}>
          <Ionicons name={config.icon as any} size={28} color={config.color} />
          <View>
            <Text style={[styles.levelLabel, { color: config.color }]}>
              {config.label}
            </Text>
            {title && <Text style={styles.title}>{title}</Text>}
          </View>
        </View>
        
        {score !== undefined && (
          <View style={[styles.scoreBadge, { backgroundColor: config.color }]}>
            <Text style={styles.scoreText}>{score}</Text>
            <Text style={styles.scoreLabel}>/ 100</Text>
          </View>
        )}
      </View>
      
      {/* Content */}
      <View style={styles.content}>
        {/* Message */}
        {message && (
          <Text style={styles.message}>{message}</Text>
        )}
        
        {/* Duration Recommendation */}
        {durationMinutes !== undefined && (
          <View style={styles.durationRow}>
            <Ionicons name="time-outline" size={18} color={colors.gray[500]} />
            <Text style={styles.durationText}>
              {durationMinutes === 0
                ? 'Keep pets indoors'
                : durationMinutes >= 120
                  ? 'Unlimited outdoor time'
                  : `Recommended max: ${durationMinutes} minutes outside`
              }
            </Text>
          </View>
        )}
        
        {/* Recommendations */}
        {recommendations.length > 0 && (
          <View style={styles.recommendations}>
            <Text style={styles.recommendationsTitle}>Precautions:</Text>
            {recommendations.map((rec, index) => (
              <View key={index} style={styles.recommendationItem}>
                <Text style={styles.bullet}>•</Text>
                <Text style={styles.recommendationText}>{rec}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
      
      {/* Paw indicator */}
      <View style={styles.pawIndicator}>
        {[1, 2, 3, 4, 5].map((paw) => {
          const pawScore = score ?? (level === 'safe' ? 100 : level === 'caution' ? 75 : level === 'warning' ? 50 : 25);
          const isActive = (paw * 20) <= pawScore;
          return (
            <Ionicons
              key={paw}
              name="paw"
              size={18}
              color={isActive ? config.color : colors.gray[200]}
            />
          );
        })}
      </View>
    </TouchableOpacity>
  );
}

// Quick function to determine safety level from conditions
export function getSafetyLevel(
  temperatureF: number | null,
  hasActiveAlerts: boolean = false,
): SafetyLevel {
  if (hasActiveAlerts) return 'warning';
  
  if (temperatureF === null) return 'caution';
  
  if (temperatureF <= 20 || temperatureF >= 95) return 'danger';
  if (temperatureF <= 32 || temperatureF >= 85) return 'warning';
  if (temperatureF <= 40 || temperatureF >= 80) return 'caution';
  
  return 'safe';
}

// Calculate numeric score
export function calculateSafetyScore(
  temperatureF: number | null,
  activeAlertCount: number = 0,
  humidity: number | null = null,
  windSpeedMph: number | null = null,
): number {
  let score = 100;
  
  // Temperature impact (biggest factor)
  if (temperatureF !== null) {
    const idealTemp = 65;
    const tempDiff = Math.abs(temperatureF - idealTemp);
    
    if (tempDiff > 30) score -= 50;
    else if (tempDiff > 20) score -= 30;
    else if (tempDiff > 10) score -= 15;
    else if (tempDiff > 5) score -= 5;
  } else {
    score -= 10; // Unknown is slightly penalized
  }
  
  // Active alerts
  score -= Math.min(activeAlertCount * 15, 30);
  
  // High humidity in heat
  if (humidity !== null && temperatureF !== null && temperatureF > 75 && humidity > 70) {
    score -= 10;
  }
  
  // Strong winds
  if (windSpeedMph !== null && windSpeedMph > 20) {
    score -= 5;
  }
  
  return Math.max(0, Math.min(100, score));
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'white',
    borderRadius: 12,
    borderWidth: 2,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  levelLabel: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1,
  },
  title: {
    fontSize: 12,
    color: colors.gray[600],
    marginTop: 2,
  },
  scoreBadge: {
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  scoreText: {
    fontSize: 22,
    fontWeight: '700',
    color: 'white',
  },
  scoreLabel: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.8)',
    marginTop: -2,
  },
  content: {
    padding: 14,
    paddingTop: 0,
  },
  message: {
    fontSize: 14,
    color: colors.gray[700],
    lineHeight: 20,
    marginBottom: 12,
  },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.gray[50],
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  durationText: {
    fontSize: 13,
    color: colors.gray[600],
    flex: 1,
  },
  recommendations: {
    borderTopWidth: 1,
    borderTopColor: colors.gray[100],
    paddingTop: 12,
  },
  recommendationsTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.gray[500],
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  recommendationItem: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 4,
  },
  bullet: {
    color: colors.gray[400],
    fontSize: 14,
  },
  recommendationText: {
    fontSize: 13,
    color: colors.gray[600],
    flex: 1,
  },
  pawIndicator: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    backgroundColor: colors.gray[50],
  },
  
  // Compact styles
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  compactLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  compactScore: {
    width: 28,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 4,
  },
  compactScoreText: {
    fontSize: 11,
    fontWeight: '700',
    color: 'white',
  },
});
