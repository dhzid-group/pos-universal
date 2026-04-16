'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '../../src/lib/auth-context';
import {
  Building2, Users, Ticket, AlertTriangle, DollarSign,
  TrendingUp, Clock, Search, RefreshCw, CheckCircle, XCircle,
  Eye, ChevronLeft, ChevronRight, Shield, LogOut, Settings,
  Package, Users as UsersIcon, Calendar, FileText, TrendingUp as TrendingUpIcon,
  CreditCard, Bell, Box, ArrowLeftRight, Percent
} from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export default function SuperAdminDashboard() {
  const { user, token, logout } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    if (!user || user.role !== 'super_admin') {
      router.push('/login');
      return;
    }
    fetchDashboardStats();
  }, [user, router]);

  const fetchDashboardStats = async () => {
    try {
      const response = await fetch(`${API_URL}/api/superadmin/dashboard-stats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        setStats(data.stats);
      }
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-700">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <Shield className="w-8 h-8 text-blue-600 dark:text-blue-400" />
            <div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">Super Admin Dashboard</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">Universal POS Management</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600 dark:text-gray-400">Welcome, {user?.full_name}</span>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex gap-2 bg-white dark:bg-gray-800 p-1 rounded-lg shadow-sm w-fit">
          {[
            { id: 'overview', label: 'Overview', icon: TrendingUp },
            { id: 'companies', label: 'Companies', icon: Building2 },
            { id: 'tickets', label: 'Support Tickets', icon: Ticket },
            { id: 'plans', label: 'Subscription Plans', icon: DollarSign },
            { id: 'logs', label: 'System Logs', icon: Clock }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:text-white hover:bg-gray-100 dark:bg-gray-700'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === 'overview' && <OverviewTab stats={stats} onRefresh={fetchDashboardStats} />}
        {activeTab === 'companies' && <CompaniesTab token={token} />}
        {activeTab === 'tickets' && <TicketsTab token={token} />}
        {activeTab === 'plans' && <PlansTab token={token} />}
        {activeTab === 'logs' && <LogsTab token={token} />}
      </main>
    </div>
  );
}

// Overview Tab Component
function OverviewTab({ stats, onRefresh }: { stats: any; onRefresh: () => void }) {
  const statCards = [
    { label: 'Total Companies', value: stats?.totalCompanies || 0, icon: Building2, color: 'bg-blue-50 dark:bg-blue-900/300', textColor: 'text-blue-600 dark:text-blue-400' },
    { label: 'Active Companies', value: stats?.activeCompanies || 0, icon: CheckCircle, color: 'bg-green-50 dark:bg-green-900/300', textColor: 'text-green-600 dark:text-green-400' },
    { label: 'Total Users', value: stats?.totalUsers || 0, icon: Users, color: 'bg-purple-50 dark:bg-purple-900/300', textColor: 'text-purple-600 dark:text-purple-400' },
    { label: 'Open Tickets', value: stats?.openTickets || 0, icon: Ticket, color: 'bg-yellow-50 dark:bg-yellow-900/300', textColor: 'text-yellow-600 dark:text-yellow-400' },
    { label: 'Critical Issues', value: stats?.criticalTickets || 0, icon: AlertTriangle, color: 'bg-red-50 dark:bg-red-900/300', textColor: 'text-red-600 dark:text-red-400' },
    { label: 'Monthly Revenue', value: `Rp ${(stats?.monthlyRevenue || 0).toLocaleString('id-ID')}`, icon: DollarSign, color: 'bg-emerald-500', textColor: 'text-emerald-600' }
  ];

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Dashboard Overview</h2>
        <button
          onClick={onRefresh}
          className="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 dark:text-gray-400 bg-white dark:bg-gray-800 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 dark:bg-gray-900"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {statCards.map((stat, index) => (
          <div key={index} className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">{stat.label}</p>
                <p className={`text-2xl font-bold mt-1 ${stat.textColor}`}>{stat.value}</p>
              </div>
              <div className={`p-3 rounded-lg ${stat.color}`}>
                <stat.icon className="w-6 h-6 text-white" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Companies by Plan */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Companies by Subscription Plan</h3>
          <div className="space-y-3">
            {stats?.companiesByPlan?.map((plan: any, index: number) => (
              <div key={index} className="flex items-center justify-between py-2 border-b border-gray-100 dark:border-gray-700">
                <span className="text-gray-700 dark:text-gray-300">{plan.name}</span>
                <span className="font-semibold text-blue-600 dark:text-blue-400">{plan.count || 0}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Recent Registrations (7 Days)</h3>
          <div className="space-y-3">
            {stats?.recentRegistrations?.length > 0 ? (
              stats.recentRegistrations.map((reg: any, index: number) => (
                <div key={index} className="flex items-center justify-between py-2 border-b border-gray-100 dark:border-gray-700">
                  <span className="text-gray-700 dark:text-gray-300">{new Date(reg.date).toLocaleDateString('id-ID')}</span>
                  <span className="font-semibold text-green-600 dark:text-green-400">+{reg.count}</span>
                </div>
              ))
            ) : (
              <p className="text-gray-500 dark:text-gray-400 text-sm">No recent registrations</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Companies Tab Component - Enhanced with Feature Management
function CompaniesTab({ token }: { token: string | null }) {
  const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<any>({});
  const [showFeatureModal, setShowFeatureModal] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<any>(null);
  const [companyFeatures, setCompanyFeatures] = useState<any[]>([]);
  const [featuresLoading, setFeaturesLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    fetchCompanies();
  }, [page]);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  useEffect(() => {
    if (selectedCompany && showFeatureModal) {
      fetchCompanyFeatures();
    }
  }, [selectedCompany, showFeatureModal]);

  const fetchCompanies = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `${API_URL}/api/superadmin/companies?page=${page}&limit=10&search=${search}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await response.json();
      if (data.success) {
        setCompanies(data.companies);
        setPagination(data.pagination);
      }
    } catch (error) {
      console.error('Failed to fetch companies:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCompanyFeatures = async () => {
    if (!selectedCompany?.id) return;
    setFeaturesLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/superadmin/companies/${selectedCompany.id}/features`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        setCompanyFeatures(data.features);
      }
    } catch (error) {
      console.error('Failed to fetch company features:', error);
    } finally {
      setFeaturesLoading(false);
    }
  };

  const toggleFeature = async (featureId: string) => {
    if (!selectedCompany?.id) return;
    
    const feature = companyFeatures.find(f => f.id === featureId);
    const newEnabledStatus = !feature?.enabled;

    try {
      const response = await fetch(
        `${API_URL}/api/superadmin/companies/${selectedCompany.id}/features/${featureId}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ enabled: newEnabledStatus })
        }
      );
      const data = await response.json();
      if (data.success) {
        setCompanyFeatures(prev => prev.map(f => 
          f.id === featureId ? { ...f, enabled: newEnabledStatus } : f
        ));
        setToast({ 
          message: `Feature ${newEnabledStatus ? 'enabled' : 'disabled'} successfully`, 
          type: 'success' 
        });
      }
    } catch (error) {
      console.error('Failed to update feature:', error);
      setToast({ message: 'Failed to update feature', type: 'error' });
    }
  };

  const toggleStatus = async (id: number, currentStatus: boolean) => {
    try {
      await fetch(`${API_URL}/api/superadmin/companies/${id}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ is_active: !currentStatus })
      });
      fetchCompanies();
      setToast({ message: 'Company status updated successfully', type: 'success' });
    } catch (error) {
      console.error('Failed to update company status:', error);
    }
  };

  const openFeaturesModal = (company: any) => {
    setSelectedCompany(company);
    setShowFeatureModal(true);
  };

  const closeModal = () => {
    setShowFeatureModal(false);
    setSelectedCompany(null);
  };

  return (
    <div>
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-6 py-3 rounded-lg shadow-lg ${
          toast.type === 'success' ? 'bg-green-500' : 'bg-red-500'
        } text-white`}>
          {toast.message}
        </div>
      )}

      <div className="flex justify-between items-center mb-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Companies Management</h2>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onBlur={fetchCompanies}
            placeholder="Search companies..."
            className="pl-10 pr-4 py-2 border rounded-lg text-sm w-64"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 dark:bg-gray-900">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Company</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Key</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Stores</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Users</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Plan</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Status</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {loading ? (
              <tr><td colSpan={7} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">Loading...</td></tr>
            ) : companies.length === 0 ? (
              <tr><td colSpan={7} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">No companies found</td></tr>
            ) : (
              companies.map((company) => (
                <tr key={company.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 dark:bg-gray-900">
                  <td className="px-6 py-4">
                    <div className="font-medium text-gray-900 dark:text-white">{company.name}</div>
                    <div className="text-sm text-gray-500 dark:text-gray-400">{company.email}</div>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400 font-mono">{company.company_key}</td>
                  <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400">{company.store_count}</td>
                  <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400">{company.user_count}</td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-700 rounded-full">
                      {company.plan_name || 'No Plan'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                      company.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                    }`}>
                      {company.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2">
                      <button
                        onClick={() => openFeaturesModal(company)}
                        className="p-1 text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:text-blue-400"
                        title="Manage Features"
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => toggleStatus(company.id, company.is_active)}
                        className="p-1 text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:text-blue-400"
                        title={company.is_active ? 'Deactivate' : 'Activate'}
                      >
                        {company.is_active ? <XCircle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex justify-between items-center px-6 py-4 bg-gray-50 dark:bg-gray-900">
            <span className="text-sm text-gray-600 dark:text-gray-400">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="p-2 rounded border disabled:opacity-50"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))}
                disabled={page === pagination.totalPages}
                className="p-2 rounded border disabled:opacity-50"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Company Features Modal */}
      {showFeatureModal && selectedCompany && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
            <div className="p-6 border-b border-gray-200 dark:border-gray-700">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-xl font-semibold text-gray-900 dark:text-white">Manage Features</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{selectedCompany.name}</p>
                </div>
                <button
                  onClick={closeModal}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
                >
                  <XCircle className="w-5 h-5 text-gray-500" />
                </button>
              </div>
            </div>
            
            <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
              {featuresLoading ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                  <p className="mt-4 text-gray-500 dark:text-gray-400">Loading features...</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {companyFeatures.map((feature) => (
                    <div
                      key={feature.id}
                      className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                        feature.enabled
                          ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
                          : 'border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900'
                      }`}
                      onClick={() => toggleFeature(feature.id)}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <CheckCircle className={`w-5 h-5 ${feature.enabled ? 'text-green-500' : 'text-gray-400'}`} />
                            <h4 className="font-semibold text-gray-900 dark:text-white">{feature.name}</h4>
                          </div>
                          <p className="text-xs text-gray-500 dark:text-gray-400">{feature.description}</p>
                          {feature.enabled && (
                            <p className="mt-2 text-xs text-green-600 dark:text-green-400">✓ {feature.reason}</p>
                          )}
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={feature.enabled}
                            onChange={() => toggleFeature(feature.id)}
                            className="sr-only peer"
                          />
                          <div className={`w-11 h-6 rounded-full peer peer-focus:ring-2 peer-focus:ring-blue-500 transition-colors ${
                            feature.enabled ? 'bg-green-500' : 'bg-gray-300 dark:bg-gray-600'
                          }`}></div>
                          <div className={`absolute left-0.5 top-0.5 bg-white w-5 h-5 rounded-full transition-transform ${
                            feature.enabled ? 'translate-x-5' : ''
                          }`}></div>
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {selectedCompany.subscription && (
              <div className="p-4 bg-gray-50 dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700">
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  <span className="font-medium">Current Plan:</span> {selectedCompany.subscription.plan_name}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Tickets Tab Component
function TicketsTab({ token }: { token: string | null }) {
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    fetchTickets();
  }, [filter]);

  const fetchTickets = async () => {
    setLoading(true);
    try {
      const url = filter
        ? `${API_URL}/api/superadmin/tickets?status=${filter}`
        : `${API_URL}/api/superadmin/tickets`;
      const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (data.success) {
        setTickets(data.tickets);
      }
    } catch (error) {
      console.error('Failed to fetch tickets:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateTicket = async (id: number, status: string) => {
    try {
      await fetch(`${API_URL}/api/superadmin/tickets/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });
      fetchTickets();
    } catch (error) {
      console.error('Failed to update ticket:', error);
    }
  };

  const priorityColors: Record<string, string> = {
    low: 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300',
    medium: 'bg-yellow-100 text-yellow-700',
    high: 'bg-orange-100 text-orange-700',
    critical: 'bg-red-100 text-red-700'
  };

  const statusColors: Record<string, string> = {
    open: 'bg-blue-100 text-blue-700',
    in_progress: 'bg-yellow-100 text-yellow-700',
    resolved: 'bg-green-100 text-green-700',
    closed: 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Support Tickets</h2>
        <div className="flex gap-2">
          <button
            onClick={() => setFilter('')}
            className={`px-3 py-1 text-sm rounded-md ${!filter ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400'}`}
          >
            All
          </button>
          {['open', 'in_progress', 'resolved', 'closed'].map(status => (
            <button
              key={status}
              onClick={() => setFilter(status)}
              className={`px-3 py-1 text-sm rounded-md ${filter === status ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400'}`}
            >
              {status.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 dark:bg-gray-900">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Title</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Company</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Category</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Priority</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Status</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Created</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {loading ? (
              <tr><td colSpan={7} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">Loading...</td></tr>
            ) : tickets.length === 0 ? (
              <tr><td colSpan={7} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">No tickets found</td></tr>
            ) : (
              tickets.map((ticket) => (
                <tr key={ticket.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 dark:bg-gray-900">
                  <td className="px-6 py-4">
                    <div className="font-medium text-gray-900 dark:text-white">{ticket.title}</div>
                    <div className="text-sm text-gray-500 dark:text-gray-400 truncate max-w-xs">{ticket.description}</div>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400">{ticket.company_name}</td>
                  <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400 capitalize">{ticket.category.replace('_', ' ')}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${priorityColors[ticket.priority]}`}>
                      {ticket.priority}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${statusColors[ticket.status]}`}>
                      {ticket.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400">
                    {new Date(ticket.created_at).toLocaleDateString('id-ID')}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2">
                      {ticket.status === 'open' && (
                        <button
                          onClick={() => updateTicket(ticket.id, 'in_progress')}
                          className="text-xs px-2 py-1 bg-yellow-100 text-yellow-700 rounded hover:bg-yellow-200"
                        >
                          Start
                        </button>
                      )}
                      {(ticket.status === 'open' || ticket.status === 'in_progress') && (
                        <button
                          onClick={() => updateTicket(ticket.id, 'resolved')}
                          className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded hover:bg-green-200"
                        >
                          Resolve
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Plans Tab Component
function PlansTab({ token }: { token: string | null }) {
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      const response = await fetch(`${API_URL}/api/superadmin/subscription-plans`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        setPlans(data.plans);
      }
    } catch (error) {
      console.error('Failed to fetch plans:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">Subscription Plans</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {loading ? (
          <div className="col-span-4 text-center py-8 text-gray-500 dark:text-gray-400">Loading...</div>
        ) : (
          plans.map((plan) => (
            <div key={plan.id} className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6">
              <div className="mb-4">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{plan.name}</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{plan.description}</p>
              </div>
              <div className="mb-4">
                <span className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  Rp {plan.price_monthly.toLocaleString('id-ID')}
                </span>
                <span className="text-gray-500 dark:text-gray-400 text-sm">/month</span>
              </div>
              <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                <div className="flex justify-between">
                  <span>Max Users</span>
                  <span className="font-medium">{plan.max_users}</span>
                </div>
                <div className="flex justify-between">
                  <span>Max Stores</span>
                  <span className="font-medium">{plan.max_stores}</span>
                </div>
                <div className="flex justify-between">
                  <span>Max Products</span>
                  <span className="font-medium">{plan.max_products}</span>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t">
                <div className="text-xs text-gray-500 dark:text-gray-400">Features:</div>
                <div className="mt-2 space-y-1">
                  {(() => {
                    try {
                      const features = typeof plan.features === 'string' ? JSON.parse(plan.features) : plan.features;
                      return (features || []).map((feature: string, i: number) => (
                        <div key={i} className="text-xs text-gray-600 dark:text-gray-400 flex items-center gap-1">
                          <CheckCircle className="w-3 h-3 text-green-500" />
                          {feature}
                        </div>
                      ));
                    } catch {
                      return <div className="text-xs text-gray-400 dark:text-gray-500">No features available</div>;
                    }
                  })()}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// Logs Tab Component
function LogsTab({ token }: { token: string | null }) {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    try {
      const response = await fetch(`${API_URL}/api/superadmin/system-logs?limit=50`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        setLogs(data.logs);
      }
    } catch (error) {
      console.error('Failed to fetch logs:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">System Logs</h2>
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 dark:bg-gray-900">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Action</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Company</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">User</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Entity</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {loading ? (
              <tr><td colSpan={5} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">Loading...</td></tr>
            ) : logs.length === 0 ? (
              <tr><td colSpan={5} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">No logs found</td></tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 dark:bg-gray-900">
                  <td className="px-6 py-4 text-sm font-medium text-gray-900 dark:text-white">{log.action}</td>
                  <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400">{log.company_name || '-'}</td>
                  <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400">{log.user_name || '-'}</td>
                  <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400">
                    {log.entity_type ? `${log.entity_type} #${log.entity_id}` : '-'}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400">
                    {new Date(log.created_at).toLocaleString('id-ID')}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
