'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { connectSocket, joinUserRoom, joinCompanyRoom, disconnectSocket } from './socket';

export interface Permission {
  module: string;
  action: string;
}

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: string;
  company_id: number;
  company_name: string;
  store_id: number | null;
  store_name: string | null;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  permissions: Permission[] | 'all' | null;
  login: (company_key: string, email: string, password: string) => Promise<any>;
  register: (company_key: string, company_name: string, username: string, email: string, password: string, full_name: string) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
  isAuthenticated: boolean;
  hasPermission: (module: string, action: string) => boolean;
  hasAnyPermission: (moduleActions: Array<{ module: string, action: string }>) => boolean;
  canAccessModule: (module: string) => boolean;
  fetchPermissions: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<Permission[] | 'all' | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    const storedPermissions = localStorage.getItem('permissions');
    
    if (storedToken && storedUser) {
      setToken(storedToken);
      const parsedUser = JSON.parse(storedUser);
      setUser(parsedUser);
      
      // Connect WebSocket for existing session
      const socket = connectSocket(storedToken);
      socket.on('connect', () => {
        joinUserRoom(parsedUser.id);
        joinCompanyRoom(parsedUser.company_id);
      });
      
      if (storedPermissions) {
        try {
          const parsedPerms = JSON.parse(storedPermissions);
          setPermissions(parsedPerms);
        } catch {
          setPermissions(storedPermissions === 'all' ? 'all' : null);
        }
      }
    }
    setIsLoading(false);
  }, []);

  const fetchPermissions = useCallback(async () => {
    if (!token) return;
    
    try {
      const response = await fetch(`${API_URL}/api/permissions/my-permissions`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        setPermissions(data.permissions);
        localStorage.setItem('permissions', JSON.stringify(data.permissions));
      }
    } catch (error) {
      console.error('Failed to fetch permissions:', error);
      // Default to role-based permissions
      if (user?.role === 'admin' || user?.role === 'manager') {
        setPermissions('all');
      }
    }
  }, [token, user]);

  // Fetch permissions when user logs in
  useEffect(() => {
    if (user && token && !permissions) {
      fetchPermissions();
    }
  }, [user, token, fetchPermissions, permissions]);

  const login = useCallback(async (company_key: string, email: string, password: string) => {
    const response = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ company_key, email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Login failed');
    }

    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));

    // Connect WebSocket and join user room
    setTimeout(() => {
      const socket = connectSocket(data.token);
      socket.on('connect', () => {
        joinUserRoom(data.user.id);
        joinCompanyRoom(data.user.company_id);
      });
    }, 200);

    // Fetch permissions after login
    setTimeout(() => fetchPermissions(), 100);

    // Return user data for redirect logic
    return data.user;
  }, [fetchPermissions]);

  const register = useCallback(async (company_key: string, company_name: string, username: string, email: string, password: string, full_name: string) => {
    const response = await fetch(`${API_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ company_key, company_name, username, email, password, full_name, role: 'admin' })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Registration failed');
    }

    return data;
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setPermissions(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('permissions');
    disconnectSocket();
  }, []);

  // Check if user has a specific permission
  const hasPermission = useCallback((module: string, action: string): boolean => {
    if (!permissions) return false;
    if (permissions === 'all') return true;
    
    return permissions.some(
      (p: Permission) => p.module === module && p.action === action
    );
  }, [permissions]);

  // Check if user has ANY of the given permissions
  const hasAnyPermission = useCallback((moduleActions: Array<{ module: string, action: string }>): boolean => {
    if (!permissions) return false;
    if (permissions === 'all') return true;
    
    return moduleActions.some(({ module, action }) =>
      permissions.some((p: Permission) => p.module === module && p.action === action)
    );
  }, [permissions]);

  // Check if user can access a module at all
  const canAccessModule = useCallback((module: string): boolean => {
    if (!permissions) return false;
    if (permissions === 'all') return true;
    
    return permissions.some((p: Permission) => p.module === module);
  }, [permissions]);

  const isAuthenticated = !!user && !!token;

  return (
    <AuthContext.Provider value={{ 
      user, 
      token, 
      permissions,
      login, 
      register, 
      logout, 
      isLoading,
      isAuthenticated,
      hasPermission,
      hasAnyPermission,
      canAccessModule,
      fetchPermissions
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}