'use client';

import { useState, useEffect } from 'react';
import { Receipt, Save, Plus, Trash2, Calculator, Info, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/src/lib/auth-context';
import Link from 'next/link';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export default function TaxSettingsPage() {
  const { token } = useAuth();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [taxSettings, setTaxSettings] = useState({
    tax_rate: 11,
    is_tax_inclusive: false,
    tax_number: '',
    tax_address: ''
  });
  const [taxCalculations, setTaxCalculations] = useState<any[]>([]);

  const fetchTaxSettings = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/tax/settings`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setTaxSettings({
          tax_rate: data.data.tax_rate || 11,
          is_tax_inclusive: data.data.is_tax_inclusive || false,
          tax_number: data.data.tax_number || '',
          tax_address: data.data.tax_address || ''
        });
      }
    } catch (error) {
      console.error('Fetch tax settings error:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchTaxSummary = async () => {
    try {
      const res = await fetch(`${API_URL}/api/tax/summary`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) setTaxCalculations(data.data);
    } catch (error) {
      console.error('Fetch tax summary error:', error);
    }
  };

  useEffect(() => {
    fetchTaxSettings();
    fetchTaxSummary();
  }, [token]);

  const handleSave = async () => {
    try {
      setSaving(true);
      const res = await fetch(`${API_URL}/api/tax/settings`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(taxSettings)
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: 'Tax settings saved successfully' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to save tax settings' });
    } finally {
      setSaving(false);
    }
  };

  const calculateTax = () => {
    const amount = 1000000;
    const rate = taxSettings.tax_rate / 100;
    let taxAmount, baseAmount;
    
    if (taxSettings.is_tax_inclusive) {
      baseAmount = amount;
      taxAmount = amount - (amount / (1 + rate));
    } else {
      baseAmount = amount;
      taxAmount = amount * rate;
    }

    return {
      baseAmount,
      taxAmount,
      total: taxSettings.is_tax_inclusive ? baseAmount : baseAmount + taxAmount
    };
  };

  const calc = calculateTax();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link 
            href="/(company)/settings"
            className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Settings
          </Link>
          <div className="h-6 w-px bg-gray-200 dark:bg-gray-700 hidden sm:block" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Pengaturan Pajak</h1>
            <p className="text-gray-500 dark:text-gray-400 mt-1">Konfigurasi pajak untuk perusahaan Anda</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/(company)/settings"
            className="px-4 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 text-sm font-medium transition-colors"
          >
            Lihat di Settings
          </Link>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 text-sm font-medium disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>
      </div>

      {message && (
        <div className={`p-4 rounded-xl ${message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-red-50 text-red-700 border border-red-100'}`}>
          {message.text}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
        </div>
      ) : (
        <>
          {/* Tax Settings */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <Receipt className="w-5 h-5 text-blue-600" />
              Konfigurasi Pajak
            </h2>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Tarif Pajak (%)</label>
                  <input
                    type="number"
                    value={taxSettings.tax_rate}
                    onChange={(e) => setTaxSettings({ ...taxSettings, tax_rate: parseFloat(e.target.value) })}
                    className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">NPWP / Tax Number</label>
                  <input
                    type="text"
                    value={taxSettings.tax_number}
                    onChange={(e) => setTaxSettings({ ...taxSettings, tax_number: e.target.value })}
                    className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl"
                    placeholder="00.000.000.0-000.000"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium mb-2">Alamat Terdaftar</label>
                  <textarea
                    value={taxSettings.tax_address}
                    onChange={(e) => setTaxSettings({ ...taxSettings, tax_address: e.target.value })}
                    className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl"
                    rows={2}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={taxSettings.is_tax_inclusive}
                      onChange={(e) => setTaxSettings({ ...taxSettings, is_tax_inclusive: e.target.checked })}
                      className="w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">Harga Sudah Termasuk Pajak</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">Jika dicentang, harga produk sudah termasuk pajak</p>
                    </div>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Tax Calculator Preview */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <Calculator className="w-5 h-5 text-green-600" />
              Kalkulator Pajak (Preview)
            </h2>
            <div className="bg-gray-50 dark:bg-gray-700 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <Info className="w-4 h-4 text-blue-600" />
                <span className="text-sm text-gray-600 dark:text-gray-400">Contoh perhitungan untuk Rp 1.000.000</span>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">Harga Dasar</span>
                  <span className="font-medium">Rp {calc.baseAmount.toLocaleString('id-ID')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">PPN ({taxSettings.tax_rate}%)</span>
                  <span className="font-medium text-red-600">Rp {Math.round(calc.taxAmount).toLocaleString('id-ID')}</span>
                </div>
                <div className="border-t border-gray-200 dark:border-gray-600 pt-2 mt-2">
                  <div className="flex justify-between font-bold">
                    <span>Total</span>
                    <span>Rp {Math.round(calc.total).toLocaleString('id-ID')}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Tax Summary from Transactions */}
          {taxCalculations.length > 0 && (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
              <div className="p-6 border-b border-gray-100 dark:border-gray-700">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Ringkasan Pajak dari Transaksi</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Total pajak yang dikumpulkan bulan ini</p>
              </div>
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-900">
                  <tr>
                    <th className="text-left p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Bulan</th>
                    <th className="text-right p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Total Transaksi</th>
                    <th className="text-right p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Total Pajak</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {taxCalculations.map((item, i) => (
                    <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                      <td className="p-4 text-sm">{item.month}</td>
                      <td className="p-4 text-sm text-right">Rp {item.total_sales?.toLocaleString('id-ID')}</td>
                      <td className="p-4 text-sm text-right font-medium text-red-600">Rp {item.total_tax?.toLocaleString('id-ID')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}