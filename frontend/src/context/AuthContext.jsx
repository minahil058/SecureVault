import { useCallback, useEffect, useMemo, useState } from 'react';
import { setUnauthorizedHandler } from '../services/apiClient';
import { clearCsrfToken, refreshCsrfToken } from '../services/csrfService';
import {
  fetchCurrentUser,
  loginRequest,
  logoutRequest,
  registerRequest,
} from '../services/authService';
import { AuthContext } from './authContextObject';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
    });

    return () => {
      setUnauthorizedHandler(null);
    };
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const response = await fetchCurrentUser();
      setUser(response?.data?.user || null);
      return response?.data?.user || null;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;

    fetchCurrentUser()
      .then((response) => {
        if (!active) return;
        setUser(response?.data?.user || null);
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    const response = await registerRequest({ name, email, password });
    const registeredUser = response?.data?.user || null;
    setUser(registeredUser);

    // Replace the pre-auth CSRF token with one bound to the new session.
    try {
      await refreshCsrfToken();
    } catch {
      // A later unsafe request can refresh/retry once via the API client.
    }

    return response;
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const response = await loginRequest({ email, password });
    const authenticatedUser = response?.data?.user || null;
    setUser(authenticatedUser);

    // Replace the pre-auth CSRF token with one bound to the authenticated user.
    try {
      await refreshCsrfToken();
    } catch {
      // A later unsafe request can refresh/retry once via the API client.
    }

    return response;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      clearCsrfToken();
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      register,
      login,
      logout,
      refreshUser,
    }),
    [user, isLoading, register, login, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
