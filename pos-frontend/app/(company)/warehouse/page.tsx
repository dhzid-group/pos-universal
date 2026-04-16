'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/src/lib/auth-context';
import { Building2, Plus, Edit, Trash2, ArrowRightLeft, Package, AlertTriangle, Filter, X } from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

interface Warehouse {
  id: number;
  name: string;
  location: string | null;
  is_active: boolean;
  store_id: number | null;
  product_count: number;
  total_quantity: number;
}

interface InventoryItem {
  id: number;
  product_id: number;
  warehouse_id: number;
  product_name: string;
  sku: string;
  warehouse_name: string;
  quantity: number;
  min_stock: number;
}

export default function WarehousePage() {
  const { user, token } = useAuth();
  const [activeTab, setActiveTab] = useState<'warehouses' | 'inventory' | 'transfers'>('warehouses');
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [selectedWarehouse, setSelectedWarehouse] = useState<Warehouse | null>(null);
  const [formData, setFormData] = useState({ name: '', location: '', store_id: '', is_active: true });
  const [transferData, setTransferData] = useState({ product_id: '', from_warehouse: '', to_warehouse: '', quantity: 0, notes: '' });
  const [products, setProducts] = useState<any[]>([]);

  const fetchWarehouses = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/warehouses`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setWarehouses(data.data || []);
    } catch (error) {
      console.error('Error fetching warehouses:', error);
    } finally {
      setLoading(false);
    }
  }, [token]);

  const fetchInventory = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/inventory`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setInventory(data.data || []);
    } catch (error) {
      console.error('Error fetching inventory:', error);
    }
  }, [token]);

  const fetchProducts = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/products`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setProducts(data.data || []);
    } catch (error) {
      console.error('Error fetching products:', error);
    }
  }, [token]);

  useEffect(() => {
    fetchWarehouses();
    fetchInventory();
    fetchProducts();
  }, [fetchWarehouses, fetchInventory, fetchProducts]);

  const handleSubmit = async () => {
    if (!token) return;
    try {
      const method = selectedWarehouse ? 'PUT' : 'POST';
      const url = selectedWarehouse ? `${API_URL}/api/warehouses/${selectedWarehouse.id}` : `${API_URL}/api/warehouses`;
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(formData)
      });
      const data = await res.json();
      if (data.success) {
        setShowModal(false);
        setFormData({ name: '', location: '', store_id: '', is_active: true });
        setSelectedWarehouse(null);
        fetchWarehouses();
      }
    } catch (error) {
      console.error('Error saving warehouse:', error);
    }
  };

  const handleTransfer = async () => {
    if (!token || !transferData.from_warehouse || !transferData.to_warehouse || !transferData.quantity) return;
    try {
      const res = await fetch(`${API_URL}/api/inventory/transfer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(transferData)
      });
      const data = await res.json();
      if (data.success) {
        setShowTransferModal(false);
        setTransferData({ product_id: '', from_warehouse: '', to_warehouse: '', quantity: 0, notes: '' });
        fetchInventory();
      }
    } catch (error) {
      console.error('Error transferring inventory:', error);
    }
  };

  const handleDelete = async (id: number) => {
    if (!token || !confirm('Delete this warehouse?')) return;
    try {
      await fetch(`${API_URL}/api/warehouses/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchWarehouses();
    } catch (error) {
      console.error('Error deleting warehouse:', error);
    }
  };

  const lowStockItems = inventory.filter(i => i.quantity <= i.min_stock);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-8 h-8 text-indigo-600" />
            Warehouse
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Manage warehouses & inventory</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowTransferModal(true)} className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-medium shadow-sm transition-colors">
            <ArrowRightLeft className="w-4 h-4" />
            Transfer Stock
          </button>
          <button onClick={() => { setShowModal(true); setSelectedWarehouse(null); setFormData({ name: '', location: '', store_id: '', is_active: true }); }} className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium shadow-sm transition-colors">
            <Plus className="w-4 h-4" />
            Add Warehouse
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-1 bg-white dark:bg-gray-800 p-1 rounded-xl border border-gray-100 dark:border-gray-700 w-fit">
        <button onClick={() => setActiveTab('warehouses')} className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === 'warehouses' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'}`}>Warehouses</button>
        <button onClick={() => setActiveTab('inventory')} className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === 'inventory' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'}`}>Inventory ({inventory.length})</button>
        <button onClick={() => setActiveTab('transfers')} className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === 'transfers' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'}`}>Low Stock ({lowStockItems.length})</button>
      </div>

      {/* Warehouses Tab */}
      {activeTab === 'warehouses' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {warehouses.map(w => (
            <div key={w.id} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-white">{w.name}</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{w.location || 'No location'}</p>
                </div>
                <span className={`px-2 py-1 text-xs rounded-full ${w.is_active ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-gray-100 text-gray-500'}`}>{w.is_active ? 'Active' : 'Inactive'}</span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm mb-4">
                <div>
                  <p className="text-xs text-gray-500">Products</p>
                  <p className="font-medium text-gray-900 dark:text-white">{w.product_count}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Total Qty</p>
                  <p className="font-medium text-gray-900 dark:text-white">{w.total_quantity}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => { setSelectedWarehouse(w); setFormData({ name: w.name, location: w.location || '', store_id: w.store_id?.toString() || '', is_active: w.is_active }); setShowModal(true); }} className="flex-1 flex items-center justify-center gap-1 px-3 py-2 border border-gray-200 dark:border-gray-600 rounded-lg text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                  <Edit className="w-3.5 h-3.5" /> Edit
                </button>
                <button onClick={() => handleDelete(w.id)} className="flex items-center justify-center gap-1 px-3 py-2 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 rounded-lg text-sm hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
          {warehouses.length === 0 && <div className="col-span-full p-8 text-center text-gray-500 dark:text-gray-400">No warehouses. Create one to get started.</div>}
        </div>
      )}

      {/* Inventory Tab */}
      {activeTab === 'inventory' && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
          {loading ? <div className="p-8 text-center">Loading...</div> : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-750 text-xs text-gray-500 dark:text-gray-400 uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Product</th>
                    <th className="px-4 py-3 text-left">SKU</th>
                    <th className="px-4 py-3 text-left">Warehouse</th>
                    <th className="px-4 py-3 text-right">Quantity</th>
                    <th className="px-4 py-3 text-right">Min Stock</th>
                    <th className="px-4 py-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {inventory.map(i => (
                    <tr key={i.id} className="hover:bg-gray-50 dark:hover:bg-gray-750">
                      <td className="px-4 py-3 text-sm font-medium text-gray-900 dark:text-white">{i.product_name}</td>
                      <td className="px-4 py-3 text-sm text-gray-500">{i.sku}</td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{i.warehouse_name}</td>
                      <td className={`px-4 py-3 text-right text-sm font-semibold ${i.quantity <= i.min_stock ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-white'}`}>{i.quantity}</td>
                      <td className="px-4 py-3 text-right text-sm text-gray-500">{i.min_stock}</td>
                      <td className="px-4 py-3 text-center">
                        {i.quantity === 0 ? <span className="px-2 py-1 text-xs rounded-full bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">Out of Stock</span> :
                         i.quantity <= i.min_stock ? <span className="px-2 py-1 text-xs rounded-full bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400">Low Stock</span> :
                         <span className="px-2 py-1 text-xs rounded-full bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">In Stock</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Low Stock Tab */}
      {activeTab === 'transfers' && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-red-200 dark:border-red-800 overflow-hidden">
          <div className="p-4 bg-red-50 dark:bg-red-900/20 border-b border-red-100 dark:border-red-800 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            <h3 className="font-medium text-red-700 dark:text-red-400">Items Below Minimum Stock</h3>
          </div>
          {lowStockItems.length === 0 ? <div className="p-8 text-center text-gray-500">No items below minimum stock ✓</div> : (
            <div className="divide-y divide-gray-100 dark:divide-gray-700">
              {lowStockItems.map(i => (
                <div key={i.id} className="flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-gray-750">
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">{i.product_name}</p>
                    <p className="text-sm text-gray-500">{i.sku} • {i.warehouse_name}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-red-600 dark:text-red-400">{i.quantity}</p>
                    <p className="text-xs text-gray-400">Min: {i.min_stock}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full shadow-xl">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-700">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">{selectedWarehouse ? 'Edit Warehouse' : 'Add Warehouse'}</h2>
              <button onClick={() => setShowModal(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div><label className="text-xs text-gray-500">Warehouse Name *</label><input type="text" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className="w-full mt-1 px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-sm" placeholder="e.g., Main Warehouse" /></div>
              <div><label className="text-xs text-gray-500">Location</label><input type="text" value={formData.location} onChange={e => setFormData({ ...formData, location: e.target.value })} className="w-full mt-1 px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-sm" placeholder="e.g., Building A, Floor 1" /></div>
            </div>
            <div className="flex gap-3 p-6 border-t border-gray-100 dark:border-gray-700">
              <button onClick={() => setShowModal(false)} className="flex-1 px-4 py-2.5 border rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 font-medium">Cancel</button>
              <button onClick={handleSubmit} className="flex-1 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium">Save</button>
            </div>
          </div>
        </div>
      )}

      {/* Transfer Modal */}
      {showTransferModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full shadow-xl">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-700">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">Transfer Stock</h2>
              <button onClick={() => setShowTransferModal(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <div className="p-6 space-y-4">
              <select value={transferData.product_id} onChange={e => setTransferData({ ...transferData, product_id: e.target.value })} className="w-full px-3 py-2.5 border rounded-lg bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-sm">
                <option value="">Select Product</option>
                {products.map(p => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
              </select>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="text-xs text-gray-500">From</label><input type="text" value={transferData.from_warehouse} onChange={e => setTransferData({ ...transferData, from_warehouse: e.target.value })} className="w-full mt-1 px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-sm" placeholder="Warehouse ID" /></div>
                <div><label className="text-xs text-gray-500">To</label><input type="text" value={transferData.to_warehouse} onChange={e => setTransferData({ ...transferData, to_warehouse: e.target.value })} className="w-full mt-1 px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-sm" placeholder="Warehouse ID" /></div>
              </div>
              <div><label className="text-xs text-gray-500">Quantity</label><input type="number" value={transferData.quantity} onChange={e => setTransferData({ ...transferData, quantity: parseInt(e.target.value) || 0 })} className="w-full mt-1 px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-sm" /></div>
              <div><label className="text-xs text-gray-500">Notes</label><textarea value={transferData.notes} onChange={e => setTransferData({ ...transferData, notes: e.target.value })} rows={2} className="w-full mt-1 px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-sm resize-none" /></div>
            </div>
            <div className="flex gap-3 p-6 border-t border-gray-100 dark:border-gray-700">
              <button onClick={() => setShowTransferModal(false)} className="flex-1 px-4 py-2.5 border rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 font-medium">Cancel</button>
              <button onClick={handleTransfer} className="flex-1 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium">Transfer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}