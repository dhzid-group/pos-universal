'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/src/lib/auth-context';
import {
  TrendingUp, TrendingDown, Minus, Package, AlertTriangle, CheckCircle,
  BarChart3, Activity, Target, ChevronUp, ChevronDown
} from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export default function PredictiveAnalyticsPage() {
  const { token } = useAuth();
  const [loading, setLoading] = useState(true);
  const [overviewData, setOverviewData] = useState<any>(null);
  const [stockRecommendations, setStockRecommendations] = useState<any>(null);
  const [abcAnalysis, setAbcAnalysis] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'stock' | 'abc'>('overview');

  useEffect(() => {
    if (token) {
      fetchData();
    }
  }, [token]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [overviewRes, stockRes, abcRes] = await Promise.all([
        fetch(`${API_URL}/api/predictive-analytics/overview`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_URL}/api/predictive-analytics/stock-recommendations`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_URL}/api/predictive-analytics/abc-analysis`, { headers: { Authorization: `Bearer ${token}` } })
      ]);

      if (overviewRes.ok) {
        const data = await overviewRes.json();
        setOverviewData(data.data);
      }
      if (stockRes.ok) {
        const data = await stockRes.json();
        setStockRecommendations(data.data);
      }
      if (abcRes.ok) {
        const data = await abcRes.json();
        setAbcAnalysis(data.data);
      }
    } catch (error) {
      console.error('Error fetching predictive analytics:', error);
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

  const getTrendIcon = (direction: string) => {
    if (direction === 'upward') return <TrendingUp className="w-6 h-6 text-green-500" />;
    if (direction === 'downward') return <TrendingDown className="w-6 h-6 text-red-500" />;
    return <Minus className="w-6 h-6 text-yellow-500" />;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Analisis Prediktif</h1>
          <p className="text-gray-500 dark:text-gray-400">Prediksi penjualan & rekomendasi stok menggunakan rumus matematika</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex space-x-4 border-b border-gray-200 dark:border-gray-700">
        {[
          { key: 'overview', label: 'Overview', icon: BarChart3 },
          { key: 'stock', label: 'Rekomendasi Stok', icon: Package },
          { key: 'abc', label: 'ABC Analysis', icon: Target }
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={`flex items-center gap-2 px-4 py-3 border-b-2 transition-colors ${
              activeTab === tab.key
                ? 'border-blue-600 text-blue-600 font-medium'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <tab.icon className="w-5 h-5" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && overviewData && (
        <div className="space-y-6">
          {/* Trend Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400">Sales Trend</h3>
                {getTrendIcon(overviewData.trend.direction)}
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-2xl font-bold capitalize ${
                  overviewData.trend.direction === 'upward' ? 'text-green-600' : 
                  overviewData.trend.direction === 'downward' ? 'text-red-600' : 'text-yellow-600'
                }`}>
                  {overviewData.trend.direction === 'upward' ? 'Naik' : 
                   overviewData.trend.direction === 'downward' ? 'Turun' : 'Stabil'}
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-1"> Kekuatan: {overviewData.trend.strength}</p>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
              <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">Rata-rata Harian (SMA 7)</h3>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{formatCurrency(overviewData.moving_averages.sma_7)}</p>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
              <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">Prediksi 30 Hari</h3>
              <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">{formatCurrency(overviewData.predictions.next_month)}</p>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
              <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">Data Points</h3>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{overviewData.summary.data_points}</p>
            </div>
          </div>

          {/* 7 Days Forecast */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Prediksi 7 Hari Kedepan</h3>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-sm text-gray-500 dark:text-gray-400">
                    <th className="pb-3">Hari ke-</th>
                    <th className="pb-3">Prediksi Pendapatan</th>
                    <th className="pb-3">Status</th>
                  </tr>
                </thead>
                <tbody className="text-sm">
                  {overviewData.predictions.next_7_days.map((day: any, index: number) => (
                    <tr key={index} className="border-t border-gray-100 dark:border-gray-700">
                      <td className="py-3 text-gray-900 dark:text-white">Hari +{day.days_ahead}</td>
                      <td className="py-3 font-medium text-gray-900 dark:text-white">
                        {formatCurrency(Math.max(0, day.predicted_revenue))}
                      </td>
                      <td className="py-3">
                        {day.predicted_revenue > 0 ? (
                          <span className="text-green-600">Diprediksi</span>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Moving Averages Comparison */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Perbandingan Moving Average</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'SMA 7', value: overviewData.moving_averages.sma_7 },
                { label: 'SMA 30', value: overviewData.moving_averages.sma_30 },
                { label: 'WMA 7', value: overviewData.moving_averages.wma_7 },
                { label: 'EMA 7', value: overviewData.moving_averages.ema_7 }
              ].map((item, i) => (
                <div key={i} className="text-center p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                  <p className="text-xs text-gray-500 dark:text-gray-400">{item.label}</p>
                  <p className="text-lg font-bold text-gray-900 dark:text-white mt-1">{formatCurrency(item.value)}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Stock Recommendations Tab */}
      {activeTab === 'stock' && stockRecommendations && (
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-red-50 dark:bg-red-900/20 rounded-xl p-6 border border-red-200 dark:border-red-800">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-8 h-8 text-red-600" />
                <div>
                  <p className="text-sm text-red-600 dark:text-red-400">Perlu Restock</p>
                  <p className="text-2xl font-bold text-red-700 dark:text-red-300">{stockRecommendations.urgent_count}</p>
                </div>
              </div>
            </div>
            <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded-xl p-6 border border-yellow-200 dark:border-yellow-800">
              <div className="flex items-center gap-3">
                <Activity className="w-8 h-8 text-yellow-600" />
                <div>
                  <p className="text-sm text-yellow-600 dark:text-yellow-400">Perlu Reorder</p>
                  <p className="text-2xl font-bold text-yellow-700 dark:text-yellow-300">{stockRecommendations.reorder_count}</p>
                </div>
              </div>
            </div>
            <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-6 border border-green-200 dark:border-green-800">
              <div className="flex items-center gap-3">
                <CheckCircle className="w-8 h-8 text-green-600" />
                <div>
                  <p className="text-sm text-green-600 dark:text-green-400">Stok Aman</p>
                  <p className="text-2xl font-bold text-green-700 dark:text-green-300">
                    {stockRecommendations.total_products - stockRecommendations.urgent_count - stockRecommendations.reorder_count}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Recommendations Table */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-700/50">
                  <tr>
                    <th className="text-left p-4 text-gray-500 dark:text-gray-400">Produk</th>
                    <th className="text-left p-4 text-gray-500 dark:text-gray-400">Stok</th>
                    <th className="text-left p-4 text-gray-500 dark:text-gray-400">Min</th>
                    <th className="text-left p-4 text-gray-500 dark:text-gray-400">Pakai/Hari</th>
                    <th className="text-left p-4 text-gray-500 dark:text-gray-400">EOQ</th>
                    <th className="text-left p-4 text-gray-500 dark:text-gray-400">Status</th>
                    <th className="text-left p-4 text-gray-500 dark:text-gray-400">Rekomendasi Order</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {stockRecommendations.recommendations.slice(0, 50).map((item: any, index: number) => (
                    <tr key={index} className={`${
                      item.should_restock ? 'bg-red-50 dark:bg-red-900/10' : 
                      item.should_reorder ? 'bg-yellow-50 dark:bg-yellow-900/10' : ''
                    }`}>
                      <td className="p-4">
                        <p className="font-medium text-gray-900 dark:text-white">{item.name}</p>
                        <p className="text-xs text-gray-500">{item.sku}</p>
                      </td>
                      <td className="p-4 text-gray-900 dark:text-white font-medium">{item.current_stock}</td>
                      <td className="p-4 text-gray-500 dark:text-gray-400">{item.min_stock}</td>
                      <td className="p-4 text-gray-900 dark:text-white">{item.daily_usage}</td>
                      <td className="p-4 text-gray-900 dark:text-white">{item.eoq}</td>
                      <td className="p-4">
                        {item.should_restock && (
                          <span className="px-2 py-1 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 rounded-full text-xs">
                            Restock
                          </span>
                        )}
                        {item.should_reorder && !item.should_restock && (
                          <span className="px-2 py-1 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300 rounded-full text-xs">
                            Reorder
                          </span>
                        )}
                        {!item.should_reorder && !item.should_restock && (
                          <span className="px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded-full text-xs">
                            Aman
                          </span>
                        )}
                      </td>
                      <td className="p-4 font-medium text-gray-900 dark:text-white">
                        {item.recommended_order > 0 ? item.recommended_order : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ABC Analysis Tab */}
      {activeTab === 'abc' && abcAnalysis && (
        <div className="space-y-6">
          {/* Category Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-6 border border-green-200 dark:border-green-800">
              <h4 className="text-sm font-medium text-green-600 dark:text-green-400">Kategori A (Top 80%)</h4>
              <p className="text-3xl font-bold text-green-700 dark:text-green-300">{abcAnalysis.summary.category_a.count}</p>
              <p className="text-xs text-green-500">Produk</p>
            </div>
            <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded-xl p-6 border border-yellow-200 dark:border-yellow-800">
              <h4 className="text-sm font-medium text-yellow-600 dark:text-yellow-400">Kategori B (Next 15%)</h4>
              <p className="text-3xl font-bold text-yellow-700 dark:text-yellow-300">{abcAnalysis.summary.category_b.count}</p>
              <p className="text-xs text-yellow-500">Produk</p>
            </div>
            <div className="bg-gray-50 dark:bg-gray-700/50 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
              <h4 className="text-sm font-medium text-gray-600 dark:text-gray-400">Kategori C (Bottom 5%)</h4>
              <p className="text-3xl font-bold text-gray-700 dark:text-gray-300">{abcAnalysis.summary.category_c.count}</p>
              <p className="text-xs text-gray-500">Produk</p>
            </div>
          </div>

          {/* Products Table */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-700/50">
                  <tr>
                    <th className="text-left p-4 text-gray-500 dark:text-gray-400">#</th>
                    <th className="text-left p-4 text-gray-500 dark:text-gray-400">Produk</th>
                    <th className="text-right p-4 text-gray-500 dark:text-gray-400">Revenue</th>
                    <th className="text-right p-4 text-gray-500 dark:text-gray-400">% Revenue</th>
                    <th className="text-right p-4 text-gray-500 dark:text-gray-400">Kumulatif %</th>
                    <th className="text-center p-4 text-gray-500 dark:text-gray-400">Kategori</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {abcAnalysis.products.slice(0, 100).map((item: any, index: number) => (
                    <tr key={index}>
                      <td className="p-4 text-gray-500">{index + 1}</td>
                      <td className="p-4">
                        <p className="font-medium text-gray-900 dark:text-white">{item.name}</p>
                        <p className="text-xs text-gray-500">{item.sku}</p>
                      </td>
                      <td className="p-4 text-right text-gray-900 dark:text-white">{formatCurrency(item.total_revenue)}</td>
                      <td className="p-4 text-right text-gray-900 dark:text-white">{item.revenue_percentage}%</td>
                      <td className="p-4 text-right text-gray-900 dark:text-white">{item.cumulative_percentage}%</td>
                      <td className="p-4 text-center">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                          item.category === 'A' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' :
                          item.category === 'B' ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300' :
                          'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
                        }`}>
                          {item.category}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}