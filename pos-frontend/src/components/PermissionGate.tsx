'use client';

import { useAuth } from '../lib/auth-context';
import { ReactNode } from 'react';

interface PermissionGateProps {
  module: string;
  action: string;
  children: ReactNode;
  fallback?: ReactNode;
}

// Component untuk menunjukkan konten hanya jika user punya permission
export default function PermissionGate({ module, action, children, fallback }: PermissionGateProps) {
  const { hasPermission, permissions } = useAuth();

  if (!hasPermission(module, action)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}

// HOC untuk protect halaman/ komponen
export function withPermission<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  module: string,
  action: string,
  redirectTo?: string
) {
  return function WithPermissionComponent(props: P) {
    const { hasPermission, canAccessModule } = useAuth();

    if (!hasPermission(module, action)) {
      if (typeof window !== 'undefined') {
        window.location.href = redirectTo || '/dashboard';
      }
      return null;
    }

    return <WrappedComponent {...props} />;
  };
}

// Hook untuk multiple permission checking
export function usePermissions() {
  const { hasPermission, hasAnyPermission, canAccessModule, permissions } = useAuth();

  return {
    hasPermission,
    hasAnyPermission,
    canAccessModule,
    permissions,
    isAdminOrManager: permissions === 'all'
  };
}