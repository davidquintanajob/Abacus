'use client';

import React, { createContext, useState, useContext, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import api from '../lib/api';

const AuthContext = createContext<any>(null);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [token, setToken] = useState<string | null>(null);
  const [config, setConfig] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isOfflineMode, setIsOfflineMode] = useState(false);

  // Log when config changes
  useEffect(() => {
    if (config) {
      console.log('[AuthContext] Config changed, productoAccessLevels:', config.productoAccessLevels);
    }
  }, [config]);

  useEffect(() => {
    checkAuth();

    // Listen for config updates from configuracion page
    const handleConfigUpdate = () => {
      console.log('[AuthContext] configUpdated event received');
      const storedConfig = localStorage.getItem('appConfig');
      if (storedConfig) {
        const parsedConfig = JSON.parse(storedConfig);
        console.log('[AuthContext] Updating config:', parsedConfig);
        console.log('[AuthContext] productoAccessLevels in new config:', parsedConfig.productoAccessLevels);
        setConfig(parsedConfig);
        console.log('[AuthContext] Config state updated');
      }
    };

    window.addEventListener('configUpdated', handleConfigUpdate);

    return () => {
      window.removeEventListener('configUpdated', handleConfigUpdate);
    };
  }, []);

  useEffect(() => {
    if (!isLoading && !user && typeof window !== 'undefined') {
      const currentPath = window.location.pathname;
      if (currentPath !== '/login' && currentPath !== '/password-recovery') {
        router.push('/login');
      }
    }
  }, [isLoading, user, router]);

  const checkAuth = () => {
    try {
      if (typeof window !== 'undefined') {
        const storedToken = localStorage.getItem('token');
        const storedUser = localStorage.getItem('user');
        const storedConfig = localStorage.getItem('appConfig');

        console.log('[AuthContext] checkAuth - storedConfig:', storedConfig ? JSON.parse(storedConfig).productoAccessLevels : 'null');

        // Limpiar datos si el token está vacío o es null
        if (!storedToken || storedToken === 'null' || storedToken === 'undefined') {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          localStorage.removeItem('appConfig');
          setToken(null);
          setUser(null);
          setConfig(null);
          setIsLoading(false);
          return;
        }

        if (storedToken && storedUser) {
          try {
            const parsedUser = JSON.parse(storedUser);
            setToken(storedToken);
            setUser(parsedUser);
            if (storedConfig) {
              setConfig(JSON.parse(storedConfig));
            }
          } catch (e) {
            // Si hay error al parsear el user, limpiar localStorage
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            localStorage.removeItem('appConfig');
            setToken(null);
            setUser(null);
            setConfig(null);
          }
        }
      }
    } catch (error) {
      // Error checking auth - limpiar localStorage por seguridad
      if (typeof window !== 'undefined') {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        localStorage.removeItem('appConfig');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (nombre_usuario: string, contrasenna: string) => {
    try {
      const response = await api.post('/usuario/login', {
        nombre_usuario,
        contrasenna,
      });

      const { usuario, token: newToken } = response.data;

      if (usuario.estado === 'Inactivo' || usuario.activo === false) {
        return {
          success: false,
          error: 'Tu usuario está inactivo. Contacta al administrador.',
          code: 403,
        };
      }

      setUser(usuario);
      setToken(newToken);
      setIsOfflineMode(false);

      if (typeof window !== 'undefined') {
        localStorage.setItem('token', newToken);
        localStorage.setItem('user', JSON.stringify(usuario));
      }

      // Load config from server after login (like APK does)
      try {
        const configResponse = await api.get('/config');
        const configData = configResponse.data;
        setConfig(configData);
        if (typeof window !== 'undefined') {
          localStorage.setItem('appConfig', JSON.stringify(configData));
        }
      } catch (configError) {
        console.error('[AuthContext] Error loading config after login:', configError);
      }

      return { success: true };
    } catch (error: any) {
      return {
        success: false,
        error: error.response?.data?.errors?.[0] || error.response?.data?.message || error.message || 'Error al iniciar sesión',
        code: error.response?.status ?? null,
      };
    }
  };

  const logout = async () => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
        localStorage.removeItem('appConfig');
      }
      setUser(null);
      setToken(null);
      setConfig(null);
      router.push('/login');
    } catch (error) {
      // Error logging out
    }
  };

  const productoAccessLevelsValue = useMemo(() => config?.productoAccessLevels || {
    dependiente: 'none',
    almacenero: 'none',
    economico: 'none',
  }, [config?.productoAccessLevels]);

  // Log what's being exposed in the context
  useEffect(() => {
    console.log('[AuthContext] productoAccessLevels exposed in context:', productoAccessLevelsValue);
  }, [productoAccessLevelsValue]);

  const value = useMemo(() => ({
    user,
    token,
    config,
    isLoading,
    isAuthenticated: !!user,
    login,
    logout,
    isOfflineMode,
    setOfflineMode: setIsOfflineMode,
    permissions: config?.permissions || {
      dependiente: false,
      almacenero: false,
      economico: false,
    },
    productoAccessLevels: productoAccessLevelsValue,
    productoManagePermissions: config?.productoManagePermissions || {
      dependiente: false,
      almacenero: false,
      economico: false,
    },
    entradaAccessLevels: config?.entradaAccessLevels || {
      dependiente: 'none',
      almacenero: 'none',
      economico: 'none',
    },
    entradaManagePermissions: config?.entradaManagePermissions || {
      dependiente: false,
      almacenero: false,
      economico: false,
    },
    salidaAccessLevels: config?.salidaAccessLevels || {
      dependiente: 'none',
      almacenero: 'none',
      economico: 'none',
    },
    salidaManagePermissions: config?.salidaManagePermissions || {
      dependiente: false,
      almacenero: false,
      economico: false,
    },
    operacionAccessLevels: config?.operacionAccessLevels || {
      dependiente: 'none',
      almacenero: 'none',
      economico: 'none',
    },
    operacionManagePermissions: config?.operacionManagePermissions || {
      dependiente: false,
      almacenero: false,
      economico: false,
    },
    ventaAccessLevels: config?.ventaAccessLevels || {
      dependiente: 'none',
      almacenero: 'none',
      economico: 'none',
    },
    ventaManagePermissions: config?.ventaManagePermissions || {
      dependiente: false,
      almacenero: false,
      economico: false,
    },
    movimientoAccessLevels: config?.movimientoAccessLevels || {
      dependiente: 'none',
      almacenero: 'none',
      economico: 'none',
    },
    movimientoManagePermissions: config?.movimientoManagePermissions || {
      dependiente: false,
      almacenero: false,
      economico: false,
    },
    deudaAccessLevels: config?.deudaAccessLevels || {
      dependiente: 'none',
      almacenero: 'none',
      economico: 'none',
    },
    deudaManagePermissions: config?.deudaManagePermissions || {
      dependiente: false,
      almacenero: false,
      economico: false,
    },
    clienteManagePermissions: config?.clienteManagePermissions || {
      dependiente: false,
      almacenero: false,
      economico: false,
    },
    deudaConfigPermissions: config?.deudaConfigPermissions || {
      dependiente: false,
      almacenero: false,
      economico: false,
    },
  }), [user, token, config, isLoading, isOfflineMode, productoAccessLevelsValue]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};