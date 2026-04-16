'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '../../src/lib/auth-context';
import {
  LayoutDashboard, ShoppingCart, Package, Users, FileText,
  Menu, X, LogOut, Store, UserPlus, ChevronRight, CalendarDays, UserCircle,
  Settings, User, Building2, DollarSign, BookOpen, Tag, BarChart3, ArrowLeftRight,
  ReceiptText, Bell, RotateCcw, Receipt, Brain, Palette, ClipboardList, MapPin,
  Book
} from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

// Navigation with module mapping for RBAC
const allNavigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, feature: null, module: 'dashboard' as const },
  { name: 'POS', href: '/pos', icon: ShoppingCart, feature: 'enable_pos' as const, module: 'pos' as const },
  { name: 'Stores', href: '/stores', icon: MapPin, feature: null, module: 'settings' as const },
  { name: 'Inventory', href: '/inventory', icon: Package, feature: 'enable_inventory' as const, module: 'inventory' as const },
  { name: 'Warehouse', href: '/warehouse', icon: Building2, feature: 'enable_warehouse' as const, module: 'warehouse' as const },
  { name: 'Transfers', href: '/transfers', icon: ArrowLeftRight, feature: 'enable_warehouse' as const, module: 'warehouse' as const },
    { name: 'Schedule', href: '/schedule', icon: CalendarDays, feature: 'enable_schedule' as const, module: 'schedule' as const },
    // Employee Schedules page – uses the same feature flag and module as the generic schedule
    { name: 'Employee Schedules', href: '/employee-schedules', icon: CalendarDays, feature: 'enable_schedule' as const, module: 'schedule' as const },
  { name: 'Members', href: '/members', icon: UserCircle, feature: 'enable_members' as const, module: 'members' as const },
  { name: 'Attendance', href: '/attendance', icon: Users, feature: 'enable_attendance' as const, module: 'attendance' as const },
  { name: 'Promotions', href: '/promotions', icon: Tag, feature: 'enable_promotions' as const, module: 'promotions' as const },
  { name: 'Payroll', href: '/payroll', icon: DollarSign, feature: 'enable_payroll' as const, module: 'payroll' as const },
  { name: 'Returns', href: '/returns', icon: RotateCcw, feature: null, module: 'pos' as const },
  { name: 'Transactions', href: '/transactions', icon: ClipboardList, feature: null, module: 'reports' as const },
  { name: 'Reports', href: '/reports', icon: FileText, feature: 'enable_reports' as const, module: 'reports' as const },
  { name: 'Financial', href: '/financial-reports', icon: BarChart3, feature: 'enable_reports' as const, module: 'reports' as const },
  { name: 'Chart of Accounts', href: '/chart-of-accounts', icon: Book, feature: 'enable_chart_of_accounts' as const, module: 'journals' as const },
  { name: 'Journals', href: '/journals', icon: BookOpen, feature: 'enable_journals' as const, module: 'journals' as const },
  { name: 'Receipts', href: '/receipt-templates', icon: ReceiptText, feature: null, module: 'settings' as const },
  { name: 'Tax', href: '/tax', icon: Receipt, feature: null, module: 'settings' as const },
  { name: 'Users', href: '/users', icon: UserPlus, feature: null, module: 'users' as const },
  { name: 'Analytics', href: '/predictive-analytics', icon: Brain, feature: null, module: 'reports' as const },
  { name: 'Settings', href: '/settings', icon: Settings, feature: null, module: 'settings' as const },
];

// Function to apply theme
const applyTheme = (theme: string) => {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else if (theme === 'light') {
    root.classList.remove('dark');
  } else if (theme === 'system') {
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }
};

