'use client';

import { useState, useEffect } from 'react';
import { ArrowLeftRight, Plus, Check, X, Eye, Package, ArrowRight, Clock, AlertCircle } from 'lucide-react';
import { useAuth } from '@/src/lib/auth-context';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export default function TransfersPage() {
  const { token } = useAuth();
  const [transfers, setTransfers] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedTransfer, setSelectedTransfer] = useState<any>(null);
  const [formData, setFormData] = useState({
    from_warehouse_id: '',
    to_warehouse_id: '',
    notes: '',
    items: [{ product_id: '', quantity: 1 }]
  });

  const fetchTransfers = async () => {
    try {
      const res = await fetch(`${API_URL}/api/inventory-transfer`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) setTransfers(data.data);
    } catch (error) {
      console.error('Fetch transfers error:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchWarehouses = async () => {
    try {
      const res = await fetch(`${API_URL}/api/warehouses`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) setWarehouses(data.data);
    } catch (error) {
      console.error('Fetch warehouses error:', error);
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await fetch(`${API_URL}/api/products`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) setProducts(data.data);
    } catch (error) {
      console.error('Fetch products error:', error);
    }
  };

  useEffect(() => {
    fetchTransfers();
    fetchWarehouses();
    fetchProducts();
  }, [token]);

  const handleCreateTransfer = async () => {
    try {
      const items = formData.items
        .filter(item => item.product_id && item.quantity > 0)
        .map(item => ({ product_id: parseInt(item.product_id as string), quantity: parseInt(item.quantity as unknown as string) }));

      const res = await fetch(`${API_URL}/api/inventory-transfer`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          from_warehouse_id: parseInt(formData.from_warehouse_id),
          to_warehouse_id: parseInt(formData.to_warehouse_id),
          notes: formData.notes,
          items
        })
      });

      const data = await res.json();
      if (data.success) {
        setShowCreateModal(false);
        setFormData({ from_warehouse_id: '', to_warehouse_id: '', notes: '', items: [{ product_id: '', quantity: 1 }] });
        fetchTransfers();
      }
    } catch (error) {
      console.error('Create transfer error:', error);
    }
  };

  const handleApprove = async (id: number) => {
    try {
      await fetch(`${API_URL}/api/inventory-transfer/${id}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchTransfers();
    } catch (error) {
      console.error('Approve transfer error:', error);
    }
  };

  const handleReject = async (id: number) => {
    try {
      await fetch(`${API_URL}/api/inventory-transfer/${id}/reject`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ rejection_reason: 'Rejected' })
      });
      fetchTransfers();
    } catch (error) {
      console.error('Reject transfer error:', error);
    }
  };

  const addItem = () => setFormData({ ...formData, items: [...formData.items, { product_id: '', quantity: 1 }] });
  const removeItem = (index: number) => setFormData({ ...formData, items: formData.items.filter((_, i) => i !== index) });
  const updateItem = (index: number, field: string, value: string | number) => {
    const newItems = [...formData.items];
    newItems[index] = { ...newItems[index], [field]: value };
    setFormData({ ...formData, items: newItems });
  };

  const statusColors: Record<string, string> = {
    pending: 'bg-yellow-50 dark:bg-yellow-900/30 text-yellow-700 border-yellow-100',
    completed: 'bg-green-50 dark:bg-green-900/30 text-green-700 border-green-100',
    rejected: 'bg-red-50 dark:bg-red-900/30 text-red-700 border-red-100'
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Transfer Antar Gudang</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Kelola perpindahan stok antar gudang</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          Transfer Baru
        </button>
      </div>

      {/* Transfers List */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
          </div>
        ) : transfers.length === 0 ? (
          <div className="text-center py-12">
            <ArrowLeftRight className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
            <p className="text-gray-500 dark:text-gray-400">Belum ada transfer</p>
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-900">
              <tr>
                <th className="text-left p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Dari</th>
                <th className="text-left p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Ke</th>
                <th className="text-center p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Tanggal</th>
                <th className="text-center p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Status</th>
                <th className="text-center p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {transfers.map((transfer) => (
                <tr key={transfer.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                  <td className="p-4 text-sm">{transfer.from_warehouse_name}</td>
                  <td className="p-4 text-sm">{transfer.to_warehouse_name}</td>
                  <td className="p-4 text-sm text-center">{new Date(transfer.transfer_date).toLocaleDateString('id-ID')}</td>
                  <td className="p-4 text-center">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${statusColors[transfer.status]}`}>
                      {transfer.status === 'pending' && <Clock className="w-3 h-3 inline mr-1" />}
                      {transfer.status === 'completed' && <Check className="w-3 h-3 inline mr-1" />}
                      {transfer.status === 'rejected' && <X className="w-3 h-3 inline mr-1" />}
                      {transfer.status.charAt(0).toUpperCase() + transfer.status.slice(1)}
                    </span>
                  </td>
                  <td className="p-4 text-center">
                    <div className="flex items-center justify-center gap-2">
                      {transfer.status === 'pending' && (
                        <>
                          <button onClick={() => handleApprove(transfer.id)} className="p-1.5 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/30 rounded-lg">
                            <Check className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleReject(transfer.id)} className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg">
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
              <h2 className="text-xl font-bold">Transfer Baru</h2>
              <button onClick={() => setShowCreateModal(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Dari Gudang</label>
                  <select
                    value={formData.from_warehouse_id}
                    onChange={(e) => setFormData({ ...formData, from_warehouse_id: e.target.value })}
                    className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl"
                  >
                    <option value="">Pilih Gudang Asal</option>
                    {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Ke Gudang</label>
                  <select
                    value={formData.to_warehouse_id}
                    onChange={(e) => setFormData({ ...formData, to_warehouse_id: e.target.value })}
                    className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl"
                  >
                    <option value="">Pilih Gudang Tujuan</option>
                    {warehouses.filter(w => w.id !== parseInt(formData.from_warehouse_id)).map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select>
                </div>
              </div>

              {/* Items */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium">Produk</label>
                  <button onClick={addItem} className="text-sm text-blue-600 hover:text-blue-700">+ Tambah</button>
                </div>
                {formData.items.map((item, index) => (
                  <div key={index} className="flex gap-2 mb-2">
                    <select
                      value={item.product_id}
                      onChange={(e) => updateItem(index, 'product_id', e.target.value)}
                      className="flex-1 px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl"
                    >
                      <option value="">Pilih Produk</option>
                      {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                    <input
                      type="number"
                      value={item.quantity}
                      onChange={(e) => updateItem(index, 'quantity', e.target.value)}
                      min="1"
                      className="w-24 px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl"
                    />
                    {formData.items.length > 1 && (
                      <button onClick={() => removeItem(index)} className="p-2.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-xl">
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Catatan</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl"
                  rows={3}
                />
              </div>
            </div>
            <div className="p-6 border-t border-gray-100 dark:border-gray-700 flex justify-end gap-3">
              <button onClick={() => setShowCreateModal(false)} className="px-4 py-2.5 border border-gray-200 dark:border-gray-600 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700">
                Batal
              </button>
              <button onClick={handleCreateTransfer} className="px-4 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700">
                Buat Transfer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}