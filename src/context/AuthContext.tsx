import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  authService,
  getStoredToken,
  registerUnauthorizedHandler,
  setStoredToken,
  type BackendUser,
  type LoginPayload,
  type RegisterPayload,
  type UserUpdatePayload,
} from '../services';

export interface AuthContextValue {
  user: BackendUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  authMessage: string | null;
  clearAuthMessage: () => void;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (payload: UserUpdatePayload) => Promise<BackendUser>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [user, setUser] = useState<BackendUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(getStoredToken()));
  const [authMessage, setAuthMessage] = useState<string | null>(null);

  const clearSession = useCallback((message?: string) => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    if (message) setAuthMessage(message);
  }, []);

  // Automatically clear session if any protected API call returns 401
  useEffect(() => {
    registerUnauthorizedHandler(() => {
      clearSession('Your session expired. Please sign in again.');
    });
    return () => registerUnauthorizedHandler(null);
  }, [clearSession]);

  // Restore session on initial app load when a JWT exists in localStorage
  useEffect(() => {
    const existingToken = getStoredToken();
    if (!existingToken) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    void authService
      .getMe()
      .then((me) => {
        if (!cancelled) {
          setUser(me);
          setToken(existingToken);
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearSession();
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  const login = useCallback(async (payload: LoginPayload) => {
    const res = await authService.login(payload);
    setStoredToken(res.access_token);
    setToken(res.access_token);
    setUser(res.user);
    setAuthMessage('Welcome back! Signed in successfully.');
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const res = await authService.register(payload);
    setStoredToken(res.access_token);
    setToken(res.access_token);
    setUser(res.user);
    setAuthMessage('Account created! Welcome to NexusAI.');
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await authService.logout();
      }
    } catch {
      // Always clean up local session even if server logout call fails
    } finally {
      clearSession('You have been signed out.');
    }
  }, [clearSession]);

  const updateProfile = useCallback(async (payload: UserUpdatePayload): Promise<BackendUser> => {
    const updated = await authService.updateProfile(payload);
    setUser(updated);
    return updated;
  }, []);

  const refreshUser = useCallback(async () => {
    if (!getStoredToken()) return;
    const me = await authService.getMe();
    setUser(me);
  }, []);

  const clearAuthMessage = useCallback(() => setAuthMessage(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user && token),
      isLoading,
      authMessage,
      clearAuthMessage,
      login,
      register,
      logout,
      updateProfile,
      refreshUser,
    }),
    [
      user,
      token,
      isLoading,
      authMessage,
      clearAuthMessage,
      login,
      register,
      logout,
      updateProfile,
      refreshUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
