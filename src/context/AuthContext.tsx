import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  clearStoredToken,
  getStoredToken,
  proxyApi,
  setStoredToken,
  setUnauthorizedHandler,
} from '../services/proxyApi';
import type { LoginPayload, UserProfile, UserRole } from '../types/proxy.types';
import { MENSAJES_ERROR_USUARIO } from '../../shared/mensajesError';
import { UserFacingError } from '../utils/userFacingError';

export interface AuthContextValue {
  profile: UserProfile | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  role: UserRole | null;
  isConsultant: boolean;
  isMentor: boolean;
  isAdmin: boolean;
  login: (payload: LoginPayload) => Promise<UserProfile>;
  logout: () => void;
  refreshProfile: () => Promise<UserProfile | null>;
  updateLocalProfile: (partial: Partial<UserProfile>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function getHomePathForRole(role: UserRole | null): string {
  switch (role) {
    case 'admin':
      return '/preguntas';
    case 'mentor':
      return '/preguntas';
    case 'consultant':
      return '/mis-preguntas';
    default:
      return '/login';
  }
}

export function getRoleLabel(role: UserRole | null): string {
  switch (role) {
    case 'admin':
      return 'Administrador';
    case 'mentor':
      return 'Mentor';
    case 'consultant':
      return 'Consultor';
    default:
      return 'Invitado';
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);

  const logout = useCallback(() => {
    void proxyApi.logout().catch(() => {});
    clearStoredToken();
    setProfile(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [logout]);

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    const token = getStoredToken();
    if (!token) {
      setProfile(null);
      return null;
    }

    try {
      const userProfile = await proxyApi.getProfile();
      setProfile(userProfile);
      return userProfile;
    } catch {
      clearStoredToken();
      setProfile(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async (): Promise<void> => {
      const token = getStoredToken();
      if (!token) {
        if (active) {
          setIsInitializing(false);
        }
        return;
      }

      try {
        const userProfile = await proxyApi.getProfile();
        if (active) {
          setProfile(userProfile);
        }
      } catch {
        clearStoredToken();
        if (active) {
          setProfile(null);
        }
      } finally {
        if (active) {
          setIsInitializing(false);
        }
      }
    };

    void init();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload): Promise<UserProfile> => {
    const response = await proxyApi.login(payload);
    if (!response.ok || !response.autenticado) {
      const code = response.error?.code;
      if (code === 'EMAIL_NOT_CONFIRMED') {
        throw new UserFacingError(
          'Debes confirmar tu correo electrónico antes de iniciar sesión.',
          403,
          code,
        );
      }
      if (code === 'USUARIO_EXISTENTE') {
        throw new UserFacingError('Este correo ya está registrado.', 409, code);
      }
      if (code === 'INVALID_CREDENTIALS') {
        throw new UserFacingError('Correo o contraseña incorrectos.', 401, code);
      }
      throw new UserFacingError(MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION);
    }

    const token = response.session?.access_token;
    if (!token) {
      throw new UserFacingError(MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION);
    }

    setStoredToken(token, response.session?.expires_in);
    const userProfile = await proxyApi.getProfile();
    setProfile(userProfile);
    return userProfile;
  }, []);

  const updateLocalProfile = useCallback((partial: Partial<UserProfile>) => {
    setProfile((prev) => (prev ? { ...prev, ...partial } : prev));
  }, []);

  const role = profile?.role_name ?? null;

  const value = useMemo<AuthContextValue>(
    () => ({
      profile,
      isAuthenticated: Boolean(profile),
      isInitializing,
      role,
      isConsultant: role === 'consultant',
      isMentor: role === 'mentor' || role === 'admin',
      isAdmin: role === 'admin',
      login,
      logout,
      refreshProfile,
      updateLocalProfile,
    }),
    [profile, isInitializing, role, login, logout, refreshProfile, updateLocalProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de un AuthProvider.');
  }
  return ctx;
}
