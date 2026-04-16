'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../../src/lib/auth-context';
import {
  Store, Plus, Search, RefreshCw, Edit, Trash2, X, AlertTriangle,
  Users, UserPlus, MapPin, Mail, Phone, UserCheck, Eye
} from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export default function StoresPage() {
  const { user, token, logout } = useAuth();
  const router = useRouter();
  const [stores, setStores] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showCreateUserModal, setShowCreateUserModal] = useState(false);
  const [selectedStore, setSelectedStore] = useState<any>(null);
  const [storeUsers, setStoreUsers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<any>({});
  const [managers, setManagers] = useState<any[]>([]);

  useEffect(() => {
    if (!user) {
      router.push('/login');
      return;
    }
    if (!['super_admin', 'admin'].includes(user.role)) {
      router.push('/dashboard');
      return;
    }
    fetchStores();
    fetchManagers();
  }, [user, router, page]);

  const fetchStores = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `${API_URL}/api/stores?page=${page}&limit=20&search=${search}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await response.json();
      if (data.success) {
        setStores(data.data || []);
        setPagination(data.pagination || {});
      }
    } catch (error) {
      console.error('Failed to fetch stores:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchManagers = async () => {
    try {
      const response = await fetch(
        `${API_URL}/api/stores/managers/available`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await response.json();
      if (data.success) {
        setManagers(data.managers);
      }
    } catch (error) {
      console.error('Failed to fetch managers:', error);
    }
  };

  const toggleStoreStatus = async (storeId: number, currentStatus: boolean) => {
    try {
      await fetch(`${API_URL}/api/stores/${storeId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ is_active: !currentStatus })
      });
      fetchStores();
    } catch (error) {
      console.error('Failed to update store:', error);
    }
  };

  const deleteStore = async (storeId: number) => {
    if (!confirm('Are you sure you want to delete this store?')) return;
    try {
      const response = await fetch(`${API_URL}/api/stores/${storeId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        fetchStores();
      } else {
        alert(data.message || 'Failed to delete store');
      }
    } catch (error) {
      console.error('Failed to delete store:', error);
    }
  };

  const viewStoreDetail = async (storeId: number) => {
    try {
      const response = await fetch(`${API_URL}/api/stores/${storeId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        setSelectedStore(data.store);
        setStoreUsers(data.users || []);
        setShowDetailModal(true);
      }
    } catch (error) {
      console.error('Failed to fetch store detail:', error);
    }
  };

  const handleEditStore = async (storeId: number) => {
    try {
      const response = await fetch(`${API_URL}/api/stores/${storeId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        setSelectedStore(data.store);
        setShowEditModal(true);
      }
    } catch (error) {
      console.error('Failed to fetch store for edit:', error);
    }
  };

  const handleCreateUserForStore = (storeId: number) => {
    const store = stores.find(s => s.id === storeId);
    setSelectedStore(store);
    setShowCreateUserModal(true);
  };

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-700">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <Store className="w-8 h-8 text-blue-600 dark:text-blue-400" />
            <div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">Store Management</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">Manage your company stores</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm"
            >
              <Plus className="w-4 h-4" />
              Add Store
            </button>
            <button
              onClick={fetchStores}
              className="p-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:text-white"
            >
              <RefreshCw className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Search */}
        <div className="mb-6">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onBlur={() => fetchStores()}
              placeholder="Search stores..."
              className="w-full pl-10 pr-4 py-2 border rounded-lg text-sm text-gray-900 dark:text-white"
            />
          </div>
        </div>

        {/* Stores Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {loading ? (
            <div className="col-span-full text-center py-8 text-gray-500 dark:text-gray-400">Loading...</div>
          ) : stores.length === 0 ? (
            <div className="col-span-full text-center py-8 text-gray-500 dark:text-gray-400">No stores found</div>
          ) : (
            stores.map((store) => (
              <div key={store.id} className="bg-white dark:bg-gray-800 rounded-xl shadow-sm overflow-hidden hover:shadow-md transition-shadow">
                <div className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900 dark:text-white text-lg">{store.name}</h3>
                      <p className="text-sm text-gray-500 dark:text-gray-400">Key: {store.store_key}</p>
                    </div>
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                      store.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                    }`}>
                      {store.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400 mb-4">
                    {store.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="w-4 h-4" />
                        <span>{store.email}</span>
                      </div>
                    )}
                    {store.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="w-4 h-4" />
                        <span>{store.phone}</span>
                      </div>
                    )}
                    {store.address && (
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4" />
                        <span className="truncate">{store.address}</span>
                      </div>
                    )}
                    {store.manager_name && (
                      <div className="flex items-center gap-2">
                        <UserCheck className="w-4 h-4" />
                        <span>Manager: {store.manager_name}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-gray-100 dark:border-gray-700">
                    <div className="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400">
                      <Users className="w-4 h-4" />
                      <span>{store.user_count || 0} users</span>
                    </div>
                    <div className="flex gap-1">
                      <button
                        onClick={() => viewStoreDetail(store.id)}
                        className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                        title="View Details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleCreateUserForStore(store.id)}
                        className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-green-600 dark:text-green-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                        title="Add User"
                      >
                        <UserPlus className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleEditStore(store.id)}
                        className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-yellow-600 dark:text-yellow-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                        title="Edit"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => toggleStoreStatus(store.id, store.is_active)}
                        className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-purple-600 dark:text-purple-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                        title={store.is_active ? 'Deactivate' : 'Activate'}
                      >
                        <UserCheck className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => deleteStore(store.id)}
                        className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-red-600 dark:text-red-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex justify-between items-center mt-6 bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm">
            <span className="text-sm text-gray-600 dark:text-gray-400">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1 rounded border disabled:opacity-50 dark:bg-gray-700 dark:border-gray-600"
              >
                Previous
              </button>
              <button
                onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))}
                disabled={page === pagination.totalPages}
                className="px-3 py-1 rounded border disabled:opacity-50 dark:bg-gray-700 dark:border-gray-600"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Create Store Modal */}
      {showCreateModal && (
        <StoreFormModal
          token={token}
          managers={managers}
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false);
            fetchStores();
            fetchManagers();
          }}
        />
      )}

      {/* Edit Store Modal */}
      {showEditModal && selectedStore && (
        <StoreFormModal
          token={token}
          store={selectedStore}
          managers={managers}
          onClose={() => setShowEditModal(false)}
          onSuccess={() => {
            setShowEditModal(false);
            setSelectedStore(null);
            fetchStores();
            fetchManagers();
          }}
        />
      )}

      {/* Store Detail Modal */}
      {showDetailModal && selectedStore && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-700">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{selectedStore.name}</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">Store Key: {selectedStore.store_key}</p>
              </div>
              <button onClick={() => { setShowDetailModal(false); setSelectedStore(null); }} className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:text-gray-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Email</p>
                  <p className="font-medium text-gray-900 dark:text-white">{selectedStore.email || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Phone</p>
                  <p className="font-medium text-gray-900 dark:text-white">{selectedStore.phone || '-'}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-sm text-gray-500 dark:text-gray-400">Address</p>
                  <p className="font-medium text-gray-900 dark:text-white">{selectedStore.address || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Manager</p>
                  <p className="font-medium text-gray-900 dark:text-white">{selectedStore.manager_name || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Status</p>
                  <span className={`inline-block px-2 py-1 text-xs font-medium rounded-full ${
                    selectedStore.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                  }`}>
                    {selectedStore.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>

              <div className="border-t border-gray-100 dark:border-gray-700 pt-4">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    Store Users ({storeUsers.length})
                  </h4>
                  <button
                    onClick={() => {
                      setShowDetailModal(false);
                      handleCreateUserForStore(selectedStore.id);
                    }}
                    className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 text-xs"
                  >
                    <UserPlus className="w-3 h-3" />
                    Add User
                  </button>
                </div>
                {storeUsers.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">No users assigned to this store</p>
                ) : (
                  <div className="space-y-2">
                    {storeUsers.map((u: any) => (
                      <div key={u.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white text-sm">{u.full_name}</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">{u.email}</p>
                        </div>
                        <div className="text-right">
                          <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${
                            u.role === 'admin' ? 'bg-blue-100 text-blue-700' :
                            u.role === 'manager' ? 'bg-purple-100 text-purple-700' :
                            u.role === 'cashier' ? 'bg-green-100 text-green-700' :
                            'bg-yellow-100 text-yellow-700'
                          }`}>
                            {u.role}
                          </span>
                          <p className={`text-xs mt-1 ${u.is_active ? 'text-green-600' : 'text-red-600'}`}>
                            {u.is_active ? 'Active' : 'Inactive'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create User from Store Modal */}
      {showCreateUserModal && selectedStore && (
        <CreateUserFromStoreModal
          token={token}
          storeId={selectedStore.id}
          storeName={selectedStore.name}
          onClose={() => { setShowCreateUserModal(false); setSelectedStore(null); }}
          onSuccess={() => {
            setShowCreateUserModal(false);
            setSelectedStore(null);
            fetchStores();
          }}
        />
      )}
    </div>
  );
}

// Store Form Modal Component (Create/Edit)
function StoreFormModal({ 
  token, 
  store, 
  managers, 
  onClose, 
  onSuccess 
}: { 
  token: string | null; 
  store?: any; 
  managers: any[]; 
  onClose: () => void; 
  onSuccess: () => void;
}) {
  const isEdit = !!store;
  const [formData, setFormData] = useState({
    store_key: store?.store_key || '',
    name: store?.name || '',
    email: store?.email || '',
    phone: store?.phone || '',
    address: store?.address || '',
    manager_id: store?.manager_id || ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const url = isEdit ? `${API_URL}/api/stores/${store.id}` : `${API_URL}/api/stores`;
      const method = isEdit ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to save store');
      }

      onSuccess();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center p-6 border-b">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            {isEdit ? 'Edit Store' : 'Create New Store'}
          </h2>
          <button onClick={onClose} className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:text-gray-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/30 border border-red-200 rounded-lg text-red-600 dark:text-red-400 text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Store Key</label>
            <input
              type="text"
              value={formData.store_key}
              onChange={(e) => setFormData({ ...formData, store_key: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm text-gray-900 dark:text-white"
              placeholder="e.g., cabang-utama"
              required
              disabled={isEdit}
            />
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Unique identifier for this store (cannot be changed)</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Store Name</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm text-gray-900 dark:text-white"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email</label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm text-gray-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Phone</label>
            <input
              type="text"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm text-gray-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Address</label>
            <textarea
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm text-gray-900 dark:text-white"
              rows={2}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Manager (Optional)</label>
            <select
              value={formData.manager_id}
              onChange={(e) => setFormData({ ...formData, manager_id: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm text-gray-900 dark:text-white"
            >
              <option value="">No Manager</option>
              {managers.map(m => (
                <option key={m.id} value={m.id}>{m.full_name} ({m.email})</option>
              ))}
            </select>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Only shows managers not assigned to any store</p>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border rounded-lg text-sm hover:bg-gray-50 dark:hover:bg-gray-700 dark:bg-gray-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? (isEdit ? 'Updating...' : 'Creating...') : (isEdit ? 'Update Store' : 'Create Store')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Create User from Store Modal Component
function CreateUserFromStoreModal({
  token,
  storeId,
  storeName,
  onClose,
  onSuccess
}: {
  token: string | null;
  storeId: number;
  storeName: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    full_name: '',
    role: 'cashier',
    phone: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const ROLE_LABELS: Record<string, string> = {
    admin: 'Admin',
    manager: 'Manager',
    cashier: 'Cashier',
    warehouse_staff: 'Warehouse Staff',
    hr_staff: 'HR Staff'
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/stores/${storeId}/users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to create user');
      }

      onSuccess();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl w-full max-w-md">
        <div className="flex justify-between items-center p-6 border-b">
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Create User for {storeName}</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">User will be automatically assigned to this store</p>
          </div>
          <button onClick={onClose} className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:text-gray-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/30 border border-red-200 rounded-lg text-red-600 dark:text-red-400 text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Full Name</label>
            <input
              type="text"
              value={formData.full_name}
              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm text-gray-900 dark:text-white"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Username</label>
            <input
              type="text"
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm text-gray-900 dark:text-white"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email</label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm text-gray-900 dark:text-white"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Password</label>
            <input
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm text-gray-900 dark:text-white"
              required
              minLength={6}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Role</label>
            <select
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm text-gray-900 dark:text-white"
            >
              {['admin', 'manager', 'cashier', 'warehouse_staff', 'hr_staff'].map(role => (
                <option key={role} value={role}>{ROLE_LABELS[role]}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Phone</label>
            <input
              type="text"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm text-gray-900 dark:text-white"
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border rounded-lg text-sm hover:bg-gray-50 dark:hover:bg-gray-700 dark:bg-gray-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Creating...' : 'Create User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}