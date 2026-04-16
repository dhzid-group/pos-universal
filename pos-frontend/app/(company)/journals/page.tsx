'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/src/lib/auth-context';
import { BookOpen, Plus, Eye, X, ChevronRight, Calendar, DollarSign } from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

interface JournalEntry {
  id: number;
  reference_type: string | null;
  reference_id: number | null;
  entry_date: string;
  description: string | null;
  created_at: string;
  lines: JournalLine[];
}

interface JournalLine {
  id: number;
  journal_entry_id: number;
  account_code: string;
  account_name: string;
  debit: number;
  credit: number;
}

interface ChartOfAccount {
  id: number;
  account_code: string;
  account_name: string;
  account_type: string;
  parent_account_id: number | null;
  parent_account_name: string | null;
  is_active: boolean;
  opening_balance: number;
  opening_balance_type: 'debit' | 'credit';
}

export default function JournalsPage() {
  const { token } = useAuth();
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [chartOfAccounts, setChartOfAccounts] = useState<ChartOfAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const [selectedJournal, setSelectedJournal] = useState<JournalEntry | null>(null);
  const [entryDate, setEntryDate] = useState(new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState('');
  const [lines, setLines] = useState<JournalLine[]>([
    { id: 1, journal_entry_id: 0, account_code: '', account_name: '', debit: 0, credit: 0 },
    { id: 2, journal_entry_id: 0, account_code: '', account_name: '', debit: 0, credit: 0 },
  ]);

  const fetchJournals = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/journals`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setJournals(data.data || []);
    } catch (error) {
      console.error('Error fetching journals:', error);
    } finally {
      setLoading(false);
    }
  }, [token]);

  const fetchChartOfAccounts = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/chart_of_accounts`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) {
        setChartOfAccounts(data.data);
      }
    } catch (error) {
      console.error('Error fetching chart of accounts:', error);
    }
  }, [token]);

  useEffect(() => {
    fetchJournals();
    fetchChartOfAccounts();
  }, [fetchJournals, fetchChartOfAccounts]);

  const totalDebit = lines.reduce((sum, l) => sum + (l.debit || 0), 0);
  const totalCredit = lines.reduce((sum, l) => sum + (l.credit || 0), 0);
  const isBalanced = Math.abs(totalDebit - totalCredit) < 0.01 && totalDebit > 0;

  const addLine = () => setLines([...lines, { id: Date.now(), journal_entry_id: 0, account_code: '', account_name: '', debit: 0, credit: 0 }]);
  const removeLine = (id: number) => { if (lines.length > 2) setLines(lines.filter(l => l.id !== id)); };
  const updateLine = (id: number, field: keyof JournalLine, value: any) => {
    setLines(lines.map(l => l.id === id ? { ...l, [field]: field === 'debit' || field === 'credit' ? parseFloat(value) || 0 : value } : l));
  };

  const handleAccountSelect = (lineId: number, accountId: number) => {
    const selectedAccount = chartOfAccounts.find(acc => acc.id === accountId);
    if (selectedAccount) {
      updateLine(lineId, 'account_code', selectedAccount.account_code);
      updateLine(lineId, 'account_name', selectedAccount.account_name);
    }
  };

  const handleSubmit = async () => {
    if (!token || !isBalanced || !entryDate) return;
    try {
      const res = await fetch(`${API_URL}/api/journals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ entry_date: entryDate, description, lines })
      });
      const data = await res.json();
      if (data.success) {
        setShowModal(false);
        setDescription('');
        setLines([
          { id: 1, journal_entry_id: 0, account_code: '', account_name: '', debit: 0, credit: 0 },
          { id: 2, journal_entry_id: 0, account_code: '', account_name: '', debit: 0, credit: 0 },
        ]);
        fetchJournals();
      }
    } catch (error) {
      console.error('Error saving journal:', error);
    }
  };

  const formatCurrency = (val: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(val);

  const getActiveAccounts = () => {
    return chartOfAccounts.filter(account => account.is_active);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-8 h-8 text-teal-600" />
            Jurnal Akuntansi
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Catat transaksi keuangan</p>
        </div>
        <button onClick={() => setShowModal(true)} className="flex items-center gap-2 px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-medium shadow-sm transition-colors">
          <Plus className="w-4 h-4" />
          Jurnal Baru
        </button>
      </div>

      {/* Journals List */}
      {loading ? <div className="p-8 text-center">Loading...</div> : journals.length === 0 ? <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-8 text-center text-gray-500">Belum ada jurnal</div> : (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-750 text-xs text-gray-500 dark:text-gray-400 uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Tanggal</th>
                <th className="px-4 py-3 text-left">Deskripsi</th>
                <th className="px-4 py-3 text-left">Ref</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {journals.map(j => {
                const total = j.lines?.reduce((s, l) => s + (l.debit || 0), 0) || 0;
                return (
                  <tr key={j.id} className="hover:bg-gray-50 dark:hover:bg-gray-750">
                    <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{new Date(j.entry_date).toLocaleDateString('id-ID')}</td>
                    <td className="px-4 py-3 text-sm text-gray-900 dark:text-white max-w-xs truncate">{j.description || '-'}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{j.reference_type ? `${j.reference_type} #${j.reference_id}` : '-'}</td>
                    <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900 dark:text-white">{formatCurrency(total)}</td>
                    <td className="px-4 py-3 text-center">
                      <button onClick={() => { setSelectedJournal(j); setShowDetail(true); }} className="p-1.5 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg">
                        <Eye className="w-4 h-4 text-blue-600" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-3xl w-full shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-700">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">Jurnal Baru</h2>
              <button onClick={() => setShowModal(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500">Tanggal</label>
                  <input type="date" value={entryDate} onChange={e => setEntryDate(e.target.value)} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600" />
                </div>
                <div>
                  <label className="text-xs text-gray-500">Deskripsi</label>
                  <input type="text" value={description} onChange={e => setDescription(e.target.value)} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600" placeholder="Penjelasan transaksi" />
                </div>
              </div>

              {/* Journal Lines */}
              <div className="space-y-2">
                <div className="grid grid-cols-12 gap-2 text-xs text-gray-500 font-medium px-2">
                  <div className="col-span-3">Akun</div>
                  <div className="col-span-3">Nama Akun</div>
                  <div className="col-span-2 text-right">Debit</div>
                  <div className="col-span-2 text-right">Credit</div>
                  <div className="col-span-2"></div>
                </div>
                {lines.map(line => (
                  <div key={line.id} className="grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-3">
                      <select 
                        value={line.account_code} 
                        onChange={(e) => {
                          const selectedAccount = chartOfAccounts.find(acc => acc.account_code === e.target.value);
                          if (selectedAccount) {
                            updateLine(line.id, 'account_code', selectedAccount.account_code);
                            updateLine(line.id, 'account_name', selectedAccount.account_name);
                          }
                        }}
                        className="w-full px-2 py-1.5 border rounded text-sm bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600"
                      >
                        <option value="">Pilih Akun</option>
                        {getActiveAccounts().map(account => (
                          <option key={account.id} value={account.account_code}>
                            {account.account_code} - {account.account_name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-3">
                      <input 
                        type="text" 
                        value={line.account_name} 
                        readOnly 
                        className="w-full px-2 py-1.5 border rounded text-sm bg-gray-100 dark:bg-gray-600 border-gray-300 dark:border-gray-600" 
                        placeholder="Nama akun" 
                      />
                    </div>
                    <div className="col-span-2">
                      <input 
                        type="number" 
                        value={line.debit || ''} 
                        onChange={e => { updateLine(line.id, 'debit', e.target.value); if (parseFloat(e.target.value) > 0) updateLine(line.id, 'credit', 0); }} 
                        placeholder="0" 
                        className="w-full px-2 py-1.5 border rounded text-sm text-right bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600" 
                      />
                    </div>
                    <div className="col-span-2">
                      <input 
                        type="number" 
                        value={line.credit || ''} 
                        onChange={e => { updateLine(line.id, 'credit', e.target.value); if (parseFloat(e.target.value) > 0) updateLine(line.id, 'debit', 0); }} 
                        placeholder="0" 
                        className="w-full px-2 py-1.5 border rounded text-sm text-right bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600" 
                      />
                    </div>
                    <div className="col-span-2 flex justify-end">
                      <button onClick={() => removeLine(line.id)} disabled={lines.length <= 2} className="p-1 text-red-500 disabled:opacity-30"><X className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
                <button onClick={addLine} className="text-sm text-blue-600 dark:text-blue-400 hover:underline">+ Tambah Baris</button>
              </div>

              {/* Balance Check */}
              <div className={`p-4 rounded-xl ${isBalanced ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400' : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400'}`}>
                <div className="flex justify-between text-sm">
                  <span>Total Debit: <strong>{formatCurrency(totalDebit)}</strong></span>
                  <span>Total Credit: <strong>{formatCurrency(totalCredit)}</strong></span>
                  <span>Selisih: <strong>{formatCurrency(totalDebit - totalCredit)}</strong></span>
                </div>
                <p className="text-xs mt-1">{isBalanced ? '✓ Balance' : '✗ Tidak Balance - Debit harus sama dengan Credit'}</p>
              </div>
            </div>
            <div className="flex gap-3 p-6 border-t border-gray-100 dark:border-gray-700">
              <button onClick={() => setShowModal(false)} className="flex-1 px-4 py-2.5 border rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 font-medium">Batal</button>
              <button onClick={handleSubmit} disabled={!isBalanced} className="flex-1 px-4 py-2.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg font-medium">Simpan Jurnal</button>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {showDetail && selectedJournal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-2xl w-full shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-700">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">Detail Jurnal</h2>
              <button onClick={() => setShowDetail(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><p className="text-gray-500">Tanggal</p><p className="font-medium">{new Date(selectedJournal.entry_date).toLocaleDateString('id-ID')}</p></div>
                <div><p className="text-gray-500">Ref</p><p className="font-medium">{selectedJournal.reference_type || '-'}</p></div>
              </div>
              {selectedJournal.description && <div><p className="text-gray-500 text-sm">Deskripsi</p><p className="font-medium">{selectedJournal.description}</p></div>}
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-750"><tr>
                  <th className="px-3 py-2 text-left">Akun</th>
                  <th className="px-3 py-2 text-right">Debit</th>
                  <th className="px-3 py-2 text-right">Credit</th>
                </tr></thead>
                <tbody className="divide-y">
                  {selectedJournal.lines?.map(l => (
                    <tr key={l.id}>
                      <td className="px-3 py-2">{l.account_code} - {l.account_name}</td>
                      <td className="px-3 py-2 text-right">{l.debit > 0 ? formatCurrency(l.debit) : '-'}</td>
                      <td className="px-3 py-2 text-right">{l.credit > 0 ? formatCurrency(l.credit) : '-'}</td>
                    </tr>
                  ))}
                  <tr className="font-bold bg-gray-50 dark:bg-gray-750">
                    <td className="px-3 py-2">Total</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(selectedJournal.lines?.reduce((s, l) => s + l.debit, 0) || 0)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(selectedJournal.lines?.reduce((s, l) => s + l.credit, 0) || 0)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="p-6 border-t border-gray-100 dark:border-gray-700">
              <button onClick={() => setShowDetail(false)} className="w-full px-4 py-2.5 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg font-medium text-gray-700 dark:text-gray-300">Tutup</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}