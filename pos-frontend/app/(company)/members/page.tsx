'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../../src/lib/auth-context';
import {
  Users, Plus, Search, Edit, Trash2, Star, Gift, Ticket,
  Phone, Mail, MapPin, X, CheckCircle, AlertCircle, Crown
} from 'lucide-react';

interface Member {
  id: number;
  member_number: string;
  full_name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  points: number;
  total_transactions: number;
  total_spent: number;
  tier: 'bronze' | 'silver' | 'gold' | 'platinum';
  join_date: string;
  last_transaction: string;
  vouchers: { id: number; code: string; name: string; discount: number; expiry: string; used: boolean }[];
}

export default function MembersPage() {
  const { user, token } = useAuth();
  const router = useRouter();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [search, setSearch] = useState('');
  const [filterTier, setFilterTier] = useState<string>('all');
  const [page, setPage] = useState(1);

  useEffect(() => {
    fetchMembers();
  }, [page, filterTier]);

  const fetchMembers = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/members?page=${page}&limit=20&tier=${filterTier}&search=${search}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.ok) {
        const data = await response.json();
        setMembers(data.data);
      } else {
        setMembers([]);
      }
    } catch (error) {
      console.error('Fetch members error:', error);
      setMembers([]);
    } finally {
      setLoading(false);
    }
  };

  const setSampleMembers = () => {
    setMembers([
      {
        id: 1, member_number: 'MEM001', full_name: 'Siti Rahayu', phone: '081234567890',
        email: 'siti@email.com', address: 'Jl. Merdeka No. 10', city: 'Jakarta',
        points: 2500, total_transactions: 45, total_spent: 15000000, tier: 'gold',
        join_date: '2023-06-15', last_transaction: '2024-01-14',
        vouchers: [
          { id: 1, code: 'VOUCHER10', name: 'Diskon 10%', discount: 10, expiry: '2024-03-01', used: false },
          { id: 2, code: 'VOUCHER5', name: 'Diskon 5%', discount: 5, expiry: '2024-02-15', used: true }
        ]
      },
      {
        id: 2, member_number: 'MEM002', full_name: 'Budi Santoso', phone: '081234567891',
        email: 'budi@email.com', address: 'Jl. Sudirman No. 25', city: 'Bandung',
        points: 5200, total_transactions: 78, total_spent: 35000000, tier: 'platinum',
        join_date: '2023-03-20', last_transaction: '2024-01-15',
        vouchers: [
          { id: 3, code: 'VOUCHER15', name: 'Diskon 15%', discount: 15, expiry: '2024-04-01', used: false }
        ]
      },
      {
        id: 3, member_number: 'MEM003', full_name: 'Dewi Lestari', phone: '081234567892',
        email: 'dewi@email.com', address: 'Jl. Gatot Subroto No. 5', city: 'Surabaya',
        points: 800, total_transactions: 12, total_spent: 3500000, tier: 'bronze',
        join_date: '2023-11-10', last_transaction: '2024-01-10',
        vouchers: []
      },
      {
        id: 4, member_number: 'MEM004', full_name: 'Ahmad Hidayat', phone: '081234567893',
        email: 'ahmad@email.com', address: 'Jl. Ahmad Yani No. 15', city: 'Semarang',
        points: 1800, total_transactions: 28, total_spent: 8500000, tier: 'silver',
        join_date: '2023-08-05', last_transaction: '2024-01-12',
        vouchers: [
          { id: 4, code: 'VOUCHER20K', name: 'Potongan 20K', discount: 20000, expiry: '2024-02-28', used: false }
        ]
      },
      {
        id: 5, member_number: 'MEM005', full_name: 'Rina Wulandari', phone: '081234567894',
        email: 'rina@email.com', address: 'Jl. Diponegoro No. 8', city: 'Yogyakarta',
        points: 3200, total_transactions: 52, total_spent: 22000000, tier: 'gold',
        join_date: '2023-05-12', last_transaction: '2024-01-13',
        vouchers: [
          { id: 5, code: 'VOUCHER10', name: 'Diskon 10%', discount: 10, expiry: '2024-03-15', used: false },
          { id: 6, code: 'VOUCHER50K', name: 'Potongan 50K', discount: 50000, expiry: '2024-03-01', used: false }
        ]
      },
    ]);
  };

  const filteredMembers = members.filter(m => {
    const matchesSearch = m.full_name.toLowerCase().includes(search.toLowerCase()) ||
      m.phone.includes(search) || m.email.toLowerCase().includes(search.toLowerCase()) ||
      m.member_number.toLowerCase().includes(search.toLowerCase());
    const matchesTier = filterTier === 'all' || m.tier === filterTier;
    return matchesSearch && matchesTier;
  });

  const stats = {
    total: members.length,
    totalPoints: members.reduce((sum, m) => sum + m.points, 0),
    gold: members.filter(m => m.tier === 'gold').length,
    platinum: members.filter(m => m.tier === 'platinum').length,
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount);
  };

  const getTierBadge = (tier: string) => {
    const styles: Record<string, string> = {
      bronze: 'bg-amber-50 text-amber-700 border-amber-200',
      silver: 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700',
      gold: 'bg-yellow-50 dark:bg-yellow-900/30 text-yellow-700 border-yellow-200',
      platinum: 'bg-purple-50 dark:bg-purple-900/30 text-purple-700 border-purple-200',
    };
    const icons: Record<string, typeof Star> = {
      bronze: Star,
      silver: Star,
      gold: Crown,
      platinum: Crown,
    };
    const Icon = icons[tier] || Star;
    return (
      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border ${styles[tier]}`}>
        <Icon className="w-3 h-3" />
        {tier.charAt(0).toUpperCase() + tier.slice(1)}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Members</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Manage loyalty members, points, and vouchers</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          Add Member
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Total Members</p>
              <p className="text-2xl font-bold mt-1">{stats.total}</p>
            </div>
            <div className="w-12 h-12 bg-blue-50 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
              <Users className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Total Points</p>
              <p className="text-2xl font-bold mt-1 text-green-600 dark:text-green-400">{stats.totalPoints.toLocaleString('id-ID')}</p>
            </div>
            <div className="w-12 h-12 bg-green-50 dark:bg-green-900/30 rounded-xl flex items-center justify-center">
              <Star className="w-6 h-6 text-green-600 dark:text-green-400" />
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Gold Members</p>
              <p className="text-2xl font-bold mt-1 text-yellow-600 dark:text-yellow-400">{stats.gold}</p>
            </div>
            <div className="w-12 h-12 bg-yellow-50 dark:bg-yellow-900/30 rounded-xl flex items-center justify-center">
              <Crown className="w-6 h-6 text-yellow-600 dark:text-yellow-400" />
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Platinum Members</p>
              <p className="text-2xl font-bold mt-1 text-purple-600 dark:text-purple-400">{stats.platinum}</p>
            </div>
            <div className="w-12 h-12 bg-purple-50 dark:bg-purple-900/30 rounded-xl flex items-center justify-center">
              <Gift className="w-6 h-6 text-purple-600 dark:text-purple-400" />
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
            <input
              type="text"
              placeholder="Search by name, phone, email, or member number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white"
            />
          </div>
          <select
            value={filterTier}
            onChange={(e) => setFilterTier(e.target.value)}
            className="px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white"
          >
            <option value="all">All Tiers</option>
            <option value="bronze">Bronze</option>
            <option value="silver">Silver</option>
            <option value="gold">Gold</option>
            <option value="platinum">Platinum</option>
          </select>
        </div>
      </div>

      {/* Members Table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-3 text-gray-500 dark:text-gray-400 text-sm">Loading members...</p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="text-left p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Member</th>
                  <th className="text-left p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Contact</th>
                  <th className="text-center p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Tier</th>
                  <th className="text-center p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Points</th>
                  <th className="text-right p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Transactions</th>
                  <th className="text-right p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Total Spent</th>
                  <th className="text-center p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Vouchers</th>
                  <th className="text-center p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {filteredMembers.map(member => (
                  <tr key={member.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 dark:bg-gray-900 transition-colors">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-100 to-blue-200 rounded-xl flex items-center justify-center">
                          <span className="text-blue-600 dark:text-blue-400 font-semibold">{member.full_name.charAt(0)}</span>
                        </div>
                        <div>
                          <p className="font-medium text-sm text-gray-900 dark:text-white">{member.full_name}</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400 font-mono">{member.member_number}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-400">
                          <Phone className="w-3.5 h-3.5 text-gray-400 dark:text-gray-500" />
                          {member.phone}
                        </div>
                        <div className="flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-400">
                          <Mail className="w-3.5 h-3.5 text-gray-400 dark:text-gray-500" />
                          {member.email}
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-center">{getTierBadge(member.tier)}</td>
                    <td className="p-4 text-center">
                      <span className="font-semibold text-sm">{member.points.toLocaleString('id-ID')}</span>
                    </td>
                    <td className="p-4 text-right text-sm">{member.total_transactions}</td>
                    <td className="p-4 text-right text-sm font-medium">{formatCurrency(member.total_spent)}</td>
                    <td className="p-4 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Ticket className="w-4 h-4 text-gray-400 dark:text-gray-500" />
                        <span className="text-sm font-medium">{member.vouchers.filter(v => !v.used).length}</span>
                      </div>
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => router.push(`/members/${member.id}`)}
                          className="p-2 text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:bg-blue-900/30 rounded-lg transition-colors"
                          title="View Details"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button className="p-2 text-gray-400 dark:text-gray-500 hover:text-red-600 dark:text-red-400 hover:bg-red-50 dark:bg-red-900/30 rounded-lg transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredMembers.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-12 text-center">
                      <div className="flex flex-col items-center">
                        <Users className="w-12 h-12 text-gray-300 mb-3" />
                        <p className="text-gray-500 dark:text-gray-400 font-medium">No members found</p>
                        <p className="text-gray-400 dark:text-gray-500 text-sm mt-1">Add a new member to get started</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Member Modal */}
      {showCreateModal && (
        <CreateMemberModal
          token={token}
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false);
            fetchMembers();
          }}
        />
      )}
    </div>
  );
}

function CreateMemberModal({ token, onClose, onSuccess }: { token: string | null; onClose: () => void; onSuccess: () => void }) {
  const [formData, setFormData] = useState({
    full_name: '',
    phone: '',
    email: '',
    address: '',
    city: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/members`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || 'Failed to create member');
      }

      onSuccess();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-700">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Add New Member</h3>
          <button onClick={onClose} className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:text-gray-400">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/30 border border-red-200 rounded-lg text-red-600 dark:text-red-400 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              {error}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Full Name</label>
            <input
              type="text"
              value={formData.full_name}
              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Phone</label>
            <input
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email</label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Address</label>
            <textarea
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white"
              rows={2}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">City</label>
            <input
              type="text"
              value={formData.city}
              onChange={(e) => setFormData({ ...formData, city: e.target.value })}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white"
            />
          </div>
          <div className="flex gap-3 pt-4">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 dark:bg-gray-900 text-sm font-medium">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium disabled:opacity-50">
              {loading ? 'Creating...' : 'Create Member'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}