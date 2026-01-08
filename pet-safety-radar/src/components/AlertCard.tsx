/**
 * AlertCard - Displays a pet alert in the feed.
 */

import React from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors } from '../constants';
import type { PetAlert, AlertType, PetSpecies } from '../types';

const { width } = Dimensions.get('window');

interface AlertCardProps {
  alert: PetAlert;
  onPress?: (alert: PetAlert) => void;
  compact?: boolean;
}

const ALERT_TYPE_CONFIG: Record<AlertType, { label: string; color: string; icon: string }> = {
  lost: { label: 'LOST', color: colors.danger[500], icon: 'search' },
  found: { label: 'FOUND', color: colors.success[500], icon: 'checkmark-circle' },
  shelter: { label: 'SHELTER', color: colors.primary[500], icon: 'home' },
  sighting: { label: 'SIGHTING', color: colors.warning[500], icon: 'eye' },
};

const SPECIES_ICONS: Record<PetSpecies, string> = {
  dog: '🐕',
  cat: '🐈',
  bird: '🐦',
  other: '🐾',
};

export default function AlertCard({ alert, onPress, compact = false }: AlertCardProps) {
  const typeConfig = ALERT_TYPE_CONFIG[alert.alert_type];
  const speciesIcon = SPECIES_ICONS[alert.species];
  
  const handlePress = () => {
    onPress?.(alert);
  };
  
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffHours < 1) return 'Just now';
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffHours < 48) return 'Yesterday';
    return date.toLocaleDateString();
  };
  
  const imageUrl = alert.image_urls?.[0];
  
  if (compact) {
    return (
      <TouchableOpacity
        style={styles.compactContainer}
        onPress={handlePress}
        activeOpacity={0.7}
      >
        <View style={[styles.typeBadgeCompact, { backgroundColor: typeConfig.color }]}>
          <Text style={styles.typeBadgeText}>{typeConfig.label}</Text>
        </View>
        
        <Text style={styles.compactSpecies}>{speciesIcon}</Text>
        
        <View style={styles.compactInfo}>
          <Text style={styles.compactBreed} numberOfLines={1}>
            {alert.breed || alert.species}
          </Text>
          <Text style={styles.compactLocation} numberOfLines={1}>
            {alert.location_text || `${alert.city}, ${alert.state}`}
          </Text>
        </View>
        
        <Text style={styles.compactTime}>{formatDate(alert.first_seen)}</Text>
      </TouchableOpacity>
    );
  }
  
  return (
    <TouchableOpacity
      style={styles.container}
      onPress={handlePress}
      activeOpacity={0.8}
    >
      {/* Image */}
      <View style={styles.imageContainer}>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={styles.image} resizeMode="cover" />
        ) : (
          <View style={styles.noImage}>
            <Text style={styles.noImageEmoji}>{speciesIcon}</Text>
          </View>
        )}
        
        {/* Type Badge */}
        <View style={[styles.typeBadge, { backgroundColor: typeConfig.color }]}>
          <Ionicons name={typeConfig.icon as any} size={12} color="white" />
          <Text style={styles.typeBadgeText}>{typeConfig.label}</Text>
        </View>
      </View>
      
      {/* Content */}
      <View style={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.species}>{speciesIcon} {alert.species.toUpperCase()}</Text>
          <Text style={styles.time}>{formatDate(alert.first_seen)}</Text>
        </View>
        
        {/* Details */}
        <Text style={styles.breed} numberOfLines={1}>
          {alert.breed || 'Unknown breed'}
          {alert.color ? ` • ${alert.color}` : ''}
          {alert.size ? ` • ${alert.size}` : ''}
        </Text>
        
        {/* Name if available */}
        {alert.name && (
          <Text style={styles.name}>Name: {alert.name}</Text>
        )}
        
        {/* Description */}
        {alert.description && (
          <Text style={styles.description} numberOfLines={2}>
            {alert.description}
          </Text>
        )}
        
        {/* Location */}
        <View style={styles.locationRow}>
          <Ionicons name="location" size={14} color={colors.gray[500]} />
          <Text style={styles.location} numberOfLines={1}>
            {alert.location_text || `${alert.city || ''}, ${alert.state || ''}`.trim() || 'Location unknown'}
          </Text>
        </View>
        
        {/* Source */}
        <View style={styles.footer}>
          <Text style={styles.source}>via {alert.source_name}</Text>
          {alert.distance_miles !== undefined && (
            <Text style={styles.distance}>{alert.distance_miles} mi away</Text>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'white',
    borderRadius: 12,
    marginHorizontal: 16,
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    overflow: 'hidden',
  },
  imageContainer: {
    height: 160,
    backgroundColor: colors.gray[100],
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  noImage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.gray[200],
  },
  noImageEmoji: {
    fontSize: 48,
  },
  typeBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  typeBadgeText: {
    color: 'white',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  content: {
    padding: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  species: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.gray[600],
  },
  time: {
    fontSize: 12,
    color: colors.gray[400],
  },
  breed: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.gray[800],
    marginBottom: 4,
  },
  name: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.primary[600],
    marginBottom: 4,
  },
  description: {
    fontSize: 14,
    color: colors.gray[600],
    lineHeight: 20,
    marginBottom: 8,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 8,
  },
  location: {
    fontSize: 13,
    color: colors.gray[500],
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.gray[100],
    paddingTop: 8,
    marginTop: 4,
  },
  source: {
    fontSize: 11,
    color: colors.gray[400],
  },
  distance: {
    fontSize: 12,
    color: colors.primary[500],
    fontWeight: '500',
  },
  
  // Compact styles
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray[100],
    gap: 10,
  },
  typeBadgeCompact: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  compactSpecies: {
    fontSize: 24,
  },
  compactInfo: {
    flex: 1,
  },
  compactBreed: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.gray[800],
  },
  compactLocation: {
    fontSize: 13,
    color: colors.gray[500],
    marginTop: 2,
  },
  compactTime: {
    fontSize: 12,
    color: colors.gray[400],
  },
});