export default function CompanyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();
  const { user, logout, token } = useAuth();
  const [features, setFeatures] = useState<Record<string, boolean>>({
    enable_pos: true,
    enable_inventory: true,
    enable_attendance: true,
    enable_members: true,
    enable_reports: true,
    enable_schedule: true,
  });
  const [appearance, setAppearance] = useState({ theme: 'light', sidebar_compact: false });
  const [scrolled, setScrolled] = useState(false);
  const [sidebarScrolled, setSidebarScrolled] = useState(false);

  // Initialize from localStorage synchronously
  useEffect(() => {
    try {
      const cachedSettings = localStorage.getItem('pos-settings');
      if (cachedSettings) {
        const settings = JSON.parse(cachedSettings);
        setFeatures(settings || {});
        const newAppearance = {
          theme: settings?.theme || 'light',
          sidebar_compact: settings?.sidebar_compact || false,
        };
        setAppearance(newAppearance);
        // Apply theme immediately
        applyTheme(newAppearance.theme);
      }
    } catch (e) {
      // ignore
    }
  }, []);

  // Fetch settings from server
  useEffect(() => {
    const fetchFeatures = async () => {
      if (!token) return;
      try {
        const response = await fetch(`${API_URL}/api/settings`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (response.ok) {
          const data = await response.json();
          const serverFeatures = data.data || {};
          setFeatures(serverFeatures);
          const serverAppearance = {
            theme: serverFeatures?.theme || 'light',
            sidebar_compact: serverFeatures?.sidebar_compact || false,
          };
          setAppearance(serverAppearance);
          // Apply theme from server
          applyTheme(serverAppearance.theme);
          // Save to localStorage
          localStorage.setItem('pos-settings', JSON.stringify(serverFeatures));
        }
      } catch (error) {
        console.error('Fetch features error:', error);
      }
    };
    fetchFeatures();
  }, [token]);

  // Listen for system theme changes when using 'system' mode
  useEffect(() => {
    if (appearance.theme === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const handleChange = () => applyTheme('system');
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
  }, [appearance.theme]);

  // Scroll detection for header transparency effect
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Sidebar scroll detection for fade effect
  useEffect(() => {
    const sidebarNav = document.querySelector('#sidebar-navigation');
    if (!sidebarNav) return;

    const handleSidebarScroll = () => {
      setSidebarScrolled((sidebarNav as HTMLElement).scrollTop > 5);
    };

    sidebarNav.addEventListener('scroll', handleSidebarScroll, { passive: true });
    return () => sidebarNav.removeEventListener('scroll', handleSidebarScroll);
  }, []);

  const handleLogout = () => {
    logout();
    window.location.href = '/login';
  };

  const { canAccessModule, permissions } = useAuth();
  const canManageUsers = user && ['super_admin', 'admin', 'manager'].includes(user.role);

  // Filter navigation based on feature settings AND RBAC permissions
  const navigation = useMemo(() => {
    return allNavigation.filter(item => {
      // Check feature toggle first
      if (item.feature && features[item.feature] === false) return false;
      
      // Check RBAC permissions (use canAccessModule from auth context)
      if (item.module && !canAccessModule(item.module)) return false;
      
      // Users management requires admin/manager
      if (item.name === 'Users') return canManageUsers;
      
      return true;
    });
  }, [permissions, features, canManageUsers, canAccessModule]);

  // Redirect if current page is disabled (prevent infinite loop)
  const router = useRouter();
  const hasRedirected = useRef(false);

  useEffect(() => {
    if (hasRedirected.current) return;
    
    const currentItem = allNavigation.find(item => item.href === pathname);
    if (!currentItem) return;
    
    // Check feature toggle
    if (currentItem.feature && features[currentItem.feature] === false) {
      hasRedirected.current = true;
      router.replace('/dashboard');
      return;
    }
    
    // Check RBAC permissions
    if (currentItem.module && !canAccessModule(currentItem.module)) {
      hasRedirected.current = true;
      router.replace('/dashboard');
      return;
    }
    
    // Reset redirect flag when pathname changes to a valid page
    hasRedirected.current = false;
  }, [pathname, features, canAccessModule, router]);

  return (
    <div className="h-screen bg-gray-50 dark:bg-gray-900 flex overflow-hidden transition-colors duration-200">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-sm"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar - Fixed position */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 transform transition-all duration-200 ease-in-out lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } ${appearance.sidebar_compact ? 'w-20' : 'w-64'}`}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className={`flex items-center justify-between border-b border-gray-100 dark:border-gray-700 flex-shrink-0 ${appearance.sidebar_compact ? 'p-3 justify-center' : 'p-4'}`}>
            <div className={`flex items-center gap-3 ${appearance.sidebar_compact ? 'justify-center' : ''}`}>
              <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center shadow-sm">
                <Store className="w-5 h-5 text-white" />
              </div>
              {!appearance.sidebar_compact && (
                <div>
                  <span className="font-bold text-gray-900 dark:text-white">Universal POS</span>
                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[120px]">
                    {user?.company_name}
                  </p>
                </div>
              )}
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
            >
              <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
            </button>
          </div>

          {/* Navigation - Scrollable if needed */}
          <nav id="sidebar-navigation" className="flex-1 p-3 space-y-1 overflow-y-auto relative">
            {/* Scroll fade top effect */}
            <div className={`sticky top-0 left-0 right-0 h-4 pointer-events-none z-10 transition-opacity duration-300 ${
              sidebarScrolled ? 'opacity-100' : 'opacity-0'
            }`} style={{
              background: 'linear-gradient(to bottom, var(--tw-bg-opacity, 1) 0%, transparent 100%)'
            }}/>
            {navigation
              .filter(item => item.name !== 'Users' || canManageUsers)
              .map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center rounded-xl text-sm font-medium transition-all ${
                      appearance.sidebar_compact
                        ? 'justify-center p-3'
                        : 'gap-3 px-3 py-2.5'
                    } ${
                      isActive
                        ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 shadow-sm'
                        : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-white'
                    }`}
                    title={appearance.sidebar_compact ? item.name : undefined}
                  >
                    <item.icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-blue-600' : 'text-gray-400'}`} />
                    {!appearance.sidebar_compact && (
                      <>
                        {item.name}
                        {isActive && <ChevronRight className="w-4 h-4 ml-auto" />}
                      </>
                    )}
                  </Link>
                );
              })}
          </nav>

          {/* User section - Fixed at bottom */}
          <div className={`border-t border-gray-100 dark:border-gray-700 shrink-0 ${appearance.sidebar_compact ? 'p-3' : 'p-4'}`}>
            <Link
              href="/profile"
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center bg-gray-50 dark:bg-gray-700 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors cursor-pointer ${
                appearance.sidebar_compact ? 'justify-center p-2' : 'gap-3 p-2'
              }`}
              title={appearance.sidebar_compact ? user?.full_name : undefined}
            >
              <div className="w-10 h-10 bg-gradient-to-br from-blue-100 to-blue-200 rounded-xl flex items-center justify-center shrink-0">
                <span className="text-blue-600 font-semibold">
                  {user?.full_name?.charAt(0)?.toUpperCase()}
                </span>
              </div>
              {!appearance.sidebar_compact && (
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                    {user?.full_name}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 capitalize">{user?.role?.replace('_', ' ')}</p>
                </div>
              )}
              {!appearance.sidebar_compact && <ChevronRight className="w-4 h-4 text-gray-400" />}
            </Link>
            <button
              onClick={handleLogout}
              className="w-full flex mt-2 items-center justify-center gap-2 px-3 py-2.5 text-sm font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-xl hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              {!appearance.sidebar_compact &&
              ("Sign Out") }
            </button>
          </div>
        </div>
      </aside>

      {/* Main content area - Fixed layout */}
      <div className={`flex-1 flex flex-col min-w-0 h-screen transition-all duration-200 ${appearance.sidebar_compact ? 'lg:ml-20' : 'lg:ml-64'}`}>
        {/* Top bar - Fixed */}
        <header className={`sticky top-0 z-40 backdrop-blur-lg border-b flex-shrink-0 transition-all duration-300 ${
          scrolled 
            ? 'bg-white/95 dark:bg-gray-800/95 border-gray-200/90 dark:border-gray-700/90 shadow-sm' 
            : 'bg-white/70 dark:bg-gray-800/70 border-transparent'
        }`}>
          <div className="flex items-center justify-between px-4 py-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl hover:bg-gray-100"
            >
              <Menu className="w-5 h-5 text-gray-600" />
            </button>
            <div className="flex items-center gap-3 ml-auto">
              <span className="text-sm text-gray-500 dark:text-gray-400 hidden sm:inline">
                {user?.store_name || 'All Stores'}
              </span>
              <div className="w-9 h-9 bg-gradient-to-br from-blue-100 to-blue-200 rounded-xl flex items-center justify-center">
                <span className="text-blue-600 text-sm font-semibold">
                  {user?.full_name?.charAt(0)?.toUpperCase()}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Page content - Scrollable */}
        <main className="flex-1 p-4 sm:p-6 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}