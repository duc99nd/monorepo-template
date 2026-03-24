'use client';

import { apiClient } from '@/lib/api';
import { useAuthStore } from '@/lib/stores/auth';
import Cookies from 'js-cookie';

export function useAuth() {
  const { user, isAuthenticated, setUser, logout: clearAuth } = useAuthStore();

  const login = async (email: string, password: string) => {
    const response = await apiClient.post('/api/v1/auth/login', { email, password });
    const { accessToken, user: userData } = response.data;
    Cookies.set('access_token', accessToken, { expires: 7 });
    setUser(userData);
    return userData;
  };

  const register = async (data: { email: string; password: string; name?: string }) => {
    const response = await apiClient.post('/api/v1/auth/register', data);
    return response.data;
  };

  const logout = async () => {
    try {
      await apiClient.post('/api/v1/auth/logout');
    } finally {
      Cookies.remove('access_token');
      clearAuth();
    }
  };

  const refreshProfile = async () => {
    try {
      const response = await apiClient.get('/api/v1/auth/profile');
      setUser(response.data);
      return response.data;
    } catch {
      clearAuth();
      return null;
    }
  };

  return {
    user,
    isAuthenticated,
    login,
    register,
    logout,
    refreshProfile,
  };
}
