'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/src/lib/auth-context';
import { Tag, Plus, Edit, Trash2, X, Percent, Ticket, Calendar, DollarSign, CheckCircle, AlertCircle } from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

interface Promotion {
  id: number;
  code: string | null;
  name: string;
  type: 'percentage' | 'fixed' | 'buy_x_get_y';
  value: number;
  min_purchase: number;
  max_discount: number | null;
  start_date: string;
  end_date: string;
  is_active: boolean;
  created_at: string;
}

interface Stats {
  total: number;
  active_count: number;
  inactive_count: number;
  percentage_count: number;
  fixed_count: number;
}

const getDefaultEndDate = () => {
  const date = new Date();
  date.setMonth(date.getMonth() + 1);
  return date.toISOString().split('T')[0];
};

const getInitialFormData = () => ({
  code: '', name: '', type: 'percentage' as Promotion['type'], value: 0,
  min_purchase: 0, max_discount: '', start_date: new Date().toISOString().split('T')[0],
  end_date: getDefaultEndDate(), is_active: true
});

export default function PromotionsPage() {
  const { user, token } = useAuth();
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Promotion | null>(null);
  const [formData, setFormData] = useState(getInitialFormData());
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchPromotions = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/promotions`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setPromotions(data.data || []);
    } catch (error) {
      console.error('Error fetching promotions:', error);
    } finally {
      setLoading(false);
    }
  }, [token]);

  const fetchStats = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/promotions/stats/overview`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setStats(data.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  }, [token]);

  useEffect(() => { fetchPromotions(); fetchStats(); }, [fetchPromotions, fetchStats]);

  const handleSubmit = async () => {
    if (!token) {
      setMessage({ type: 'error', text: 'Authentication required' });
      return;
    }
    if (!formData.name) {
      setMessage({ type: 'error', text: 'Promotion name is required' });
      return;
    }
    if (!formData.end_date) {
      setMessage({ type: 'error', text: 'End date is required' });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const method = editing ? 'PUT' : 'POST';
      const url = editing ? `${API_URL}/api/promotions/${editing.id}` : `${API_URL}/api/promotions`;
      const payload = {
        ...formData,
        max_discount: formData.max_discount ? parseFloat(formData.max_discount) : null
      };
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: editing ? 'Promotion updated successfully' : 'Promotion created successfully' });
        setFormData(getInitialFormData());
        setEditing(null);
        setTimeout(() => {
          setShowModal(false);
          fetchPromotions();
          fetchStats();
        }, 1000);
      } else {
        setMessage({ type: 'error', text: data.message || 'Failed to save promotion' });
      }
    } catch (error: any) {
      setMessage({ type: 'error', text: error?.message || 'Failed to connect to server' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!token || !confirm('Delete this promotion?')) return;
    try {
      await fetch(`${API_URL}/api/promotions/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchPromotions();
      fetchStats();
    } catch (error) {
      console.error('Error deleting:', error);
    }
  };

  const isActive = (p: Promotion) => p.is_active && new Date() >= new Date(p.start_date) && new Date() <= new Date(p.end_date);

  const getTypeBadge = (type: string) => {
    const map: Record<string, { label: string, icon: any, color: string }> = {
      percentage: { label: 'Percentage', icon: Percent, color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' },
      fixed: { label: 'Fixed Amount', icon: DollarSign, color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' },
      buy_x_get_y: { label: 'Buy X Get Y', icon: Ticket, color: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' },
    };
    const { label, icon: Icon, color } = map[type] || map.percentage;
    return <span className={`px-2 py-1 rounded-full text-xs font-medium ${color} flex items-center gap-1 w-fit`}><Icon className="w-3 h-3" />{label}</span>;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Tag className="w-8 h-8 text-blue-600" />
            Promotions
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Manage discounts and promo codes</p>
        </div>
        <button onClick={() => { setEditing(null); setFormData(getInitialFormData()); setShowModal(true); }} className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium shadow-sm transition-colors">
          <Plus className="w-4 h-4" />
          New Promotion
        </button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-100 dark:border-gray-700">
            <p className="text-xs text-gray-500">Total</p><p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.total}</p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-100 dark:border-gray-700">
            <p className="text-xs text-gray-500">Active</p><p className="text-2xl font-bold text-green-600 dark:text-green-400">{stats.active_count}</p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-100 dark:border-gray-700">
            <p className="text-xs text-gray-500">Percentage</p><p className="text-2xl font-bold text-blue-600 dark:text-blue-400">{stats.percentage_count}</p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-100 dark:border-gray-700">
            <p className="text-xs text-gray-500">Fixed Amount</p><p className="text-2xl font-bold text-green-600 dark:text-green-400">{stats.fixed_count}</p>
          </div>
        </div>
      )}

      {/* Message */}
      {message && (
        <div className={`flex items-center gap-3 p-4 rounded-xl border ${message.type === 'success' ? 'bg-green-50 text-green-700 border-green-100 dark:bg-green-900/20 dark:text-green-400 dark:border-green-800' : 'bg-red-50 text-red-700 border-red-100 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800'}`}>
          {message.type === 'success' ? <CheckCircle className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
          <span className="text-sm font-medium">{message.text}</span>
          <button onClick={() => setMessage(null)} className="ml-auto"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Promotions Grid */}
      {loading ? <div className="p-8 text-center">Loading...</div> : promotions.length === 0 ? <div className="p-8 text-center text-gray-500">No promotions yet. Click "New Promotion" to create one.</div> : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {promotions.map(p => (
            <div key={p.id} className={`bg-white dark:bg-gray-800 rounded-xl border p-5 ${isActive(p) ? 'border-green-200 dark:border-green-800' : 'border-gray-100 dark:border-gray-700'}`}>
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-white">{p.name}</h3>
                  {p.code && <p className="text-xs font-mono text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 px-2 py-0.5 rounded inline-block mt-1">{p.code}</p>}
                </div>
                <span className={`px-2 py-1 text-xs rounded-full ${isActive(p) ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-gray-100 text-gray-500'}`}>{isActive(p) ? 'Active' : 'Inactive'}</span>
              </div>

              {getTypeBadge(p.type)}

              <div className="mt-4 space-y-1 text-sm">
                <p className="text-gray-600 dark:text-gray-300"><span className="font-semibold text-xl">{p.type === 'percentage' ? `${p.value}%` : new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(p.value)}</span> discount</p>
                {p.min_purchase > 0 && <p className="text-gray-500 text-xs">Min. purchase: {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(p.min_purchase)}</p>}
                {p.max_discount && <p className="text-gray-500 text-xs">Max discount: {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(p.max_discount)}</p>}
                <p className="text-gray-500 text-xs flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(p.start_date).toLocaleDateString('id-ID')} - {new Date(p.end_date).toLocaleDateString('id-ID')}</p>
              </div>

              <div className="flex gap-2 mt-4">
                <button onClick={() => { setEditing(p); setFormData({ code: p.code || '', name: p.name, type: p.type, value: p.value, min_purchase: p.min_purchase, max_discount: p.max_discount?.toString() || '', start_date: p.start_date.split('T')[0], end_date: p.end_date.split('T')[0], is_active: p.is_active }); setShowModal(true); }} className="flex-1 flex items-center justify-center gap-1 px-3 py-2 border border-gray-200 dark:border-gray-600 rounded-lg text-sm hover:bg-gray-50 dark:hover:bg-gray-700">
                  <Edit className="w-3.5 h-3.5" /> Edit
                </button>
                <button onClick={() => handleDelete(p.id)} className="flex items-center justify-center gap-1 px-3 py-2 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 rounded-lg text-sm hover:bg-red-50 dark:hover:bg-red-900/20">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-lg w-full shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-700">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">{editing ? 'Edit Promotion' : 'New Promotion'}</h2>
              <button onClick={() => { setShowModal(false); setEditing(null); setMessage(null); }} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-xs text-gray-500">Name *</label>
                <input type="text" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600" placeholder="Summer Sale" />
              </div>
              <div>
                <label className="text-xs text-gray-500">Promo Code (optional)</label>
                <input type="text" value={formData.code} onChange={e => setFormData({ ...formData, code: e.target.value.toUpperCase() })} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 uppercase" placeholder="SUMMER2024" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500">Type</label>
                  <select value={formData.type} onChange={e => setFormData({ ...formData, type: e.target.value as Promotion['type'] })} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600">
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount</option>
                    <option value="buy_x_get_y">Buy X Get Y</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500">Value *</label>
                  <input type="number" value={formData.value} onChange={e => setFormData({ ...formData, value: parseFloat(e.target.value) || 0 })} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600" />
                </div>
              </div>
              <div>
                <label className="text-xs text-gray-500">Min Purchase</label>
                <input type="number" value={formData.min_purchase} onChange={e => setFormData({ ...formData, min_purchase: parseFloat(e.target.value) || 0 })} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600" />
              </div>
              {formData.type === 'percentage' && (
                <div>
                  <label className="text-xs text-gray-500">Max Discount (optional)</label>
                  <input type="number" value={formData.max_discount} onChange={e => setFormData({ ...formData, max_discount: e.target.value })} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600" />
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500">Start Date</label>
                  <input type="date" value={formData.start_date} onChange={e => setFormData({ ...formData, start_date: e.target.value })} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600" />
                </div>
                <div>
                  <label className="text-xs text-gray-500">End Date *</label>
                  <input type="date" value={formData.end_date} onChange={e => setFormData({ ...formData, end_date: e.target.value })} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600" />
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={formData.is_active} onChange={e => setFormData({ ...formData, is_active: e.target.checked })} className="w-4 h-4" />
                <span className="text-sm text-gray-700 dark:text-gray-300">Active</span>
              </label>
            </div>
            <div className="flex gap-3 p-6 border-t border-gray-100 dark:border-gray-700">
              <button onClick={() => { setShowModal(false); setEditing(null); setMessage(null); }} className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 font-medium">Cancel</button>
              <button onClick={handleSubmit} disabled={saving} className="flex-1 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 disabled:cursor-not-allowed text-white rounded-lg font-medium flex items-center justify-center gap-2">
                {saving ? (
                  <>
                    <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Saving...
                  </>
                ) : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}