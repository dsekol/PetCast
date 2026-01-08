/**
 * Push notification service using Expo Notifications.
 */

import { Platform } from 'react-native';

import { apiClient } from './api';

// Only import and configure Notifications on native platforms
let Notifications: any = null;
let Constants: any = null;

if (Platform.OS !== 'web') {
  Notifications = require('expo-notifications');
  Constants = require('expo-constants').default;
  
  // Configure notification behavior
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export interface NotificationTopic {
  id: string;
  name: string;
  description: string;
}

class NotificationServiceClass {
  private expoPushToken: string | null = null;
  private notificationListener: any = null;
  private responseListener: any = null;
  
  /**
   * Initialize notifications and get push token.
   */
  async initialize(): Promise<string | null> {
    // Web doesn't support push notifications via Expo
    if (Platform.OS === 'web') {
      console.log('Push notifications not supported on web');
      return null;
    }
    
    // Request permissions
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    
    if (finalStatus !== 'granted') {
      console.log('Push notification permissions not granted');
      return null;
    }
    
    // Get Expo push token
    try {
      const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
      
      const tokenData = await Notifications.getExpoPushTokenAsync({
        projectId: projectId ?? undefined,
      });
      this.expoPushToken = tokenData.data;
      
      // Configure Android channel
      if (Platform.OS === 'android') {
        await this.setupAndroidChannels();
      }
      
      return this.expoPushToken;
    } catch (error) {
      console.error('Failed to get push token:', error);
      return null;
    }
  }
  
  /**
   * Setup Android notification channels.
   */
  private async setupAndroidChannels(): Promise<void> {
    await Notifications.setNotificationChannelAsync('alerts', {
      name: 'Alerts',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#F97316',
      sound: 'default',
    });
    
    await Notifications.setNotificationChannelAsync('weather', {
      name: 'Weather Alerts',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 500, 250, 500],
      lightColor: '#EF4444',
      sound: 'default',
    });
    
    await Notifications.setNotificationChannelAsync('digest', {
      name: 'Daily Digest',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: 'default',
    });
  }
  
  /**
   * Register device with backend.
   */
  async registerDevice(topics: string[] = []): Promise<boolean> {
    if (!this.expoPushToken) {
      const token = await this.initialize();
      if (!token) return false;
    }
    
    try {
      await apiClient.post('/notifications/register', {
        token: this.expoPushToken,
        platform: Platform.OS,
        topics,
      });
      return true;
    } catch (error) {
      console.error('Failed to register device:', error);
      return false;
    }
  }
  
  /**
   * Subscribe to a notification topic.
   */
  async subscribeToTopic(topic: string): Promise<boolean> {
    if (!this.expoPushToken) return false;
    
    try {
      await apiClient.post('/notifications/subscribe', {
        token: this.expoPushToken,
        topic,
      });
      return true;
    } catch (error) {
      console.error('Failed to subscribe to topic:', error);
      return false;
    }
  }
  
  /**
   * Unsubscribe from a notification topic.
   */
  async unsubscribeFromTopic(topic: string): Promise<boolean> {
    if (!this.expoPushToken) return false;
    
    try {
      await apiClient.post('/notifications/unsubscribe', {
        token: this.expoPushToken,
        topic,
      });
      return true;
    } catch (error) {
      console.error('Failed to unsubscribe from topic:', error);
      return false;
    }
  }
  
  /**
   * Get available notification topics.
   */
  async getTopics(): Promise<NotificationTopic[]> {
    try {
      const response = await apiClient.get<{ topics: NotificationTopic[] }>(
        '/notifications/topics'
      );
      return response.topics;
    } catch (error) {
      console.error('Failed to get topics:', error);
      return [];
    }
  }
  
  /**
   * Add listener for incoming notifications.
   */
  addNotificationListener(
    callback: (notification: any) => void
  ): void {
    if (Platform.OS === 'web' || !Notifications) return;
    this.notificationListener = Notifications.addNotificationReceivedListener(callback);
  }
  
  /**
   * Add listener for notification responses (user taps).
   */
  addResponseListener(
    callback: (response: any) => void
  ): void {
    if (Platform.OS === 'web' || !Notifications) return;
    this.responseListener = Notifications.addNotificationResponseReceivedListener(callback);
  }
  
  /**
   * Remove all listeners.
   */
  removeListeners(): void {
    if (this.notificationListener) {
      this.notificationListener.remove();
      this.notificationListener = null;
    }
    if (this.responseListener) {
      this.responseListener.remove();
      this.responseListener = null;
    }
  }
  
  /**
   * Schedule a local notification.
   */
  async scheduleLocalNotification(
    title: string,
    body: string,
    data: Record<string, unknown> = {},
    triggerSeconds: number = 1
  ): Promise<string> {
    if (Platform.OS === 'web' || !Notifications) {
      console.log('Local notifications not supported on web');
      return '';
    }
    return await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data,
        sound: true,
      },
      trigger: triggerSeconds > 0 
        ? { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: triggerSeconds }
        : null,
    });
  }
  
  /**
   * Cancel a scheduled notification.
   */
  async cancelNotification(notificationId: string): Promise<void> {
    if (Platform.OS === 'web' || !Notifications) return;
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  }
  
  /**
   * Cancel all scheduled notifications.
   */
  async cancelAllNotifications(): Promise<void> {
    if (Platform.OS === 'web' || !Notifications) return;
    await Notifications.cancelAllScheduledNotificationsAsync();
  }
  
  /**
   * Get the current push token.
   */
  getToken(): string | null {
    return this.expoPushToken;
  }
  
  /**
   * Clear badge count.
   */
  async clearBadge(): Promise<void> {
    if (Platform.OS === 'web' || !Notifications) return;
    await Notifications.setBadgeCountAsync(0);
  }
}

export const notificationService = new NotificationServiceClass();
