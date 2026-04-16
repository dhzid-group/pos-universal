'use client';

import { useState, useEffect } from 'react';
import { RotateCcw, Plus, Check, X, Eye, Clock, AlertCircle, Package, DollarSign } from 'lucide-react';
import { useAuth } from '@/src/lib/auth-context';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export default function ReturnsPage() {
  const { token } = useAuth();
  const [returns, setReturns] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedReturn, setSelectedReturn] = useState<any>(null);
  const [formData, setFormData] = useState({
    transaction_id: '',
    reason: '',
    notes: '',
    refund_method: 'original',
    items: [{ transaction_item_id: '', quantity: 1, refund_amount: 0 }]
  });

  const fetchReturns = async () => {
    try {
      const res = await fetch(`${API_URL}/api/returns`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) setReturns(data.data);
    } catch (error) {
      console.error('Fetch returns error:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchTransactions = async () => {
    try {
      const res = await fetch(`${API_URL}/api/transactions?limit=50`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) setTransactions(data.data);
    } catch (error) {
      console.error('Fetch transactions error:', error);
    }
  };

  useEffect(() => {
    fetchReturns();
    fetchTransactions();
  }, [token]);

  const handleCreateReturn = async () => {
    try {
      const items = formData.items
        .filter(item => item.transaction_item_id && item.quantity > 0)
        .map(item => ({
          transaction_item_id: parseInt(item.transaction_item_id as unknown as string),
          quantity: parseInt(item.quantity as unknown as string),
          refund_amount: parseFloat(item.refund_amount as unknown as string)
        }));

      const totalRefund = items.reduce((sum, item) => sum + item.refund_amount, 0);

      const res = await fetch(`${API_URL}/api/returns`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          transaction_id: parseInt(formData.transaction_id),
          reason: formData.reason,
          notes: formData.notes,
          refund_method: formData.refund_method,
          total_refund_amount: totalRefund,
          items
        })
      });

      const data = await res.json();
      if (data.success) {
        setShowCreateModal(false);
        setFormData({
          transaction_id: '',
          reason: '',
          notes: '',
          refund_method: 'original',
          items: [{ transaction_item_id: '', quantity: 1, refund_amount: 0 }]
        });
        fetchReturns();
      }
    } catch (error) {
      console.error('Create return error:', error);
    }
  };

  const handleApprove = async (id: number) => {
    try {
      await fetch(`${API_URL}/api/returns/${id}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchReturns();
    } catch (error) {
      console.error('Approve return error:', error);
    }
  };

  const handleReject = async (id: number) => {
    try {
      await fetch(`${API_URL}/api/returns/${id}/reject`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ rejection_reason: 'Ditolak' })
      });
      fetchReturns();
    } catch (error) {
      console.error('Reject return error:', error);
    }
  };

  const addItem = () => setFormData({
    ...formData,
    items: [...formData.items, { transaction_item_id: '', quantity: 1, refund_amount: 0 }]
  });

  const removeItem = (index: number) => setFormData({
    ...formData,
    items: formData.items.filter((_, i) => i !== index)
  });

  const updateItem = (index: number, field: string, value: string | number) => {
    const newItems = [...formData.items];
    newItems[index] = { ...newItems[index], [field]: value };
    setFormData({ ...formData, items: newItems });
  };

  const statusColors: Record<string, string> = {
    pending: 'bg-yellow-50 dark:bg-yellow-900/30 text-yellow-700 border-yellow-100',
    approved: 'bg-green-50 dark:bg-green-900/30 text-green-700 border-green-100',
    rejected: 'bg-red-50 dark:bg-red-900/30 text-red-700 border-red-100'
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency', currency: 'IDR', minimumFractionDigits: 0
    }).format(amount);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Return & Refund</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Kelola pengembalian barang dan refund</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          Return Baru
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 bg-yellow-50 dark:bg-yellow-900/30 rounded-xl flex items-center justify-center">
              <Clock className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
            </div>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">Pending</p>
          <p className="text-xl font-bold mt-1">{returns.filter(r => r.status === 'pending').length}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 bg-green-50 dark:bg-green-900/30 rounded-xl flex items-center justify-center">
              <Check className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">Disetujui</p>
          <p className="text-xl font-bold mt-1">{returns.filter(r => r.status === 'approved').length}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 bg-red-50 dark:bg-red-900/30 rounded-xl flex items-center justify-center">
              <X className="w-5 h-5 text-red-600 dark:text-red-400" />
            </div>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">Ditolak</p>
          <p className="text-xl font-bold mt-1">{returns.filter(r => r.status === 'rejected').length}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">Total Refund</p>
          <p className="text-xl font-bold mt-1">{formatCurrency(returns.reduce((sum, r) => sum + (r.total_refund_amount || 0), 0))}</p>
        </div>
      </div>

      {/* Returns List */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
          </div>
        ) : returns.length === 0 ? (
          <div className="text-center py-12">
            <RotateCcw className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
            <p className="text-gray-500 dark:text-gray-400">Belum ada return</p>
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-900">
              <tr>
                <th className="text-left p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Invoice</th>
                <th className="text-left p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Alasan</th>
                <th className="text-right p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Refund</th>
                <th className="text-center p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Tanggal</th>
                <th className="text-center p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Status</th>
                <th className="text-center p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {returns.map((ret) => (
                <tr key={ret.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                  <td className="p-4 text-sm font-mono">{ret.transaction_number || '-'}</td>
                  <td className="p-4 text-sm max-w-xs truncate">{ret.reason}</td>
                  <td className="p-4 text-sm text-right font-medium text-red-600">{formatCurrency(ret.total_refund_amount)}</td>
                  <td className="p-4 text-sm text-center">{new Date(ret.created_at).toLocaleDateString('id-ID')}</td>
                  <td className="p-4 text-center">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${statusColors[ret.status]}`}>
                      {ret.status === 'pending' && <Clock className="w-3 h-3 inline mr-1" />}
                      {ret.status === 'approved' && <Check className="w-3 h-3 inline mr-1" />}
                      {ret.status === 'rejected' && <X className="w-3 h-3 inline mr-1" />}
                      {ret.status.charAt(0).toUpperCase() + ret.status.slice(1)}
                    </span>
                  </td>
                  <td className="p-4 text-center">
                    <div className="flex items-center justify-center gap-2">
                      {ret.status === 'pending' && (
                        <>
                          <button onClick={() => handleApprove(ret.id)} className="p-1.5 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/30 rounded-lg" title="Setujui">
                            <Check className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleReject(ret.id)} className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg" title="Tolak">
                            <X className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between">
              <h2 className="text-xl font-bold">Return Baru</h2>
              <button onClick={() => setShowCreateModal(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Pilih Transaksi</label>
                <select
                  value={formData.transaction_id}
                  onChange={(e) => setFormData({ ...formData, transaction_id: e.target.value })}
                  className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl"
                >
                  <option value="">Pilih Transaksi</option>
                  {transactions.map(t => (
                    <option key={t.id} value={t.id}>{t.transaction_number} - {formatCurrency(t.total_amount)}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Alasan Return</label>
                <textarea
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl"
                  rows={3}
                  placeholder="Jelaskan alasan return..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Metode Refund</label>
                <select
                  value={formData.refund_method}
                  onChange={(e) => setFormData({ ...formData, refund_method: e.target.value })}
                  className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl"
                >
                  <option value="original">Sesuai Metode Pembayaran Asli</option>
                  <option value="cash">Tunai</option>
                  <option value="store_credit">Store Credit</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Catatan</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl"
                  rows={2}
                />
              </div>
            </div>
            <div className="p-6 border-t border-gray-100 dark:border-gray-700 flex justify-end gap-3">
              <button onClick={() => setShowCreateModal(false)} className="px-4 py-2.5 border border-gray-200 dark:border-gray-600 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700">
                Batal
              </button>
              <button onClick={handleCreateReturn} className="px-4 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700">
                Ajukan Return
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}