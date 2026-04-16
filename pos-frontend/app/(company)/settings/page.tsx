'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '../../../src/lib/auth-context';
  import {
  Settings, Bell, Palette, Database,
  Moon, Sun, Monitor, Save, CheckCircle, AlertCircle, X,
  Download, Upload, Receipt, BarChart3, Trash2, Crown, Lock,
  Building2, Tag, DollarSign, BookOpen, Wifi, RotateCcw, ArrowLeftRight,
  FileText, Brain, ReceiptText, LayoutGrid, List, Calculator
} from 'lucide-react';
import Link from 'next/link';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

const applyTheme = (theme: string) => {
  const root = document.documentElement;
  if (theme === 'dark') root.classList.add('dark');
  else if (theme === 'light') root.classList.remove('dark');
  else if (theme === 'system') {
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) root.classList.add('dark');
    else root.classList.remove('dark');
  }
};

const FeatureToggle = ({ enabled, onChange, available, featureName }: { enabled: boolean; onChange: (val: boolean) => void; available: boolean; featureName: string }) => {
  if (!available) {
    return (<div className="flex items-center gap-2 text-gray-400 dark:text-gray-600" title={`Upgrade your plan to unlock ${featureName}`}><Lock className="w-4 h-4" /><span className="text-xs font-medium">Upgrade Plan</span></div>);
  }
  return (
    <button onClick={() => onChange(!enabled)} className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${enabled ? 'bg-blue-600' : 'bg-gray-200'}`}>
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${enabled ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  );
};

export default function SettingsPage() {
  const { user, token } = useAuth();
  const [activeTab, setActiveTab] = useState<'general' | 'features' | 'notifications' | 'appearance' | 'data'>('general');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [planFeatures, setPlanFeatures] = useState<Record<string, boolean> | null>(null);
  const [hasActiveSubscription, setHasActiveSubscription] = useState(false);
  const [subscriptionPlan, setSubscriptionPlan] = useState<string>('');

  const getInitialSettings = () => {
    const defaults = {
      company_name: user?.company_name || '', store_name: user?.store_name || '',
      currency: 'IDR', tax_rate: 11, receipt_footer: 'Thank you for your purchase!',
      point_ratio: '1000',
      tier_silver: '1000', tier_gold: '5000', tier_platinum: '10000',
      enable_pos: true, enable_inventory: true, enable_stores: true,
      enable_attendance: true, enable_members: true, enable_reports: true,
      enable_schedule: true, enable_employee_schedules: true, enable_qr_attendance: false, enable_multi_shift: false,
      enable_warehouse: true, enable_promotions: true, enable_payroll: true,
      enable_journals: true, enable_websocket: true, enable_transfers: true,
      enable_returns: true, enable_financial_reports: true, enable_notifications: true,
      enable_predictive_analytics: true,
      email_notifications: true, low_stock_alerts: true, attendance_alerts: true,
      daily_reports: false, theme: 'light', sidebar_compact: false,
      auto_backup: true, backup_frequency: 'daily',
    };
    try {
      const cached = localStorage.getItem('pos-settings');
      if (cached) return { ...defaults, ...JSON.parse(cached) };
    } catch (e) { /* ignore */ }
    return defaults;
  };

  const [settings, setSettings] = useState<any>(getInitialSettings());

  useEffect(() => { applyTheme(settings.theme); }, [settings.theme]);

  const fetchSettings = async () => {
    if (!token) return;
    try {
      const response = await fetch(`${API_URL}/api/settings`, {
        method: 'GET', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) setMessage({ type: 'error', text: 'Authentication failed. Please login again.' });
        else setMessage({ type: 'error', text: 'Failed to load settings from server' });
        return;
      }
      const data = await response.json();
      setSettings((prev: any) => ({ ...prev, ...data.data }));
      localStorage.setItem('pos-settings', JSON.stringify({ ...settings, ...data.data }));
      applyTheme(data.data.theme || settings.theme);
      const planFeatures = data.data.plan_features || null;
      setPlanFeatures(planFeatures);
      setHasActiveSubscription(data.data.has_active_subscription || false);
      setSubscriptionPlan(data.data.subscription_plan || 'Free Trial');
    } catch (error: any) {
      setMessage({ type: 'error', text: error?.message || 'Failed to connect to server' });
    }
  };

  useEffect(() => { if (token) fetchSettings(); }, [token]);

  const handleSave = async () => {
    setLoading(true); setMessage(null);
    try {
      const { plan_features, has_active_subscription, subscription_plan, subscription_end_date, ...settingsToSave } = settings;
      const response = await fetch(`${API_URL}/api/settings`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(settingsToSave)
      });
      const responseData = await response.json();
      if (response.ok) {
        setMessage({ type: 'success', text: 'Settings saved successfully' });
        localStorage.setItem('pos-settings', JSON.stringify(settings));
        setTimeout(() => window.location.reload(), 500);
      } else {
        setMessage({ type: 'error', text: responseData.message || 'Failed to save settings' });
      }
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message || 'Failed to save settings' });
    } finally { setLoading(false); }
  };

  const isFeatureAvailable = (featureKey: string): boolean => {
    if (planFeatures === null || planFeatures === undefined) return true;
    return planFeatures[featureKey] === true;
  };

  const handleExportData = async () => {
    try {
      const response = await fetch(`${API_URL}/api/settings/export`, { headers: { Authorization: `Bearer ${token}` } });
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url;
        a.download = `pos-backup-${new Date().toISOString().split('T')[0]}.json`; a.click();
        setMessage({ type: 'success', text: 'Data exported successfully' });
      }
    } catch (error) { setMessage({ type: 'error', text: 'Failed to export data' }); }
  };

  const handleImportData = async () => {
    const input = document.createElement('input'); input.type = 'file'; input.accept = '.json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0]; if (!file) return;
      try {
        const text = await file.text(); const data = JSON.parse(text);
        if (!confirm('This will overwrite current settings. Continue?')) return;
        const response = await fetch(`${API_URL}/api/settings`, {
          method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(data.data || data)
        });
        if (response.ok) { setMessage({ type: 'success', text: 'Data imported successfully. Refreshing...' }); setTimeout(() => window.location.reload(), 1500); }
        else setMessage({ type: 'error', text: 'Failed to import data' });
      } catch (error) { setMessage({ type: 'error', text: 'Invalid file format' }); }
    };
    input.click();
  };

  const handleClearData = async () => {
    if (!confirm('WARNING: This will delete all your data permanently. Are you sure?')) return;
    if (!confirm('FINAL WARNING: This action cannot be undone. Type OK to confirm.')) return;
    try {
      const response = await fetch(`${API_URL}/api/settings/clear-data`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      if (response.ok) setMessage({ type: 'success', text: 'All data cleared successfully' });
      else setMessage({ type: 'error', text: 'Failed to clear data' });
    } catch (error) { setMessage({ type: 'error', text: 'Failed to clear data' }); }
  };

  const renderSubscriptionBadge = () => {
    const planColors: Record<string, string> = {
      'Free Trial': 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
      'Starter': 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
      'Professional': 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
      'Enterprise': 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
    };
    return (
      <div className="flex items-center gap-2 mb-4">
        <Crown className="w-5 h-5 text-yellow-500" />
        <span className={`px-3 py-1 rounded-full text-sm font-medium ${planColors[subscriptionPlan] || planColors['Free Trial']}`}>{subscriptionPlan || 'Loading...'}</span>
        {!hasActiveSubscription && (<span className="text-xs text-red-500 font-medium ml-2">No Active Subscription</span>)}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link 
            href="/(company)/tax"
            className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
          >
            <Calculator className="w-4 h-4" />
            Pengaturan Pajak
          </Link>
          <div className="h-6 w-px bg-gray-200 dark:bg-gray-700 hidden sm:block" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Settings</h1>
            <p className="text-gray-500 dark:text-gray-400 mt-1">Configure your POS system preferences</p>
          </div>
        </div>
        <button onClick={handleSave} disabled={loading} className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 text-sm font-medium disabled:opacity-50"><Save className="w-4 h-4" /> {loading ? 'Saving...' : 'Save Changes'}</button>
      </div>

      {renderSubscriptionBadge()}

      {message && (
        <div className={`flex items-center gap-3 p-4 rounded-xl ${message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-red-50 text-red-700 border border-red-100'}`}>
          {message.type === 'success' ? <CheckCircle className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
          <span className="text-sm font-medium">{message.text}</span>
          <button onClick={() => setMessage(null)} className="ml-auto"><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="flex gap-1 bg-white dark:bg-gray-800 p-1 rounded-xl shadow-sm w-fit border border-gray-100 dark:border-gray-700 overflow-x-auto">
        {[
          { id: 'general', label: 'General', icon: Settings },
          { id: 'features', label: 'Features', icon: BarChart3 },
          { id: 'notifications', label: 'Notifications', icon: Bell },
          { id: 'appearance', label: 'Appearance', icon: Palette },
          { id: 'data', label: 'Data', icon: Database },
        ].map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id as any)} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${activeTab === tab.id ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'}`}>
            <tab.icon className="w-4 h-4" />{tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'general' && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
          <div className="p-6 border-b border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/30 rounded-xl flex items-center justify-center"><Settings className="w-5 h-5 text-blue-600" /></div>
              <div><h3 className="font-semibold text-gray-900 dark:text-white">General Settings</h3><p className="text-sm text-gray-500 dark:text-gray-400">Basic configuration for your POS system</p></div>
            </div>
          </div>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Company Name</label><input type="text" value={settings.company_name} onChange={(e) => setSettings({ ...settings, company_name: e.target.value })} className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white" /></div>
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Store Name</label><input type="text" value={settings.store_name} onChange={(e) => setSettings({ ...settings, store_name: e.target.value })} className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white" /></div>
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Currency</label><select value={settings.currency} onChange={(e) => setSettings({ ...settings, currency: e.target.value })} className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white"><option value="IDR">IDR - Indonesian Rupiah</option><option value="USD">USD - US Dollar</option><option value="EUR">EUR - Euro</option></select></div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Tax Rate (%)</label>
                <div className="flex items-center gap-2">
                  <input 
                    type="number" 
                    value={settings.tax_rate} 
                    onChange={(e) => setSettings({ ...settings, tax_rate: parseFloat(e.target.value) })}
                    className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white" 
                  />
                  <Link 
                    href="/(company)/tax"
                    className="px-3 py-2.5 text-sm text-blue-600 hover:text-blue-700 dark:hover:text-blue-400 font-medium transition-colors whitespace-nowrap"
                  >
                    Ubah Pajak
                  </Link>
                </div>
              </div>
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Point Ratio (Rp per 1 point)</label><input type="number" value={settings.point_ratio || 1000} onChange={(e) => setSettings({ ...settings, point_ratio: e.target.value })} className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white" placeholder="1000" /></div>
            </div>
            <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
              <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Tier Thresholds (Points needed)</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">🥈 Silver</label><input type="number" value={settings.tier_silver || 1000} onChange={(e) => setSettings({ ...settings, tier_silver: e.target.value })} className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white" placeholder="1000" /></div>
                <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">🥇 Gold</label><input type="number" value={settings.tier_gold || 5000} onChange={(e) => setSettings({ ...settings, tier_gold: e.target.value })} className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white" placeholder="5000" /></div>
                <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">💎 Platinum</label><input type="number" value={settings.tier_platinum || 10000} onChange={(e) => setSettings({ ...settings, tier_platinum: e.target.value })} className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white" placeholder="10000" /></div>
              </div>
            </div>
            <div className="mt-4"><div className="md:col-span-2"><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Receipt Footer</label><textarea value={settings.receipt_footer} onChange={(e) => setSettings({ ...settings, receipt_footer: e.target.value })} className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white" rows={2} placeholder="Thank you for your purchase!" /></div></div>
          </div>
        </div>
      )}

      {activeTab === 'features' && (
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-xl border border-blue-100 dark:border-blue-800 p-6">
            <div className="flex items-center justify-between">
              <div><h3 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2"><Crown className="w-5 h-5 text-yellow-500" /> {subscriptionPlan} Plan Features</h3><p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{hasActiveSubscription ? 'Features available in your current subscription plan' : 'Upgrade your subscription to unlock more features'}</p></div>
            </div>
          </div>

          {/* POS Features */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-green-50 dark:bg-green-900/30 rounded-xl flex items-center justify-center"><Receipt className="w-5 h-5 text-green-600" /></div>
                <div><h3 className="font-semibold text-gray-900 dark:text-white">Point of Sale</h3><p className="text-sm text-gray-500 dark:text-gray-400">Configure POS features</p></div>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white">Enable POS System</p><p className="text-sm text-gray-500 dark:text-gray-400">Allow users to access the point of sale</p></div><FeatureToggle enabled={settings.enable_pos} onChange={(val) => setSettings({ ...settings, enable_pos: val })} available={isFeatureAvailable('enable_pos')} featureName="POS" /></div>
              <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white">Enable Returns</p><p className="text-sm text-gray-500 dark:text-gray-400">Allow product returns and refunds</p></div><FeatureToggle enabled={settings.enable_returns} onChange={(val) => setSettings({ ...settings, enable_returns: val })} available={isFeatureAvailable('enable_returns')} featureName="Returns" /></div>
              <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white">Enable QR Attendance</p><p className="text-sm text-gray-500 dark:text-gray-400">Allow QR code based attendance check-in</p></div><FeatureToggle enabled={settings.enable_qr_attendance} onChange={(val) => setSettings({ ...settings, enable_qr_attendance: val })} available={isFeatureAvailable('enable_qr_attendance')} featureName="QR Attendance" /></div>
              <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white">Multi-Shift Support</p><p className="text-sm text-gray-500 dark:text-gray-400">Allow multiple shifts per day</p></div><FeatureToggle enabled={settings.enable_multi_shift} onChange={(val) => setSettings({ ...settings, enable_multi_shift: val })} available={isFeatureAvailable('enable_multi_shift')} featureName="Multi-Shift" /></div>
            </div>
          </div>

          {/* Module Features */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-purple-50 dark:bg-purple-900/30 rounded-xl flex items-center justify-center"><BarChart3 className="w-5 h-5 text-purple-600" /></div>
                <div><h3 className="font-semibold text-gray-900 dark:text-white">Modules</h3><p className="text-sm text-gray-500 dark:text-gray-400">Enable or disable system modules</p></div>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white">Inventory Management</p><p className="text-sm text-gray-500 dark:text-gray-400">Track stock and warehouse</p></div><FeatureToggle enabled={settings.enable_inventory} onChange={(val) => setSettings({ ...settings, enable_inventory: val })} available={isFeatureAvailable('enable_inventory')} featureName="Inventory" /></div>
              <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white">Store Management</p><p className="text-sm text-gray-500 dark:text-gray-400">Manage multiple store locations</p></div><FeatureToggle enabled={settings.enable_stores} onChange={(val) => setSettings({ ...settings, enable_stores: val })} available={isFeatureAvailable('enable_stores')} featureName="Stores" /></div>
              <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white">Attendance Tracking</p><p className="text-sm text-gray-500 dark:text-gray-400">Monitor employee attendance</p></div><FeatureToggle enabled={settings.enable_attendance} onChange={(val) => setSettings({ ...settings, enable_attendance: val })} available={isFeatureAvailable('enable_attendance')} featureName="Attendance" /></div>
              <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white">Membership System</p><p className="text-sm text-gray-500 dark:text-gray-400">Manage member points and discounts</p></div><FeatureToggle enabled={settings.enable_members} onChange={(val) => setSettings({ ...settings, enable_members: val })} available={isFeatureAvailable('enable_members')} featureName="Membership" /></div>
              <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white">Schedule Management</p><p className="text-sm text-gray-500 dark:text-gray-400">Manage employee work schedules</p></div><FeatureToggle enabled={settings.enable_schedule} onChange={(val) => setSettings({ ...settings, enable_schedule: val })} available={isFeatureAvailable('enable_schedule')} featureName="Schedule" /></div>
              <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white">Employee Schedules</p><p className="text-sm text-gray-500 dark:text-gray-400">Individual employee schedule assignment & tracking</p></div><FeatureToggle enabled={settings.enable_employee_schedules} onChange={(val) => setSettings({ ...settings, enable_employee_schedules: val })} available={isFeatureAvailable('enable_employee_schedules')} featureName="Employee Schedules" /></div>
            </div>
          </div>

          {/* Advanced Features */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-50 dark:bg-indigo-900/30 rounded-xl flex items-center justify-center"><Building2 className="w-5 h-5 text-indigo-600" /></div>
                <div><h3 className="font-semibold text-gray-900 dark:text-white">Advanced Features</h3><p className="text-sm text-gray-500 dark:text-gray-400">Additional modules for enterprise</p></div>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white flex items-center gap-2"><Building2 className="w-4 h-4 text-indigo-500" /> Warehouse Management</p><p className="text-sm text-gray-500 dark:text-gray-400">Multi-warehouse inventory tracking</p></div><FeatureToggle enabled={settings.enable_warehouse} onChange={(val) => setSettings({ ...settings, enable_warehouse: val })} available={isFeatureAvailable('enable_warehouse')} featureName="Warehouse" /></div>
              <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white flex items-center gap-2"><ArrowLeftRight className="w-4 h-4 text-cyan-500" /> Inventory Transfers</p><p className="text-sm text-gray-500 dark:text-gray-400">Transfer stock between warehouses</p></div><FeatureToggle enabled={settings.enable_transfers} onChange={(val) => setSettings({ ...settings, enable_transfers: val })} available={isFeatureAvailable('enable_transfers')} featureName="Transfers" /></div>
              <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white flex items-center gap-2"><Tag className="w-4 h-4 text-pink-500" /> Promotions & Discounts</p><p className="text-sm text-gray-500 dark:text-gray-400">Manage promotional campaigns</p></div><FeatureToggle enabled={settings.enable_promotions} onChange={(val) => setSettings({ ...settings, enable_promotions: val })} available={isFeatureAvailable('enable_promotions')} featureName="Promotions" /></div>
              <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white flex items-center gap-2"><DollarSign className="w-4 h-4 text-green-500" /> Payroll System</p><p className="text-sm text-gray-500 dark:text-gray-400">Employee salary and payslip management</p></div><FeatureToggle enabled={settings.enable_payroll} onChange={(val) => setSettings({ ...settings, enable_payroll: val })} available={isFeatureAvailable('enable_payroll')} featureName="Payroll" /></div>
              <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white flex items-center gap-2"><BookOpen className="w-4 h-4 text-teal-500" /> Journal Accounting</p><p className="text-sm text-gray-500 dark:text-gray-400">Double-entry bookkeeping system</p></div><FeatureToggle enabled={settings.enable_journals} onChange={(val) => setSettings({ ...settings, enable_journals: val })} available={isFeatureAvailable('enable_journals')} featureName="Journals" /></div>
              <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white flex items-center gap-2"><FileText className="w-4 h-4 text-orange-500" /> Financial Reports</p><p className="text-sm text-gray-500 dark:text-gray-400">Profit/loss, balance sheet, cash flow</p></div><FeatureToggle enabled={settings.enable_financial_reports} onChange={(val) => setSettings({ ...settings, enable_financial_reports: val })} available={isFeatureAvailable('enable_financial_reports')} featureName="Financial Reports" /></div>
              <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white flex items-center gap-2"><Brain className="w-4 h-4 text-violet-500" /> Predictive Analytics</p><p className="text-sm text-gray-500 dark:text-gray-400">AI-powered sales forecasting</p></div><FeatureToggle enabled={settings.enable_predictive_analytics} onChange={(val) => setSettings({ ...settings, enable_predictive_analytics: val })} available={isFeatureAvailable('enable_predictive_analytics')} featureName="Predictive Analytics" /></div>
              <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white flex items-center gap-2"><Wifi className="w-4 h-4 text-blue-500" /> Real-time Updates (WebSocket)</p><p className="text-sm text-gray-500 dark:text-gray-400">Live transaction notifications</p></div><FeatureToggle enabled={settings.enable_websocket} onChange={(val) => setSettings({ ...settings, enable_websocket: val })} available={isFeatureAvailable('enable_websocket')} featureName="WebSocket" /></div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'notifications' && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
          <div className="p-6 border-b border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-yellow-50 dark:bg-yellow-900/30 rounded-xl flex items-center justify-center"><Bell className="w-5 h-5 text-yellow-600" /></div>
              <div><h3 className="font-semibold text-gray-900 dark:text-white">Notification Preferences</h3><p className="text-sm text-gray-500 dark:text-gray-400">Configure how you receive alerts</p></div>
            </div>
          </div>
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white">Enable Notifications</p><p className="text-sm text-gray-500 dark:text-gray-400">Master toggle for all notifications</p></div><FeatureToggle enabled={settings.enable_notifications} onChange={(val) => setSettings({ ...settings, enable_notifications: val })} available={true} featureName="Notifications" /></div>
            <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white">Email Notifications</p><p className="text-sm text-gray-500 dark:text-gray-400">Receive notifications via email</p></div><FeatureToggle enabled={settings.email_notifications} onChange={(val) => setSettings({ ...settings, email_notifications: val })} available={true} featureName="Email Notifications" /></div>
            <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white">Low Stock Alerts</p><p className="text-sm text-gray-500 dark:text-gray-400">Get notified when stock is running low</p></div><FeatureToggle enabled={settings.low_stock_alerts} onChange={(val) => setSettings({ ...settings, low_stock_alerts: val })} available={true} featureName="Low Stock Alerts" /></div>
            <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white">Attendance Alerts</p><p className="text-sm text-gray-500 dark:text-gray-400">Get notified for late arrivals and absences</p></div><FeatureToggle enabled={settings.attendance_alerts} onChange={(val) => setSettings({ ...settings, attendance_alerts: val })} available={true} featureName="Attendance Alerts" /></div>
            <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white">Daily Reports</p><p className="text-sm text-gray-500 dark:text-gray-400">Receive daily summary reports via email</p></div><FeatureToggle enabled={settings.daily_reports} onChange={(val) => setSettings({ ...settings, daily_reports: val })} available={true} featureName="Daily Reports" /></div>
          </div>
        </div>
      )}

      {activeTab === 'appearance' && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
          <div className="p-6 border-b border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-pink-50 dark:bg-pink-900/30 rounded-xl flex items-center justify-center"><Palette className="w-5 h-5 text-pink-600" /></div>
              <div><h3 className="font-semibold text-gray-900 dark:text-white">Appearance</h3><p className="text-sm text-gray-500 dark:text-gray-400">Customize the look and feel</p></div>
            </div>
          </div>
          <div className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Theme</label>
              <div className="grid grid-cols-3 gap-3">
                {[{ value: 'light', label: 'Light', icon: Sun }, { value: 'dark', label: 'Dark', icon: Moon }, { value: 'system', label: 'System', icon: Monitor }].map(theme => (
                  <button key={theme.value} onClick={() => setSettings({ ...settings, theme: theme.value })} className={`p-4 rounded-xl border-2 transition-all ${settings.theme === theme.value ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/30' : 'border-gray-200 dark:border-gray-600 hover:border-gray-300'}`}>
                    <theme.icon className={`w-6 h-6 mx-auto mb-2 ${settings.theme === theme.value ? 'text-blue-600' : 'text-gray-400'}`} />
                    <p className={`text-sm font-medium text-center ${settings.theme === theme.value ? 'text-blue-600' : 'text-gray-600 dark:text-gray-400'}`}>{theme.label}</p>
                  </button>
                ))}
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">Current theme: <span className="font-medium">{settings.theme}</span></p>
            </div>
  <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white">Compact Sidebar</p><p className="text-sm text-gray-500 dark:text-gray-400">Reduce sidebar width for more content space</p></div><FeatureToggle enabled={settings.sidebar_compact} onChange={(val) => setSettings({ ...settings, sidebar_compact: val })} available={true} featureName="Compact Sidebar" /></div>
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Default POS View Mode</label>
              <div className="grid grid-cols-2 gap-3">
                <button 
                  onClick={() => setSettings({ ...settings, pos_view_mode: 'grid' })}
                  className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center ${settings.pos_view_mode === 'grid' ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/30' : 'border-gray-200 dark:border-gray-600 hover:border-gray-300'}`}
                >
                  <LayoutGrid className="w-6 h-6 mb-2 text-gray-400 dark:text-gray-500" />
                  <p className="text-sm font-medium text-gray-900 dark:text-white">Grid View</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Product cards in grid</p>
                </button>
                <button 
                  onClick={() => setSettings({ ...settings, pos_view_mode: 'list' })}
                  className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center ${settings.pos_view_mode === 'list' ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/30' : 'border-gray-200 dark:border-gray-600 hover:border-gray-300'}`}
                >
                  <List className="w-6 h-6 mb-2 text-gray-400 dark:text-gray-500" />
                  <p className="text-sm font-medium text-gray-900 dark:text-white">List View</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Product items in list</p>
                </button>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">Default view: <span className="font-medium">{settings.pos_view_mode}</span></p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'data' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-green-50 dark:bg-green-900/30 rounded-xl flex items-center justify-center"><Database className="w-5 h-5 text-green-600" /></div>
                <div><h3 className="font-semibold text-gray-900 dark:text-white">Backup & Restore</h3><p className="text-sm text-gray-500 dark:text-gray-400">Manage your data backups</p></div>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between"><div><p className="font-medium text-gray-900 dark:text-white">Auto Backup</p><p className="text-sm text-gray-500 dark:text-gray-400">Automatically backup your data</p></div><FeatureToggle enabled={settings.auto_backup} onChange={(val) => setSettings({ ...settings, auto_backup: val })} available={true} featureName="Auto Backup" /></div>
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Backup Frequency</label><select value={settings.backup_frequency} onChange={(e) => setSettings({ ...settings, backup_frequency: e.target.value })} className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white"><option value="hourly">Hourly</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/30 rounded-xl flex items-center justify-center"><Upload className="w-5 h-5 text-blue-600" /></div>
                <div><h3 className="font-semibold text-gray-900 dark:text-white">Data Actions</h3><p className="text-sm text-gray-500 dark:text-gray-400">Export, import, or clear data</p></div>
              </div>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <button onClick={handleExportData} className="flex flex-col items-center gap-3 p-6 bg-gray-50 dark:bg-gray-700 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors"><Download className="w-8 h-8 text-blue-600" /><span className="font-medium text-gray-900 dark:text-white">Export Data</span><span className="text-xs text-gray-500 dark:text-gray-400 text-center">Download all data as JSON</span></button>
                <button onClick={handleImportData} className="flex flex-col items-center gap-3 p-6 bg-gray-50 dark:bg-gray-700 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors"><Upload className="w-8 h-8 text-green-600" /><span className="font-medium text-gray-900 dark:text-white">Import Data</span><span className="text-xs text-gray-500 dark:text-gray-400 text-center">Restore from backup file</span></button>
                <button onClick={handleClearData} className="flex flex-col items-center gap-3 p-6 bg-red-50 dark:bg-red-900/20 rounded-xl hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors"><Trash2 className="w-8 h-8 text-red-600" /><span className="font-medium text-red-600">Clear Data</span><span className="text-xs text-gray-500 dark:text-gray-400 text-center">Delete all data permanently</span></button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}