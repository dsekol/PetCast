/**
 * Hook for managing push notifications.
 */

import { useEffect, useCallback, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { notificationService, NotificationTopic } from '../services/notifications';
import { useUserStore } from '../store';
import type { RootStackParamList } from '../navigation/types';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

interface UseNotificationsOptions {
  onNotificationReceived?: (notification: Notifications.Notification) => void;
  autoNavigate?: boolean;
}

export function useNotifications(options: UseNotificationsOptions = {}) {
  const { onNotificationReceived, autoNavigate = true } = options;
  const navigation = useNavigation<NavigationProp>();
  const notificationResponseRef = useRef<Notifications.NotificationResponse | null>(null);
  
  const setNotificationsEnabled = useUserStore((state) => state.setNotificationsEnabled);
  const notificationsEnabled = useUserStore((state) => state.notificationsEnabled);
  
  /**
   * Initialize notifications on mount.
   */
  useEffect(() => {
    const init = async () => {
      const token = await notificationService.initialize();
      
      if (token) {
        // Register with backend
        await notificationService.registerDevice();
        setNotificationsEnabled(true);
      }
    };
    
    init();
    
    return () => {
      notificationService.removeListeners();
    };
  }, []);
  
  /**
   * Handle incoming notifications.
   */
  useEffect(() => {
    notificationService.addNotificationListener((notification) => {
      console.log('Notification received:', notification);
      onNotificationReceived?.(notification);
    });
    
    notificationService.addResponseListener((response) => {
      console.log('Notification response:', response);
      notificationResponseRef.current = response;
      
      if (autoNavigate) {
        handleNotificationNavigation(response);
      }
    });
    
    return () => {
      notificationService.removeListeners();
    };
  }, [autoNavigate, onNotificationReceived]);
  
  /**
   * Handle navigation based on notification data.
   */
  const handleNotificationNavigation = useCallback(
    (response: Notifications.NotificationResponse) => {
      const data = response.notification.request.content.data as Record<string, string>;
      
      if (!data?.type) return;
      
      switch (data.type) {
        case 'pet_alert':
        case 'match_alert':
          navigation.navigate('Alerts');
          break;
          
        case 'weather_alert':
        case 'safety_warning':
          navigation.navigate('Home');
          break;
          
        case 'daily_digest':
          navigation.navigate('Home');
          break;
          
        default:
          break;
      }
    },
    [navigation]
  );
  
  /**
   * Subscribe to a topic.
   */
  const subscribe = useCallback(async (topic: string): Promise<boolean> => {
    return await notificationService.subscribeToTopic(topic);
  }, []);
  
  /**
   * Unsubscribe from a topic.
   */
  const unsubscribe = useCallback(async (topic: string): Promise<boolean> => {
    return await notificationService.unsubscribeFromTopic(topic);
  }, []);
  
  /**
   * Get available topics.
   */
  const getTopics = useCallback(async (): Promise<NotificationTopic[]> => {
    return await notificationService.getTopics();
  }, []);
  
  /**
   * Request notification permissions.
   */
  const requestPermissions = useCallback(async (): Promise<boolean> => {
    const token = await notificationService.initialize();
    
    if (token) {
      await notificationService.registerDevice();
      setNotificationsEnabled(true);
      return true;
    }
    
    return false;
  }, []);
  
  /**
   * Schedule a local reminder.
   */
  const scheduleReminder = useCallback(
    async (title: string, body: string, delaySeconds: number = 60) => {
      return await notificationService.scheduleLocalNotification(
        title,
        body,
        { type: 'reminder' },
        delaySeconds
      );
    },
    []
  );
  
  /**
   * Clear notification badge.
   */
  const clearBadge = useCallback(async () => {
    await notificationService.clearBadge();
  }, []);
  
  return {
    enabled: notificationsEnabled,
    token: notificationService.getToken(),
    subscribe,
    unsubscribe,
    getTopics,
    requestPermissions,
    scheduleReminder,
    clearBadge,
  };
}
