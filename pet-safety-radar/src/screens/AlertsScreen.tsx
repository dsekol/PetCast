/**
 * Alerts Screen - List of pet alerts with filtering.
 */

import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useAlerts } from '../hooks';
import { useAlertStore } from '../store';
import { AlertCard } from '../components';
import { colors, ALERT_TYPES, PET_SPECIES } from '../constants';
import type { PetAlert } from '../types';
import type { RootStackParamList } from '../navigation/types';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function AlertsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const filters = useAlertStore((state) => state.filters);
  
  const {
    data,
    isLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useAlerts();
  
  // Flatten paginated data
  const alerts = useMemo(() => {
    if (!data?.pages) return [];
    return data.pages.flatMap((page) => page.alerts);
  }, [data]);
  
  // Filter alerts based on store filters
  const filteredAlerts = useMemo(() => {
    return alerts.filter((alert) => {
      if (!filters.alertTypes.includes(alert.alert_type)) return false;
      if (!filters.species.includes(alert.species)) return false;
      return true;
    });
  }, [alerts, filters]);
  
  const handleLoadMore = () => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  };
  
  const handleAlertPress = (alert: PetAlert) => {
    // Navigate to alert detail or show modal
    console.log('Alert pressed:', alert.id);
  };
  
  const renderItem = ({ item }: { item: PetAlert }) => (
    <AlertCard alert={item} onPress={() => handleAlertPress(item)} />
  );
  
  const renderFooter = () => {
    if (!isFetchingNextPage) return null;
    return (
      <View style={styles.loadingFooter}>
        <ActivityIndicator size="small" color={colors.primary[500]} />
      </View>
    );
  };
  
  const renderEmpty = () => {
    if (isLoading) {
      return (
        <View style={styles.emptyContainer}>
          <ActivityIndicator size="large" color={colors.primary[500]} />
          <Text style={styles.emptyText}>Loading alerts...</Text>
        </View>
      );
    }
    
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyEmoji}>🐾</Text>
        <Text style={styles.emptyTitle}>No alerts found</Text>
        <Text style={styles.emptyText}>
          There are no pet alerts matching your filters in this area.
        </Text>
      </View>
    );
  };
  
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Pet Alerts</Text>
        <Text style={styles.subtitle}>
          {filteredAlerts.length} {filteredAlerts.length === 1 ? 'alert' : 'alerts'} nearby
        </Text>
      </View>
      
      {/* Filter Chips */}
      <View style={styles.filterContainer}>
        {Object.entries(ALERT_TYPES).map(([type, config]) => {
          const isActive = filters.alertTypes.includes(type as any);
          return (
            <TouchableOpacity
              key={type}
              style={[
                styles.filterChip,
                isActive && { backgroundColor: config.color },
              ]}
            >
              <Text style={[
                styles.filterChipText,
                isActive && { color: colors.text.inverse },
              ]}>
                {config.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      
      {/* Alerts List */}
      <FlatList
        data={filteredAlerts}
        keyExtractor={(item) => `${item.source_name}-${item.id}`}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.5}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={renderEmpty}
        refreshing={isLoading}
        onRefresh={refetch}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.gray[50],
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'white',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.gray[900],
  },
  subtitle: {
    fontSize: 14,
    color: colors.gray[500],
    marginTop: 2,
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: colors.gray[100],
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.gray[100],
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.gray[600],
  },
  listContent: {
    paddingTop: 8,
    paddingBottom: 20,
  },
  loadingFooter: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptyContainer: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  emptyEmoji: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.gray[800],
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: colors.gray[500],
    textAlign: 'center',
    paddingHorizontal: 32,
  },
});
