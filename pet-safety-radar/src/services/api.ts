/**
 * API client configuration and setup.
 * Uses axios with interceptors for auth token management.
 */

import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { Platform } from 'react-native';
import { API_CONFIG, STORAGE_KEYS } from '../constants';

// Platform-specific storage
const getStorageItem = async (key: string): Promise<string | null> => {
  if (Platform.OS === 'web') {
    return localStorage.getItem(key);
  }
  const SecureStore = require('expo-secure-store');
  return SecureStore.getItemAsync(key);
};

const setStorageItem = async (key: string, value: string): Promise<void> => {
  if (Platform.OS === 'web') {
    localStorage.setItem(key, value);
    return;
  }
  const SecureStore = require('expo-secure-store');
  return SecureStore.setItemAsync(key, value);
};

const deleteStorageItem = async (key: string): Promise<void> => {
  if (Platform.OS === 'web') {
    localStorage.removeItem(key);
    return;
  }
  const SecureStore = require('expo-secure-store');
  return SecureStore.deleteItemAsync(key);
};

// Create axios instance
const api = axios.create({
  baseURL: API_CONFIG.BASE_URL,
  timeout: API_CONFIG.TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - add auth token
api.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    try {
      const token = await getStorageItem(STORAGE_KEYS.ACCESS_TOKEN);
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      console.warn('Failed to get auth token:', error);
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor - handle 401 and token refresh
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    
    // If 401 and we haven't already tried to refresh
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      try {
        const refreshToken = await getStorageItem(STORAGE_KEYS.REFRESH_TOKEN);
        
        if (refreshToken) {
          // Try to refresh the token
          const response = await axios.post(
            `${API_CONFIG.BASE_URL}/auth/refresh`,
            { refresh_token: refreshToken },
            { headers: { 'Content-Type': 'application/json' } }
          );
          
          const { access_token, refresh_token } = response.data;
          
          // Store new tokens
          await setStorageItem(STORAGE_KEYS.ACCESS_TOKEN, access_token);
          await setStorageItem(STORAGE_KEYS.REFRESH_TOKEN, refresh_token);
          
          // Retry original request with new token
          originalRequest.headers.Authorization = `Bearer ${access_token}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        // Refresh failed - clear tokens and let error propagate
        await deleteStorageItem(STORAGE_KEYS.ACCESS_TOKEN);
        await deleteStorageItem(STORAGE_KEYS.REFRESH_TOKEN);
      }
    }
    
    return Promise.reject(error);
  }
);

export default api;

// Export typed API methods for convenience
export const apiClient = {
  get: <T>(url: string, params?: object) => 
    api.get<T>(url, { params }).then(res => res.data),
  
  post: <T>(url: string, data?: object) => 
    api.post<T>(url, data).then(res => res.data),
  
  put: <T>(url: string, data?: object) => 
    api.put<T>(url, data).then(res => res.data),
  
  patch: <T>(url: string, data?: object) => 
    api.patch<T>(url, data).then(res => res.data),
  
  delete: <T>(url: string) => 
    api.delete<T>(url).then(res => res.data),
};
