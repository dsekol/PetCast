/**
 * Authentication service.
 * Handles login, registration, and token management.
 */

import { Platform } from 'react-native';
import api from './api';
import { STORAGE_KEYS } from '../constants';
import type { User, UserCreateRequest, TokenResponse } from '../types';

// Platform-specific storage helpers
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

export const authService = {
  /**
   * Register a new user account.
   */
  async register(data: UserCreateRequest): Promise<User> {
    const response = await api.post<User>('/auth/register', data);
    return response.data;
  },

  /**
   * Login with email and password.
   * Stores tokens securely on success.
   */
  async login(email: string, password: string): Promise<TokenResponse> {
    // OAuth2 password flow uses form data
    const formData = new URLSearchParams();
    formData.append('username', email);
    formData.append('password', password);

    const response = await api.post<TokenResponse>('/auth/login', formData, {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });

    const tokens = response.data;

    // Store tokens securely
    await setStorageItem(STORAGE_KEYS.ACCESS_TOKEN, tokens.access_token);
    await setStorageItem(STORAGE_KEYS.REFRESH_TOKEN, tokens.refresh_token);

    return tokens;
  },

  /**
   * Logout the current user.
   * Clears stored tokens.
   */
  async logout(): Promise<void> {
    try {
      // Call logout endpoint (optional, for server-side cleanup)
      await api.post('/auth/logout');
    } catch {
      // Ignore errors - we're logging out anyway
    }

    // Clear stored tokens
    await deleteStorageItem(STORAGE_KEYS.ACCESS_TOKEN);
    await deleteStorageItem(STORAGE_KEYS.REFRESH_TOKEN);
  },

  /**
   * Get the current user's profile.
   */
  async getCurrentUser(): Promise<User> {
    const response = await api.get<User>('/auth/me');
    return response.data;
  },

  /**
   * Check if user is logged in.
   */
  async isLoggedIn(): Promise<boolean> {
    const token = await getStorageItem(STORAGE_KEYS.ACCESS_TOKEN);
    return !!token;
  },

  /**
   * Get stored access token.
   */
  async getAccessToken(): Promise<string | null> {
    return getStorageItem(STORAGE_KEYS.ACCESS_TOKEN);
  },

  /**
   * Refresh the access token.
   */
  async refreshToken(): Promise<TokenResponse | null> {
    const refreshToken = await getStorageItem(STORAGE_KEYS.REFRESH_TOKEN);
    
    if (!refreshToken) {
      return null;
    }

    try {
      const response = await api.post<TokenResponse>('/auth/refresh', {
        refresh_token: refreshToken,
      });

      const tokens = response.data;

      await setStorageItem(STORAGE_KEYS.ACCESS_TOKEN, tokens.access_token);
      await setStorageItem(STORAGE_KEYS.REFRESH_TOKEN, tokens.refresh_token);

      return tokens;
    } catch {
      // Refresh failed - clear tokens
      await this.logout();
      return null;
    }
  },
};

export default authService;
