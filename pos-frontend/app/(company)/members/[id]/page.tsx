'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '../../../../src/lib/auth-context';
import {
  ArrowLeft, Star, Gift, Ticket, Phone, Mail, MapPin, Calendar,
  ShoppingCart, Plus, X, CheckCircle, AlertCircle, Crown, Edit,
  Trash2, History, Award, TrendingUp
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
}

interface Voucher {
  id: number;
  code: string;
  name: string;
  discount: number;
  discount_type: 'percentage' | 'fixed';
  expiry: string;
  used: boolean;
  used_date: string | null;
}

interface Transaction {
  id: number;
  invoice: string;
  date: string;
  total: number;
  points_earned: number;
  items_count: number;
}

interface PointHistory {
  id: number;
  date: string;
  type: 'earned' | 'redeemed' | 'expired' | 'bonus';
  points: number;
  description: string;
  reference: string;
}

export default function MemberDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user, token } = useAuth();
  const memberId = params.id as string;
  const [activeTab, setActiveTab] = useState<'overview' | 'vouchers' | 'transactions' | 'points'>('overview');
  const [member, setMember] = useState<Member | null>(null);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [pointHistory, setPointHistory] = useState<PointHistory[]>([]);
  const [showAddVoucher, setShowAddVoucher] = useState(false);
  const [showAddPoints, setShowAddPoints] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMemberData();
  }, [memberId]);

  const fetchMemberData = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/members/${memberId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.ok) {
        const data = await response.json();
        setMember(data.data);
        setVouchers(data.data.vouchers || []);
        setTransactions(data.data.transactions || []);
        setPointHistory(data.data.point_history || []);
      } else {
        setSampleData();
      }
    } catch (error) {
      setSampleData();
    } finally {
      setLoading(false);
    }
  };

  const setSampleData = () => {
    setMember({
      id: parseInt(memberId), member_number: 'MEM001', full_name: 'Siti Rahayu', phone: '081234567890',
      email: 'siti@email.com', address: 'Jl. Merdeka No. 10', city: 'Jakarta',
      points: 2500, total_transactions: 45, total_spent: 15000000, tier: 'gold',
      join_date: '2023-06-15', last_transaction: '2024-01-14'
    });
    setVouchers([
      { id: 1, code: 'VOUCHER10', name: 'Diskon 10%', discount: 10, discount_type: 'percentage', expiry: '2024-03-01', used: false, used_date: null },
      { id: 2, code: 'VOUCHER5', name: 'Diskon 5%', discount: 5, discount_type: 'percentage', expiry: '2024-02-15', used: true, used_date: '2024-01-10' },
      { id: 3, code: 'VOUCHER50K', name: 'Potongan 50K', discount: 50000, discount_type: 'fixed', expiry: '2024-04-01', used: false, used_date: null },
    ]);
    setTransactions([
      { id: 1, invoice: 'TRX20240114001', date: '2024-01-14', total: 350000, points_earned: 350, items_count: 5 },
      { id: 2, invoice: 'TRX20240110002', date: '2024-01-10', total: 125000, points_earned: 125, items_count: 3 },
      { id: 3, invoice: 'TRX20240105003', date: '2024-01-05', total: 500000, points_earned: 500, items_count: 8 },
      { id: 4, invoice: 'TRX20231228004', date: '2023-12-28', total: 75000, points_earned: 75, items_count: 2 },
      { id: 5, invoice: 'TRX20231220005', date: '2023-12-20', total: 280000, points_earned: 280, items_count: 4 },
    ]);
    setPointHistory([
      { id: 1, date: '2024-01-14', type: 'earned', points: 350, description: 'Pembelian TRX20240114001', reference: 'TRX20240114001' },
      { id: 2, date: '2024-01-10', type: 'redeemed', points: -500, description: 'Tukar voucher VOUCHER5', reference: 'VOUCHER5' },
      { id: 3, date: '2024-01-10', type: 'earned', points: 125, description: 'Pembelian TRX20240110002', reference: 'TRX20240110002' },
      { id: 4, date: '2024-01-05', type: 'earned', points: 500, description: 'Pembelian TRX20240105003', reference: 'TRX20240105003' },
      { id: 5, date: '2024-01-01', type: 'bonus', points: 1000, description: 'Bonus Tahun Baru 2024', reference: 'BONUS2024' },
      { id: 6, date: '2023-12-28', type: 'earned', points: 75, description: 'Pembelian TRX20231228004', reference: 'TRX20231228004' },
      { id: 7, date: '2023-12-20', type: 'earned', points: 280, description: 'Pembelian TRX20231220005', reference: 'TRX20231220005' },
    ]);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount);
  };

  const getTierBadge = (tier: string) => {
    const styles: Record<string, string> = {
      bronze: 'bg-amber-50 text-amber-700 border-amber-200',
      silver: 'bg-gray-100 text-gray-700 border-gray-200',
      gold: 'bg-yellow-50 text-yellow-700 border-yellow-200',
      platinum: 'bg-purple-50 text-purple-700 border-purple-200',
    };
    const icons: Record<string, typeof Star> = {
      bronze: Star, silver: Star, gold: Crown, platinum: Crown,
    };
    const Icon = icons[tier] || Star;
    return (
      <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border ${styles[tier]}`}>
        <Icon className="w-4 h-4" />
        {tier.charAt(0).toUpperCase() + tier.slice(1)}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-3 text-gray-500 text-sm">Loading member data...</p>
        </div>
      </div>
    );
  }

  if (!member) {
    return (
      <div className="text-center py-16">
        <AlertCircle className="w-12 h-12 text-gray-300 mx-auto mb-3" />
        <p className="text-gray-500">Member not found</p>
        <button onClick={() => router.push('/members')} className="mt-4 text-blue-600 hover:text-blue-700">
          Back to Members
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => router.push('/members')}
          className="p-2 hover:bg-gray-100 rounded-xl"
        >
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">{member.full_name}</h1>
          <p className="text-gray-500 text-sm">Member #{member.member_number}</p>
        </div>
        <div className="flex gap-2">
          <button className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 text-sm font-medium">
            <Edit className="w-4 h-4" />
            Edit
          </button>
        </div>
      </div>

      {/* Member Info Card */}
      <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-2xl p-6 text-white">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center">
              <span className="text-2xl font-bold">{member.full_name.charAt(0)}</span>
            </div>
            <div>
              <h2 className="text-xl font-bold">{member.full_name}</h2>
              <div className="flex items-center gap-3 mt-1">
                {getTierBadge(member.tier)}
                <span className="text-blue-100 text-sm">{member.points.toLocaleString('id-ID')} points</span>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-6 text-center">
            <div>
              <p className="text-blue-100 text-xs">Transactions</p>
              <p className="text-xl font-bold">{member.total_transactions}</p>
            </div>
            <div>
              <p className="text-blue-100 text-xs">Total Spent</p>
              <p className="text-xl font-bold">{formatCurrency(member.total_spent)}</p>
            </div>
            <div>
              <p className="text-blue-100 text-xs">Member Since</p>
              <p className="text-xl font-bold">{new Date(member.join_date).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Contact Info */}
      <div className="bg-white rounded-xl border border-gray-100 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Contact Information</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
            <Phone className="w-5 h-5 text-blue-600" />
            <div>
              <p className="text-xs text-gray-500">Phone</p>
              <p className="text-sm font-medium">{member.phone}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
            <Mail className="w-5 h-5 text-green-600" />
            <div>
              <p className="text-xs text-gray-500">Email</p>
              <p className="text-sm font-medium">{member.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
            <MapPin className="w-5 h-5 text-purple-600" />
            <div>
              <p className="text-xs text-gray-500">Address</p>
              <p className="text-sm font-medium">{member.address}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
            <Calendar className="w-5 h-5 text-orange-600" />
            <div>
              <p className="text-xs text-gray-500">City</p>
              <p className="text-sm font-medium">{member.city}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-white p-1 rounded-xl shadow-sm w-fit border border-gray-100">
        {[
          { id: 'overview', label: 'Overview', icon: TrendingUp },
          { id: 'vouchers', label: 'Vouchers', icon: Ticket },
          { id: 'transactions', label: 'Transactions', icon: ShoppingCart },
          { id: 'points', label: 'Points History', icon: History },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === tab.id
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Points Summary */}
          <div className="bg-white rounded-xl border border-gray-100 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Star className="w-5 h-5 text-yellow-500" />
                Points Summary
              </h3>
              <button
                onClick={() => setShowAddPoints(true)}
                className="flex items-center gap-1 px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg text-sm font-medium hover:bg-blue-100"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Points
              </button>
            </div>
            <div className="text-center p-6 bg-gradient-to-br from-yellow-50 to-amber-50 rounded-xl border border-yellow-100">
              <p className="text-4xl font-bold text-yellow-600">{member.points.toLocaleString('id-ID')}</p>
              <p className="text-sm text-gray-500 mt-1">Available Points</p>
            </div>
            <div className="mt-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Points to next tier</span>
                <span className="font-medium">{member.tier === 'gold' ? '2500' : member.tier === 'silver' ? '700' : '200'} pts</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Points earned this month</span>
                <span className="font-medium text-green-600">+975</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Points redeemed this month</span>
                <span className="font-medium text-red-600">-500</span>
              </div>
            </div>
          </div>

          {/* Active Vouchers */}
          <div className="bg-white rounded-xl border border-gray-100 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Gift className="w-5 h-5 text-purple-500" />
                Active Vouchers
              </h3>
              <button
                onClick={() => setShowAddVoucher(true)}
                className="flex items-center gap-1 px-3 py-1.5 bg-purple-50 text-purple-600 rounded-lg text-sm font-medium hover:bg-purple-100"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Voucher
              </button>
            </div>
            <div className="space-y-3">
              {vouchers.filter(v => !v.used).map(voucher => (
                <div key={voucher.id} className="p-4 bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl border border-purple-100">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-gray-900">{voucher.name}</p>
                      <p className="text-xs text-gray-500 font-mono">{voucher.code}</p>
                    </div>
                    <span className="text-lg font-bold text-purple-600">
                      {voucher.discount_type === 'percentage' ? `${voucher.discount}%` : formatCurrency(voucher.discount)}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-2">Expires: {new Date(voucher.expiry).toLocaleDateString('id-ID')}</p>
                </div>
              ))}
              {vouchers.filter(v => !v.used).length === 0 && (
                <div className="text-center py-8">
                  <Ticket className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                  <p className="text-gray-500 text-sm">No active vouchers</p>
                </div>
              )}
            </div>
          </div>

          {/* Recent Transactions */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-100 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Recent Transactions</h3>
              <button
                onClick={() => setActiveTab('transactions')}
                className="text-sm text-blue-600 hover:text-blue-700 font-medium"
              >
                View All
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left p-3 text-xs font-medium text-gray-500 uppercase">Invoice</th>
                    <th className="text-left p-3 text-xs font-medium text-gray-500 uppercase">Date</th>
                    <th className="text-right p-3 text-xs font-medium text-gray-500 uppercase">Total</th>
                    <th className="text-center p-3 text-xs font-medium text-gray-500 uppercase">Items</th>
                    <th className="text-center p-3 text-xs font-medium text-gray-500 uppercase">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {transactions.slice(0, 3).map(tx => (
                    <tr key={tx.id} className="hover:bg-gray-50">
                      <td className="p-3 text-sm font-mono font-medium">{tx.invoice}</td>
                      <td className="p-3 text-sm text-gray-500">{tx.date}</td>
                      <td className="p-3 text-sm text-right font-semibold">{formatCurrency(tx.total)}</td>
                      <td className="p-3 text-center text-sm">{tx.items_count}</td>
                      <td className="p-3 text-center">
                        <span className="text-sm font-medium text-green-600">+{tx.points_earned}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Vouchers Tab */}
      {activeTab === 'vouchers' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => setShowAddVoucher(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-purple-600 text-white rounded-xl hover:bg-purple-700 text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              Issue Voucher
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {vouchers.map(voucher => (
              <div key={voucher.id} className={`bg-white rounded-xl border p-5 ${voucher.used ? 'border-gray-100 opacity-60' : 'border-purple-100'}`}>
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="font-semibold text-gray-900">{voucher.name}</p>
                    <p className="text-xs text-gray-500 font-mono">{voucher.code}</p>
                  </div>
                  {voucher.used ? (
                    <span className="px-2 py-1 bg-gray-100 text-gray-500 rounded-full text-xs font-medium">Used</span>
                  ) : (
                    <span className="px-2 py-1 bg-green-50 text-green-700 rounded-full text-xs font-medium">Active</span>
                  )}
                </div>
                <p className="text-2xl font-bold text-purple-600 mb-2">
                  {voucher.discount_type === 'percentage' ? `${voucher.discount}%` : formatCurrency(voucher.discount)}
                </p>
                <div className="space-y-1 text-xs text-gray-500">
                  <p>Expires: {new Date(voucher.expiry).toLocaleDateString('id-ID')}</p>
                  {voucher.used && voucher.used_date && <p>Used: {voucher.used_date}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Transactions Tab */}
      {activeTab === 'transactions' && (
        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left p-4 text-xs font-medium text-gray-500 uppercase">Invoice</th>
                  <th className="text-left p-4 text-xs font-medium text-gray-500 uppercase">Date</th>
                  <th className="text-right p-4 text-xs font-medium text-gray-500 uppercase">Total</th>
                  <th className="text-center p-4 text-xs font-medium text-gray-500 uppercase">Items</th>
                  <th className="text-center p-4 text-xs font-medium text-gray-500 uppercase">Points Earned</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {transactions.map(tx => (
                  <tr key={tx.id} className="hover:bg-gray-50">
                    <td className="p-4 text-sm font-mono font-medium">{tx.invoice}</td>
                    <td className="p-4 text-sm text-gray-500">{tx.date}</td>
                    <td className="p-4 text-sm text-right font-semibold">{formatCurrency(tx.total)}</td>
                    <td className="p-4 text-center text-sm">{tx.items_count}</td>
                    <td className="p-4 text-center">
                      <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-50 text-green-700 rounded-full text-xs font-medium">
                        <Award className="w-3 h-3" />
                        +{tx.points_earned}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Points History Tab */}
      {activeTab === 'points' && (
        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left p-4 text-xs font-medium text-gray-500 uppercase">Date</th>
                  <th className="text-left p-4 text-xs font-medium text-gray-500 uppercase">Description</th>
                  <th className="text-center p-4 text-xs font-medium text-gray-500 uppercase">Type</th>
                  <th className="text-right p-4 text-xs font-medium text-gray-500 uppercase">Points</th>
                  <th className="text-left p-4 text-xs font-medium text-gray-500 uppercase">Reference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {pointHistory.map(ph => (
                  <tr key={ph.id} className="hover:bg-gray-50">
                    <td className="p-4 text-sm text-gray-500">{ph.date}</td>
                    <td className="p-4 text-sm font-medium">{ph.description}</td>
                    <td className="p-4 text-center">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${
                        ph.type === 'earned' ? 'bg-green-50 text-green-700' :
                        ph.type === 'redeemed' ? 'bg-red-50 text-red-700' :
                        ph.type === 'bonus' ? 'bg-purple-50 text-purple-700' :
                        'bg-gray-100 text-gray-600'
                      }`}>
                        {ph.type === 'earned' ? <TrendingUp className="w-3 h-3" /> :
                         ph.type === 'bonus' ? <Gift className="w-3 h-3" /> :
                         <ArrowLeft className="w-3 h-3" />}
                        {ph.type.charAt(0).toUpperCase() + ph.type.slice(1)}
                      </span>
                    </td>
                    <td className={`p-4 text-right text-sm font-bold ${ph.points > 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {ph.points > 0 ? '+' : ''}{ph.points.toLocaleString('id-ID')}
                    </td>
                    <td className="p-4 text-sm font-mono text-gray-500">{ph.reference}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Voucher Modal */}
      {showAddVoucher && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h3 className="text-lg font-semibold text-gray-900">Issue New Voucher</h3>
              <button onClick={() => setShowAddVoucher(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Voucher Name</label>
                <input type="text" className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm" placeholder="e.g., Diskon 15%" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Discount Type</label>
                  <select className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm">
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Discount Value</label>
                  <input type="number" className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm" placeholder="10" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Expiry Date</label>
                <input type="date" className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm" />
              </div>
            </div>
            <div className="p-6 border-t border-gray-100 flex gap-3">
              <button onClick={() => setShowAddVoucher(false)} className="flex-1 py-2.5 border border-gray-200 rounded-lg hover:bg-gray-50 text-sm font-medium">
                Cancel
              </button>
              <button className="flex-1 py-2.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm font-medium">
                Issue Voucher
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Points Modal */}
      {showAddPoints && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h3 className="text-lg font-semibold text-gray-900">Add Points</h3>
              <button onClick={() => setShowAddPoints(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Points</label>
                <input type="number" className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm" placeholder="Enter points..." />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                <select className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm">
                  <option value="bonus">Bonus Points</option>
                  <option value="manual">Manual Adjustment</option>
                  <option value="compensation">Compensation</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <textarea className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm" rows={3} placeholder="Reason for adding points..."></textarea>
              </div>
            </div>
            <div className="p-6 border-t border-gray-100 flex gap-3">
              <button onClick={() => setShowAddPoints(false)} className="flex-1 py-2.5 border border-gray-200 rounded-lg hover:bg-gray-50 text-sm font-medium">
                Cancel
              </button>
              <button className="flex-1 py-2.5 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 text-sm font-medium">
                Add Points
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}