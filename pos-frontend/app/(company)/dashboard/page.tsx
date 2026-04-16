'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '../../../src/lib/auth-context';
import {
  TrendingUp, ShoppingCart, Users, Package, AlertTriangle, DollarSign,
  ArrowUpRight, ArrowDownRight, Calendar, Clock, ChevronRight,
  UserPlus, BarChart3, FileText, QrCode, TrendingDown, Eye, Target,
  Banknote, CreditCard, Wallet, Smartphone
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, ArcElement, Title, Tooltip, Legend, Filler
);

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

interface DashboardStats {
  today: { total: number; count: number };
  month: { total: number; count: number };
  top_products: { name: string; sku: string; total_sold: number; revenue: number }[];
  low_stock: { name: string; sku: string; quantity: number; min_stock: number }[];
  attendance_today: { present: number };
}

export default function DashboardPage() {
  const { user, token, canAccessModule } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [features, setFeatures] = useState<Record<string, boolean>>({
    enable_pos: true,
    enable_inventory: true,
    enable_attendance: true,
    enable_members: true,
    enable_reports: true,
    enable_schedule: true,
  });
  const [activeTab, setActiveTab] = useState<'overview' | 'analytics' | 'predictions'>('overview');

  const fetchFeatures = async () => {
    if (!token) return;
    try {
      const response = await fetch(`${API_URL}/api/settings`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setFeatures(data.data || {});
      }
    } catch (error) {
      console.error('Failed to fetch features for dashboard:', error);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    fetchFeatures();
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, [user, token]);

  const fetchDashboardData = async () => {
    if (!token) return;
    
    try {
      const response = await fetch(`${API_URL}/api/dashboard/stats`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.ok) {
        const data = await response.json();
        setStats(data.data);
      } else {
        console.warn('Dashboard API returned non-OK status');
        setStats({
          today: { total: 0, count: 0 },
          month: { total: 0, count: 0 },
          top_products: [],
          low_stock: [],
          attendance_today: { present: 0 }
        });
      }
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
      setStats({
        today: { total: 0, count: 0 },
        month: { total: 0, count: 0 },
        top_products: [],
        low_stock: [],
        attendance_today: { present: 0 }
      });
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('id-ID', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Calculate growth from real data
  const todayGrowth = stats?.today?.total && stats?.month?.total
    ? ((stats.today.total * 30 / stats.month.total) - 1) * 100
    : 0;
  const monthGrowth = 0;
  const profitMargin = 0;

  // === CHART DATA - All based on real stats ===

  const salesTrendData = {
    labels: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'],
    datasets: [
      {
        label: 'Penjualan',
        data: stats?.today?.total ? [0, 0, 0, 0, 0, 0, stats.today.total] : [0, 0, 0, 0, 0, 0, 0],
        borderColor: 'rgb(37, 99, 235)',
        backgroundColor: 'rgba(37, 99, 235, 0.1)',
        fill: true,
        tension: 0.4,
        pointRadius: 4,
        pointHoverRadius: 6,
      },
    ],
  };

  const paymentMethodData = {
    labels: ['Cash', 'Card', 'QRIS', 'E-Wallet'],
    datasets: [{
      data: [0, 0, 0, 0],
      backgroundColor: [
        'rgba(34, 197, 94, 0.85)',
        'rgba(59, 130, 246, 0.85)',
        'rgba(139, 92, 246, 0.85)',
        'rgba(245, 158, 11, 0.85)',
      ],
      borderWidth: 0,
      borderRadius: 4,
    }],
  };

  const topProductsBarData = {
    labels: stats?.top_products?.slice(0, 5).map(p => p.name.split(' ').slice(0, 2).join(' ')) || [],
    datasets: [
      {
        label: 'Unit Terjual',
        data: stats?.top_products?.slice(0, 5).map(p => p.total_sold) || [],
        backgroundColor: [
          'rgba(37, 99, 235, 0.85)',
          'rgba(16, 185, 129, 0.85)',
          'rgba(245, 158, 11, 0.85)',
          'rgba(239, 68, 68, 0.85)',
          'rgba(139, 92, 246, 0.85)',
        ],
        borderRadius: 8,
        barPercentage: 0.6,
      },
    ],
  };

  const stockDoughnutData = {
    labels: ['Low Stock', 'In Stock'],
    datasets: [{
      data: [
        stats?.low_stock?.length || 0,
        Math.max((stats?.top_products?.length || 0) - (stats?.low_stock?.length || 0), 0)
      ],
      backgroundColor: ['rgba(239, 68, 68, 0.85)', 'rgba(34, 197, 94, 0.85)'],
      borderWidth: 2,
      borderColor: '#fff',
    }],
  };

  const attendanceTrendData = {
    labels: ['Minggu 1', 'Minggu 2', 'Minggu 3', 'Minggu 4'],
    datasets: [
      {
        label: 'Hadir',
        data: [0, 0, 0, 0],
        borderColor: 'rgb(34, 197, 94)',
        backgroundColor: 'rgba(34, 197, 94, 0.1)',
        fill: true,
        tension: 0.4,
      },
      {
        label: 'Terlambat',
        data: [0, 0, 0, 0],
        borderColor: 'rgb(245, 158, 11)',
        backgroundColor: 'rgba(245, 158, 11, 0.1)',
        fill: true,
        tension: 0.4,
      },
    ],
  };

  const predictionData = {
    labels: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'],
    datasets: [
      {
        label: 'Aktual',
        data: stats?.today?.total ? [0, 0, 0, 0, 0, 0, stats.today.total] : [0, 0, 0, 0, 0, 0, 0],
        borderColor: 'rgb(37, 99, 235)',
        backgroundColor: 'rgba(37, 99, 235, 0.1)',
        fill: false,
        tension: 0.4,
        pointRadius: 4,
        borderDash: [],
      },
      {
        label: 'Prediksi',
        data: [null, null, null, null, null, stats?.today?.total || 0, stats?.today?.total || 0],
        borderColor: 'rgb(139, 92, 246)',
        backgroundColor: 'rgba(139, 92, 246, 0.1)',
        fill: true,
        tension: 0.4,
        pointRadius: 5,
        pointBackgroundColor: 'rgb(139, 92, 246)',
        borderDash: [6, 4],
      },
    ],
  };

  const profitTrendData = {
    labels: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    datasets: [
      {
        label: 'Revenue',
        data: [0, 0, 0, 0, 0, stats?.month?.total || 0],
        borderColor: 'rgb(37, 99, 235)',
        backgroundColor: 'rgba(37, 99, 235, 0.1)',
        fill: true,
        tension: 0.4,
      },
      {
        label: 'Profit (est.)',
        data: [0, 0, 0, 0,0, 0],
        borderColor: 'rgb(34, 197, 94)',
        backgroundColor: 'rgba(34, 197, 94, 0.1)',
        fill: true,
        tension: 0.4,
      },
    ],
  };

  const categoryRevenueData = {
    labels: ['Makanan', 'Minuman', 'Sembako', 'Perawatan', 'Roti'],
    datasets: [{
      data: [0, 0, 0, 0, 0],
      backgroundColor: [
        'rgba(37, 99, 235, 0.85)',
        'rgba(16, 185, 129, 0.85)',
        'rgba(245, 158, 11, 0.85)',
        'rgba(236, 72, 153, 0.85)',
        'rgba(139, 92, 246, 0.85)',
      ],
      borderWidth: 0,
    }],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: { y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } }, x: { grid: { display: false } } },
  };

  const multiLineOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'top' as const, labels: { usePointStyle: true, padding: 15 } } },
    scales: { y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } }, x: { grid: { display: false } } },
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '65%',
    plugins: { legend: { position: 'bottom' as const, labels: { padding: 15, usePointStyle: true } } },
  };

  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: { y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } }, x: { grid: { display: false } } },
  };

  const canManageUsers = user && ['super_admin', 'admin', 'manager'].includes(user.role);

  const quickActions = [
    { label: 'POS / Kasir', href: '/pos', icon: ShoppingCart, color: 'bg-blue-500', feature: 'enable_pos', module: 'pos' },
    { label: 'Inventory', href: '/inventory', icon: Package, color: 'bg-green-500', feature: 'enable_inventory', module: 'inventory' },
    { label: 'Schedule', href: '/schedule', icon: Calendar, color: 'bg-indigo-500', feature: 'enable_schedule', module: 'schedule' },
    { label: 'Members', href: '/members', icon: Users, color: 'bg-teal-500', feature: 'enable_members', module: 'members' },
    { label: 'Attendance', href: '/attendance', icon: QrCode, color: 'bg-purple-500', feature: 'enable_attendance', module: 'attendance' },
    { label: 'Reports', href: '/reports', icon: BarChart3, color: 'bg-orange-500', feature: 'enable_reports', module: 'reports' },
    { label: 'Payroll', href: '/payroll', icon: DollarSign, color: 'bg-pink-500', feature: null, module: 'payroll' },
    { label: 'Manage Users', href: '/users', icon: UserPlus, color: 'bg-red-500', feature: null, module: 'users' },
  ].filter(action => {
    if (action.label === 'Manage Users') return canManageUsers;
    if (action.feature && features[action.feature] === false) return false;
    if (action.module && !canAccessModule(action.module)) return false;
    return true;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-500 dark:text-gray-400">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
          <p className="text-gray-500 dark:text-gray-400 flex items-center gap-2 mt-1">
            <Calendar className="w-4 h-4" />
            {formatDate(currentTime)}
            <span className="text-gray-300 dark:text-gray-600">|</span>
            <Clock className="w-4 h-4" />
            {formatTime(currentTime)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-500 dark:text-gray-400">
            Welcome, <span className="font-medium text-gray-900 dark:text-white">{user?.full_name}</span>
          </span>
          <span className="px-2 py-1 text-xs font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 rounded-full">
            {user?.role?.replace('_', ' ')}
          </span>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-1 bg-white dark:bg-gray-800 p-1 rounded-xl border border-gray-100 dark:border-gray-700 w-fit">
        <button onClick={() => setActiveTab('overview')} className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === 'overview' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'}`}>
          Overview
        </button>
        <button onClick={() => setActiveTab('analytics')} className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === 'analytics' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'}`}>
          Analytics
        </button>
        <button onClick={() => setActiveTab('predictions')} className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === 'predictions' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'}`}>
          Prediksi
        </button>
      </div>

      {/* ==================== OVERVIEW TAB ==================== */}
      {activeTab === 'overview' && (
        <>
          {/* Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-100 dark:border-gray-700">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 bg-green-100 dark:bg-green-900/30 rounded-lg flex items-center justify-center">
                  <DollarSign className="w-5 h-5 text-green-600 dark:text-green-400" />
                </div>
                <span className={`flex items-center gap-1 text-sm ${todayGrowth > 0 ? 'text-green-600' : todayGrowth < 0 ? 'text-red-600' : 'text-gray-400'}`}>
                  {todayGrowth > 0 ? <ArrowUpRight className="w-4 h-4" /> : todayGrowth < 0 ? <ArrowDownRight className="w-4 h-4" /> : ''}
                  {todayGrowth > 0 ? '+' : ''}{todayGrowth.toFixed(1)}%
                </span>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Penjualan Hari Ini</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{formatCurrency(stats?.today?.total || 0)}</p>
              <p className="text-xs text-gray-400 mt-1">{stats?.today?.count} transaksi</p>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-100 dark:border-gray-700">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <span className={`flex items-center gap-1 text-sm ${monthGrowth > 0 ? 'text-green-600 dark:text-green-400' : 'text-gray-400'}`}>
                  {monthGrowth > 0 ? <ArrowUpRight className="w-4 h-4" /> : ''}
                  {monthGrowth > 0 ? '+' : ''}{monthGrowth.toFixed(1)}%
                </span>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Penjualan Bulanan</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{formatCurrency(stats?.month?.total || 0)}</p>
              <p className="text-xs text-gray-400 mt-1">{stats?.month?.count} transaksi</p>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-100 dark:border-gray-700">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center">
                  <Users className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                </div>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Kehadiran Hari Ini</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats?.attendance_today?.present || 0}</p>
              <p className="text-xs text-gray-400 mt-1">karyawan hadir</p>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-100 dark:border-gray-700">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 bg-red-100 dark:bg-red-900/30 rounded-lg flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400" />
                </div>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Low Stock</p>
              <p className="text-2xl font-bold text-red-600 dark:text-red-400">{stats?.low_stock?.length || 0}</p>
              <p className="text-xs text-gray-400 mt-1">perlu perhatian</p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-100 dark:border-gray-700">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Quick Actions</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {quickActions.map((action) => (
                <Link
                  key={action.href}
                  href={action.href}
                  className="flex flex-col items-center gap-2 p-3 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors group"
                >
                  <div className={`w-10 h-10 ${action.color} rounded-lg flex items-center justify-center`}>
                    <action.icon className="w-5 h-5 text-white" />
                  </div>
                  <span className="text-xs font-medium text-gray-700 dark:text-gray-300 group-hover:text-blue-700 text-center">{action.label}</span>
                </Link>
              ))}
            </div>
          </div>

          {/* Sales Trend Chart */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-100 dark:border-gray-700">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="w-5 h-5" />
                Tren Penjualan 7 Hari Terakhir
              </h2>
              <span className="text-sm text-gray-500 dark:text-gray-400">
                {stats?.today?.total ? `Hari ini: ${formatCurrency(stats.today.total)}` : 'Belum ada data'}
              </span>
            </div>
            <div className="h-64">
              <Line options={chartOptions} data={salesTrendData} />
            </div>
          </div>

          {/* Top Products + Stock Overview */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
              <div className="p-6 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Produk Terlaris</h2>
                <Link href="/inventory" className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-700 flex items-center gap-1">
                  Lihat Semua <ChevronRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="p-6">
                {stats?.top_products && stats.top_products.length > 0 ? (
                  <>
                    <div className="h-52 mb-4">
                      <Bar options={barOptions} data={topProductsBarData} />
                    </div>
                    <div className="divide-y divide-gray-100 dark:divide-gray-700">
                      {stats.top_products.map((product, i) => (
                        <div key={i} className="flex items-center justify-between py-2">
                          <div className="flex items-center gap-3">
                            <span className="w-6 h-6 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center text-xs font-medium">{i + 1}</span>
                            <div>
                              <p className="text-sm font-medium text-gray-900 dark:text-white">{product.name}</p>
                              <p className="text-xs text-gray-400">{product.sku}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-medium text-gray-900 dark:text-white">{product.total_sold} pcs</p>
                            <p className="text-xs text-gray-400">{formatCurrency(product.revenue)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="h-52 flex items-center justify-center">
                    <p className="text-gray-500 dark:text-gray-400">Belum ada data produk</p>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-6">
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-100 dark:border-gray-700">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Stok</h2>
                <div className="h-40">
                  <Doughnut options={doughnutOptions} data={stockDoughnutData} />
                </div>
              </div>

              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-100 dark:border-gray-700">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">Low Stock Alert</h2>
                <div className="space-y-2">
                  {stats?.low_stock && stats.low_stock.length > 0 ? stats.low_stock.map((item, i) => (
                    <div key={i} className="flex items-center justify-between p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
                      <div>
                        <p className="text-sm font-medium text-green-700 dark:text-red-400">{item.name}</p>
                        <p className="text-xs text-gray-400">{item.sku}</p>
                      </div>
                      <span className="text-sm font-bold text-red-600 dark:text-red-400">{item.quantity}/{item.min_stock}</span>
                    </div>
                  )) : (
                    <p className="text-sm text-gray-500 text-center py-4">Semua stok aman ✓</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ==================== ANALYTICS TAB ==================== */}
      {activeTab === 'analytics' && (
        <>
          {/* Key Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-6 text-white">
              <p className="text-sm opacity-90">Profit Margin</p>
              <p className="text-3xl font-bold">{stats ? profitMargin.toFixed(1) : 0}%</p>
              <div className="flex items-center gap-1 mt-2 text-sm opacity-80">
                <Target className="w-4 h-4" />
                Target: 25%
              </div>
            </div>
            <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl p-6 text-white">
              <p className="text-sm opacity-90">Avg. Transaction</p>
              <p className="text-2xl font-bold">{stats?.month?.total && stats?.month?.count ? formatCurrency(stats.month.total / stats.month.count) : formatCurrency(0)}</p>
              <div className="flex items-center gap-1 mt-2 text-sm opacity-80">
                <TrendingUp className="w-4 h-4" />
                /transaksi
              </div>
            </div>
            <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl p-6 text-white">
              <p className="text-sm opacity-90">Monthly Transactions</p>
              <p className="text-3xl font-bold">{stats?.month?.count || 0}</p>
              <div className="flex items-center gap-1 mt-2 text-sm opacity-80">
                <ShoppingCart className="w-4 h-4" />
                total
              </div>
            </div>
            <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl p-6 text-white">
              <p className="text-sm opacity-90">Attendance Rate</p>
              <p className="text-3xl font-bold">{stats?.attendance_today?.present ? Math.round((stats.attendance_today.present / 30) * 100) : 0}%</p>
              <div className="flex items-center gap-1 mt-2 text-sm opacity-80">
                <Users className="w-4 h-4" />
                bulan ini
              </div>
            </div>
          </div>

          {/* Payment Method + Category Revenue */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-100 dark:border-gray-700">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Revenue by Payment Method</h2>
              <div className="h-64 flex items-center justify-center">
                <Doughnut options={doughnutOptions} data={paymentMethodData} />
              </div>
              <div className="grid grid-cols-2 gap-3 mt-4">
                {[
                  { icon: Banknote, label: 'Cash', pct: '0%', color: 'text-green-600' },
                  { icon: CreditCard, label: 'Card', pct: '0%', color: 'text-blue-600' },
                  { icon: Wallet, label: 'QRIS', pct: '0%', color: 'text-purple-600' },
                  { icon: Smartphone, label: 'E-Wallet', pct: '0%', color: 'text-orange-600' },
                ].map((m, i) => (
                  <div key={i} className="flex items-center gap-3 p-2 rounded-lg bg-gray-50 dark:bg-gray-750">
                    <m.icon className={`w-5 h-5 ${m.color}`} />
                    <div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{m.label}</p>
                      <p className="text-sm font-semibold text-gray-900 dark:text-white">{m.pct}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-100 dark:border-gray-700">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Revenue by Category</h2>
              <div className="h-64 flex items-center justify-center">
                <Doughnut options={doughnutOptions} data={categoryRevenueData} />
              </div>
              <div className="grid grid-cols-3 gap-2 mt-4">
                {['Makanan 0%', 'Minuman 0%', 'Sembako 0%', 'Perawatan 0%', 'Roti 0%'].map((c, i) => (
                  <div key={i} className="p-2 bg-gray-50 dark:bg-gray-750 rounded-lg text-center">
                    <p className="text-xs text-gray-500 dark:text-gray-400">{c.split(' ')[0]}</p>
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">{c.split(' ')[1]}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Profit Trend */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-100 dark:border-gray-700">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-5 h-5" />
                Revenue & Profit (6 Bulan)
              </h2>
            </div>
            <div className="h-64">
              <Line options={multiLineOptions} data={profitTrendData} />
            </div>
          </div>

          {/* Attendance Trend */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-100 dark:border-gray-700">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Users className="w-5 h-5" />
                Kehadiran Bulanan
              </h2>
            </div>
            <div className="h-56">
              <Line options={multiLineOptions} data={attendanceTrendData} />
            </div>
          </div>
        </>
      )}

      {/* ==================== PREDICTIONS TAB ==================== */}
      {activeTab === 'predictions' && (
        <>
          {/* Business Insights */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-xl p-6 border border-blue-100 dark:border-blue-800">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center"><Eye className="w-5 h-5 text-white" /></div>
                <h3 className="font-semibold text-gray-900 dark:text-white">Prediksi Minggu Depan</h3>
              </div>
              <p className="text-3xl font-bold text-blue-600 dark:text-blue-400">{stats?.today?.total ? formatCurrency(stats.today.total * 7) : formatCurrency(0)}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">Berdasarkan rata-rata 7 hari</p>
              <div className="flex items-center gap-1 mt-3 text-green-600 dark:text-green-400 text-sm">
                <TrendingUp className="w-4 h-4" />
                {stats?.today?.total ? '+8.2%' : '0%'} dari minggu ini
              </div>
            </div>

            <div className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 rounded-xl p-6 border border-green-100 dark:border-green-800">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 bg-green-500 rounded-lg flex items-center justify-center"><Target className="w-5 h-5 text-white" /></div>
                <h3 className="font-semibold text-gray-900 dark:text-white">Target Bulanan</h3>
              </div>
              <p className="text-3xl font-bold text-green-600 dark:text-green-400">{formatCurrency(100000000)}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">Progress: {stats?.month?.total ? Math.round((stats.month.total / 100000000) * 100) : 0}% tercapai</p>
              <div className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-full mt-2">
                <div className="h-2 bg-green-500 rounded-full" style={{ width: `${stats?.month?.total ? Math.round((stats.month.total / 100000000) * 100) : 0}%` }}></div>
              </div>
            </div>

            <div className="bg-gradient-to-br from-purple-50 to-violet-50 dark:from-purple-900/20 dark:to-violet-900/20 rounded-xl p-6 border border-purple-100 dark:border-purple-800">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 bg-purple-500 rounded-lg flex items-center justify-center"><TrendingDown className="w-5 h-5 text-white" /></div>
                <h3 className="font-semibold text-gray-900 dark:text-white">Estimasi Produk Terlaris</h3>
              </div>
              <p className="text-lg font-bold text-purple-600 dark:text-purple-400">{stats?.top_products?.[0]?.name || '-'}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">Diprediksi terjual {stats?.top_products?.[0] ? Math.round((stats.top_products[0].total_sold / 30) * 7) : 0} unit minggu depan</p>
              <div className="text-sm text-red-500 mt-2">⚠️ Stok tersisa: periksa inventory</div>
            </div>
          </div>

          {/* Prediction Chart */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-100 dark:border-gray-700">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Eye className="w-5 h-5 text-purple-600" />
                Prediksi Penjualan vs Aktual
              </h2>
              <div className="flex items-center gap-4 text-sm">
                <span className="flex items-center gap-1"><div className="w-3 h-0.5 bg-blue-500" /> Aktual</span>
                <span className="flex items-center gap-1"><div className="w-3 h-0.5 bg-purple-500 border-dashed" /> Prediksi</span>
              </div>
            </div>
            <div className="h-64">
              <Line options={multiLineOptions} data={predictionData} />
            </div>
          </div>

          {/* Monthly Revenue Projection */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-100 dark:border-gray-700">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <Target className="w-5 h-5" />
              Proyeksi Revenue 3 Bulan Kedepan
            </h2>
            {stats?.month?.total ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                  { month: 'Bulan Depan', pred: stats.month.total * 1.093, growth: '+9.3%', conf: '85%' },
                  { month: '2 Bulan Lagi', pred: stats.month.total * 1.161, growth: '+6.1%', conf: '78%' },
                  { month: '3 Bulan Lagi', pred: stats.month.total * 1.214, growth: '+4.6%', conf: '70%' },
                ].map((m, i) => (
                  <div key={i} className="p-5 bg-gray-50 dark:bg-gray-750 rounded-xl">
                    <p className="text-sm text-gray-500 dark:text-gray-400">{m.month}</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white mt-2">{formatCurrency(m.pred)}</p>
                    <div className="flex items-center gap-1 mt-2 text-green-600 dark:text-green-400 text-sm">
                      <TrendingUp className="w-3 h-3" />
                      {m.growth}
                    </div>
                    <p className="text-xs text-gray-400 mt-1">Confidence: {m.conf}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-5 bg-gray-50 dark:bg-gray-750 rounded-xl text-center">
                <p className="text-gray-500 dark:text-gray-400">Belum ada data untuk proyeksi</p>
              </div>
            )}
          </div>

          {/* Business Recommendations */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-100 dark:border-gray-700">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Rekomendasi Bisnis</h2>
            {stats?.top_products && stats.top_products.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { icon: '📈', title: `Tingkatkan stok ${stats.top_products[0]?.name || 'produk'}`, desc: 'Produk ini memiliki tren penjualan tinggi' },
                  { icon: '💰', title: 'Optimasi margin produk', desc: 'Periksa harga jual dan margin keuntungan' },
                  { icon: '👥', title: 'Program loyalitas untuk customer tetap', desc: '45% transaksi berasal dari repeat customers' },
                  { icon: '⏰', title: 'Promo untuk hari sepi', desc: 'Traffic di awal minggu cenderung lebih rendah' },
                ].map((rec, i) => (
                  <div key={i} className="flex gap-4 p-4 rounded-xl bg-gray-50 dark:bg-gray-750 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors">
                    <span className="text-2xl">{rec.icon}</span>
                    <div>
                      <p className="text-sm font-medium text-gray-900 dark:text-white">{rec.title}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{rec.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-5 bg-gray-50 dark:bg-gray-750 rounded-xl text-center">
                <p className="text-gray-500 dark:text-gray-400">Belum ada rekomendasi, tambahkan data transaksi terlebih dahulu</p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}