'use client';

import { useState, useEffect } from 'react';
import {
  TrendingUp, DollarSign, BarChart3, ArrowUpRight, ArrowDownRight,
  Calendar, Download, FileText, PieChart, Activity, Wallet
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, BarElement, LineElement,
  PointElement, ArcElement, Title, Tooltip, Legend, Filler,
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import { useAuth } from '@/src/lib/auth-context';
import { exportToPDF, exportToExcel } from '../../../src/lib/exportUtils';

ChartJS.register(
  CategoryScale, LinearScale, BarElement, LineElement, PointElement,
  ArcElement, Title, Tooltip, Legend, Filler
);

type ReportTab = 'income' | 'balance' | 'cashflow' | 'ratios';

export default function FinancialReportsPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<ReportTab>('income');
  const [loading, setLoading] = useState(false);
  const [dateRange, setDateRange] = useState({
    start_date: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    end_date: new Date().toISOString().split('T')[0]
  });
  const [incomeData, setIncomeData] = useState<any>(null);
  const [balanceData, setBalanceData] = useState<any>(null);
  const [cashFlowData, setCashFlowData] = useState<any>(null);
  const [ratiosData, setRatiosData] = useState<any>(null);

  const tabs = [
    { id: 'income' as ReportTab, name: 'Laba Rugi', icon: TrendingUp },
    { id: 'balance' as ReportTab, name: 'Neraca', icon: BarChart3 },
    { id: 'cashflow' as ReportTab, name: 'Arus Kas', icon: Wallet },
    { id: 'ratios' as ReportTab, name: 'Rasio Keuangan', icon: Activity },
  ];

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency', currency: 'IDR', minimumFractionDigits: 0
    }).format(amount);
  };

  const fetchIncomeStatement = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/financial-reports/income-statement?start_date=${dateRange.start_date}&end_date=${dateRange.end_date}`,
        { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
      );
      const data = await res.json();
      if (data.success) setIncomeData(data.data);
    } catch (error) {
      console.error('Failed to fetch income statement:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchBalanceSheet = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/financial-reports/balance-sheet?as_of_date=${dateRange.end_date}`,
        { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
      );
      const data = await res.json();
      if (data.success) setBalanceData(data.data);
    } catch (error) {
      console.error('Failed to fetch balance sheet:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCashFlow = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/financial-reports/cash-flow?start_date=${dateRange.start_date}&end_date=${dateRange.end_date}`,
        { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
      );
      const data = await res.json();
      if (data.success) setCashFlowData(data.data);
    } catch (error) {
      console.error('Failed to fetch cash flow:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRatios = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/financial-reports/ratios`,
        { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
      );
      const data = await res.json();
      if (data.success) setRatiosData(data.data);
    } catch (error) {
      console.error('Failed to fetch ratios:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'income') fetchIncomeStatement();
    else if (activeTab === 'balance') fetchBalanceSheet();
    else if (activeTab === 'cashflow') fetchCashFlow();
    else if (activeTab === 'ratios') fetchRatios();
  }, [activeTab, dateRange]);

  const handleExport = async (format: 'pdf' | 'excel') => {
    let title = '';
    let headers: string[] = [];
    let pdfData: any[][] = [];
    let excelData: any[] = [];
    const date = new Date().toISOString().split('T')[0];
    const filename = `${activeTab}_report_${date}`;

    if (activeTab === 'income' && incomeData) {
      title = 'Laporan Laba Rugi';
      headers = ['Keterangan', 'Nilai', 'Persentase'];
      
      // Main income statement data
      const data = [
        ['Pendapatan', formatCurrency(incomeData.income_statement?.revenue || 0), '100.0%'],
        ['HPP', formatCurrency(incomeData.income_statement?.cost_of_goods_sold || 0), `${((incomeData.income_statement?.cost_of_goods_sold || 0) / (incomeData.income_statement?.revenue || 1) * 100).toFixed(1)}%`],
        ['', '', ''],
        ['Laba Kotor', formatCurrency(incomeData.income_statement?.gross_profit || 0), `${((incomeData.income_statement?.gross_profit || 0) / (incomeData.income_statement?.revenue || 1) * 100).toFixed(1)}%`],
        ['Beban Operasional', formatCurrency(incomeData.income_statement?.operating_expenses || 0), `${((incomeData.income_statement?.operating_expenses || 0) / (incomeData.income_statement?.revenue || 1) * 100).toFixed(1)}%`],
        ['', '', ''],
        ['Laba Sebelum Pajak', formatCurrency(incomeData.income_statement?.ebit || 0), `${((incomeData.income_statement?.ebit || 0) / (incomeData.income_statement?.revenue || 1) * 100).toFixed(1)}%`],
        ['Pajak', formatCurrency(incomeData.income_statement?.tax || 0), `${((incomeData.income_statement?.tax || 0) / (incomeData.income_statement?.revenue || 1) * 100).toFixed(1)}%`],
        ['', '', ''],
        ['Laba Bersih', formatCurrency(incomeData.income_statement?.net_income || 0), `${((incomeData.income_statement?.net_income || 0) / (incomeData.income_statement?.revenue || 1) * 100).toFixed(1)}%`],
      ];
      
      // Additional revenue details
      if (incomeData.revenue_by_category && incomeData.revenue_by_category.length > 0) {
        data.push(['', '', '']);
        data.push(['Pendapatan per Kategori', '', '']);
        incomeData.revenue_by_category.forEach((cat: any) => {
          data.push([cat.category, formatCurrency(cat.total_revenue), `${((cat.total_revenue || 0) / (incomeData.income_statement?.revenue || 1) * 100).toFixed(1)}%`]);
        });
      }
      
      // Summary
      data.push(['', '', '']);
      data.push(['Ringkasan', '', '']);
      data.push(['Total Pendapatan', formatCurrency(incomeData.income_statement?.revenue || 0), '100.0%']);
      data.push(['Total Beban', formatCurrency((incomeData.income_statement?.cost_of_goods_sold || 0) + (incomeData.income_statement?.operating_expenses || 0) + (incomeData.income_statement?.tax || 0)), `${(((incomeData.income_statement?.cost_of_goods_sold || 0) + (incomeData.income_statement?.operating_expenses || 0) + (incomeData.income_statement?.tax || 0)) / (incomeData.income_statement?.revenue || 1) * 100).toFixed(1)}%`]);
      data.push(['Laba Bersih', formatCurrency(incomeData.income_statement?.net_income || 0), `${((incomeData.income_statement?.net_income || 0) / (incomeData.income_statement?.revenue || 1) * 100).toFixed(1)}%`]);
      
      pdfData = data;
      excelData = data.map(([desc, value, percentage]) => ({ 
        'Keterangan': desc, 
        'Nilai': value, 
        'Persentase': percentage 
      }));
    } else if (activeTab === 'balance' && balanceData) {
      title = 'Laporan Neraca';
      headers = ['Kategori', 'Item', 'Nilai'];
      
      const data: any[] = [];
      
      // Assets
      data.push(['Aset', '', '']);
      data.push(['Aset Lancar', '', '']);
      data.push(['Kas dan Setara Kas', formatCurrency(balanceData.balance_sheet?.assets?.cash_and_equivalents || 0), '']);
      data.push(['Piutang Usaha', formatCurrency(balanceData.balance_sheet?.assets?.accounts_receivable || 0), '']);
      data.push(['Persediaan', formatCurrency(balanceData.balance_sheet?.assets?.inventory || 0), '']);
      data.push(['Total Aset Lancar', formatCurrency(balanceData.balance_sheet?.assets?.current_assets || 0), '']);
      
      data.push(['Aset Tak Lancar', '', '']);
      data.push(['Peralatan Mesin', formatCurrency(balanceData.balance_sheet?.assets?.property_plant_equipment || 0), '']);
      data.push(['Perlengkapan Kantor', formatCurrency(balanceData.balance_sheet?.assets?.office_equipment || 0), '']);
      data.push(['Total Aset Tak Lancar', formatCurrency(balanceData.balance_sheet?.assets?.non_current_assets || 0), '']);
      data.push(['Total Aset', formatCurrency(balanceData.balance_sheet?.assets?.total_assets || 0), '']);
      
      // Liabilities
      data.push(['', '', '']);
      data.push(['Kewajiban', '', '']);
      data.push(['Kewajiban Lancar', '', '']);
      data.push(['Utang Usaha', formatCurrency(balanceData.balance_sheet?.liabilities?.accounts_payable || 0), '']);
      data.push(['Utang Gaji', formatCurrency(balanceData.balance_sheet?.liabilities?.payroll_payable || 0), '']);
      data.push(['Pajak Dibayar', formatCurrency(balanceData.balance_sheet?.liabilities?.taxes_payable || 0), '']);
      data.push(['Total Kewajiban Lancar', formatCurrency(balanceData.balance_sheet?.liabilities?.current_liabilities || 0), '']);
      
      data.push(['Kewajiban Jangka Panjang', '', '']);
      data.push(['Utang Bank', formatCurrency(balanceData.balance_sheet?.liabilities?.long_term_debt || 0), '']);
      data.push(['Total Kewajiban Jangka Panjang', formatCurrency(balanceData.balance_sheet?.liabilities?.long_term_liabilities || 0), '']);
      data.push(['Total Kewajiban', formatCurrency(balanceData.balance_sheet?.liabilities?.total_liabilities || 0), '']);
      
      // Equity
      data.push(['', '', '']);
      data.push(['Ekuitas', '', '']);
      data.push(['Modal Saham', formatCurrency(balanceData.balance_sheet?.equity?.share_capital || 0), '']);
      data.push(['Laba Ditahan', formatCurrency(balanceData.balance_sheet?.equity?.retained_earnings || 0), '']);
      data.push(['Total Ekuitas', formatCurrency(balanceData.balance_sheet?.equity?.total_equity || 0), '']);
      
      pdfData = data;
      excelData = data.map(([category, item, value]) => ({ 
        'Kategori': category, 
        'Item': item, 
        'Nilai': value 
      }));
    } else if (activeTab === 'cashflow' && cashFlowData) {
      title = 'Laporan Arus Kas';
      headers = ['Kategori', 'Item', 'Masuk', 'Keluar', 'Netto'];
      
      const data: any[] = [];
      
      // Operating Cash Flow
      data.push(['Arus Kas Operasional', '', '', '', '']);
      data.push(['', 'Kas Masuk (Penjualan)', formatCurrency(cashFlowData.cash_flow?.operating?.cash_in_from_sales || 0), '', '']);
      data.push(['', 'Kas Masuk (Lainnya)', formatCurrency(cashFlowData.cash_flow?.operating?.cash_in_others || 0), '', '']);
      data.push(['', 'Kas Keluar (Pembelian)', '', formatCurrency(cashFlowData.cash_flow?.operating?.cash_out_for_purchases || 0), '']);
      data.push(['', 'Kas Keluar (Gaji)', '', formatCurrency(cashFlowData.cash_flow?.operating?.cash_out_for_expenses || 0), '']);
      data.push(['', 'Kas Keluar (Lainnya)', '', formatCurrency(cashFlowData.cash_flow?.operating?.cash_out_others || 0), '']);
      data.push(['', 'Arus Kas Operasional Netto', formatCurrency(Math.abs(cashFlowData.cash_flow?.operating?.net_operating_cash_flow || 0)), '', formatCurrency(cashFlowData.cash_flow?.operating?.net_operating_cash_flow || 0)]);
      
      // Investing Cash Flow
      data.push(['', '', '', '', '']);
      data.push(['Arus Kas Investasi', '', '', '', '']);
      data.push(['', 'Pembelian Aset Tetap', '', formatCurrency(cashFlowData.cash_flow?.investing?.cash_out_for_ppe || 0), '']);
      data.push(['', 'Penjualan Aset Tetap', formatCurrency(cashFlowData.cash_flow?.investing?.cash_in_from_asset_sales || 0), '', '']);
      data.push(['', 'Arus Kas Investasi Netto', formatCurrency(Math.abs(cashFlowData.cash_flow?.investing?.net_investing_cash_flow || 0)), '', formatCurrency(cashFlowData.cash_flow?.investing?.net_investing_cash_flow || 0)]);
      
      // Financing Cash Flow
      data.push(['', '', '', '', '']);
      data.push(['Arus Kas Pendanaan', '', '', '', '']);
      data.push(['', 'Penerbitan Saham', formatCurrency(cashFlowData.cash_flow?.financing?.cash_in_from_equity || 0), '', '']);
      data.push(['', 'Pinjaman Bank', formatCurrency(cashFlowData.cash_flow?.financing?.cash_in_from_debt || 0), '', '']);
      data.push(['', 'Pembayaran Pinjaman', '', formatCurrency(cashFlowData.cash_flow?.financing?.cash_out_for_debt || 0), '']);
      data.push(['', 'Dividen', '', formatCurrency(cashFlowData.cash_flow?.financing?.cash_out_for_dividends || 0), '']);
      data.push(['', 'Arus Kas Pendanaan Netto', formatCurrency(Math.abs(cashFlowData.cash_flow?.financing?.net_financing_cash_flow || 0)), '', formatCurrency(cashFlowData.cash_flow?.financing?.net_financing_cash_flow || 0)]);
      
      data.push(['', '', '', '', '']);
      data.push(['Total Arus Kas', formatCurrency(Math.abs(cashFlowData.cash_flow?.net_change_in_cash || 0)), '', formatCurrency(Math.abs(cashFlowData.cash_flow?.net_change_in_cash || 0)), formatCurrency(cashFlowData.cash_flow?.net_change_in_cash || 0)]);
      
      pdfData = data;
      excelData = data.map(([category, item, inflow, outflow, net]) => ({ 
        'Kategori': category, 
        'Item': item, 
        'Masuk': inflow,
        'Keluar': outflow,
        'Netto': net
      }));
    } else if (activeTab === 'ratios' && ratiosData) {
      title = 'Rasio Keuangan';
      headers = ['Kategori', 'Rasio', 'Nilai', 'Indikator'];
      
      const data: any[] = [];
      
      // Liquidity Ratios
      data.push(['Likuiditas', '', '', '']);
      data.push(['', 'Current Ratio', (ratiosData.ratios?.current_ratio || 0).toFixed(2), ratiosData.ratios?.current_ratio >= 1.5 ? 'Baik' : 'Perhatian']);
      data.push(['', 'Quick Ratio', (ratiosData.ratios?.quick_ratio || 0).toFixed(2), ratiosData.ratios?.quick_ratio >= 1.0 ? 'Baik' : 'Perhatian']);
      data.push(['', 'Cash Ratio', (ratiosData.ratios?.cash_ratio || 0).toFixed(2), ratiosData.ratios?.cash_ratio >= 0.2 ? 'Baik' : 'Perhatian']);
      
      // Profitability Ratios
      data.push(['Profitabilitas', '', '', '']);
      data.push(['', 'Gross Margin', `${(ratiosData.ratios?.gross_margin || 0).toFixed(2)}%`, ratiosData.ratios?.gross_margin >= 40 ? 'Baik' : 'Perhatian']);
      data.push(['', 'Net Margin', `${(ratiosData.ratios?.net_margin || 0).toFixed(2)}%`, ratiosData.ratios?.net_margin >= 15 ? 'Baik' : 'Perhatian']);
      data.push(['', 'ROA', `${(ratiosData.ratios?.roa || 0).toFixed(2)}%`, ratiosData.ratios?.roa >= 5 ? 'Baik' : 'Perhatian']);
      data.push(['', 'ROE', `${(ratiosData.ratios?.roe || 0).toFixed(2)}%`, ratiosData.ratios?.roe >= 10 ? 'Baik' : 'Perhatian']);
      
      // Efficiency Ratios
      data.push(['Efisiensi', '', '', '']);
      data.push(['', 'Inventory Turnover', (ratiosData.ratios?.inventory_turnover || 0).toFixed(2) + 'x', ratiosData.ratios?.inventory_turnover >= 6 ? 'Baik' : 'Perhatian']);
      data.push(['', 'Receivables Turnover', (ratiosData.ratios?.receivables_turnover || 0).toFixed(2) + 'x', ratiosData.ratios?.receivables_turnover >= 8 ? 'Baik' : 'Perhatian']);
      data.push(['', 'Asset Turnover', (ratiosData.ratios?.asset_turnover || 0).toFixed(2) + 'x', ratiosData.ratios?.asset_turnover >= 1.5 ? 'Baik' : 'Perhatian']);
      
      // Leverage Ratios
      data.push(['Leverage', '', '', '']);
      data.push(['', 'Debt to Equity', (ratiosData.ratios?.debt_to_equity || 0).toFixed(2), ratiosData.ratios?.debt_to_equity <= 0.5 ? 'Baik' : 'Perhatian']);
      data.push(['', 'Interest Coverage', (ratiosData.ratios?.interest_coverage || 0).toFixed(2), ratiosData.ratios?.interest_coverage >= 3 ? 'Baik' : 'Perhatian']);
      
      // Activity Ratios
      data.push(['Aktivitas', '', '', '']);
      data.push(['', 'Average Transaction Value', formatCurrency(ratiosData.activity?.avg_transaction_value || 0), '']);
      data.push(['', 'Transaction Count (30 days)', ratiosData.activity?.transaction_count || 0, '']);
      
      pdfData = data;
      excelData = data.map(([category, ratio, value, indicator]) => ({ 
        'Kategori': category, 
        'Rasio': ratio, 
        'Nilai': value,
        'Indikator': indicator
      }));
    }

    if (format === 'pdf') {
      exportToPDF(title, headers, pdfData, `${filename}.pdf`);
    } else {
      exportToExcel(excelData, `${filename}.xlsx`, title);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Laporan Keuangan</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Analisis keuangan perusahaan Anda</p>
        </div>
        <button
          onClick={() => handleExport('pdf')}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 text-sm font-medium"
        >
          <Download className="w-4 h-4" />
          Export PDF
        </button>
      </div>

      {/* Date Range & Tabs */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex gap-2 overflow-x-auto pb-1 w-full sm:w-auto">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${
                  activeTab === tab.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-50 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-600'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.name}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <Calendar className="w-4 h-4 text-gray-600 dark:text-gray-400" />
            <input
              type="date"
              value={dateRange.start_date}
              onChange={(e) => setDateRange({ ...dateRange, start_date: e.target.value })}
              className="px-3 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 text-gray-600 dark:text-gray-400"
            />
            <span className="text-gray-400">-</span>
            <input
              type="date"
              value={dateRange.end_date}
              onChange={(e) => setDateRange({ ...dateRange, end_date: e.target.value })}
              className="px-3 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 text-gray-600 dark:text-gray-400"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
        </div>
      ) : (
        <>
          {/* Income Statement */}
          {activeTab === 'income' && incomeData && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-10 h-10 bg-green-50 dark:bg-green-900/30 rounded-xl flex items-center justify-center">
                      <DollarSign className="w-5 h-5 text-green-600 dark:text-green-400" />
                    </div>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Pendapatan</p>
                  <p className="text-xl font-bold mt-1">{formatCurrency(incomeData.income_statement.revenue)}</p>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-10 h-10 bg-red-50 dark:bg-red-900/30 rounded-xl flex items-center justify-center">
                      <TrendingUp className="w-5 h-5 text-red-600 dark:text-red-400" />
                    </div>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">HPP</p>
                  <p className="text-xl font-bold mt-1">{formatCurrency(incomeData.income_statement.cogs)}</p>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
                      <BarChart3 className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    </div>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Laba Kotor</p>
                  <p className="text-xl font-bold mt-1">{formatCurrency(incomeData.income_statement.gross_profit)}</p>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-10 h-10 bg-purple-50 dark:bg-purple-900/30 rounded-xl flex items-center justify-center">
                      <Activity className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                    </div>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Laba Bersih</p>
                  <p className="text-xl font-bold mt-1">{formatCurrency(incomeData.income_statement.net_profit)}</p>
                </div>
              </div>

              {/* Margin Cards */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
                  <p className="text-sm text-gray-500 dark:text-gray-400">Margin Kotor</p>
                  <p className="text-2xl font-bold mt-2">{incomeData.income_statement.gross_margin.toFixed(1)}%</p>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
                  <p className="text-sm text-gray-500 dark:text-gray-400">Margin Bersih</p>
                  <p className="text-2xl font-bold mt-2">{incomeData.income_statement.net_margin.toFixed(1)}%</p>
                </div>
              </div>

              {/* Revenue by Category Chart */}
              {incomeData.revenue_by_category.length > 0 && (
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Pendapatan per Kategori</h2>
                  <div className="h-64">
                    <Bar
                      options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }}
                      data={{
                        labels: incomeData.revenue_by_category.map((c: any) => c.category),
                        datasets: [{
                          label: 'Pendapatan',
                          data: incomeData.revenue_by_category.map((c: any) => c.total_revenue),
                          backgroundColor: 'rgba(37, 99, 235, 0.8)',
                          borderRadius: 8,
                        }]
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Daily Revenue Trend */}
              {incomeData.daily_revenue.length > 0 && (
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Tren Pendapatan Harian</h2>
                  <div className="h-64">
                    <Line
                      options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }}
                      data={{
                        labels: incomeData.daily_revenue.map((d: any) => d.date),
                        datasets: [{
                          label: 'Pendapatan',
                          data: incomeData.daily_revenue.map((d: any) => d.daily_revenue),
                          borderColor: 'rgb(37, 99, 235)',
                          backgroundColor: 'rgba(37, 99, 235, 0.1)',
                          fill: true,
                          tension: 0.4,
                        }]
                      }}
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {/* Balance Sheet */}
          {activeTab === 'balance' && balanceData && (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Assets */}
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                    <div className="w-8 h-8 bg-green-50 dark:bg-green-900/30 rounded-lg flex items-center justify-center">
                      <DollarSign className="w-4 h-4 text-green-600 dark:text-green-400" />
                    </div>
                    Aset
                  </h2>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-gray-500 dark:text-gray-400">Kas</span>
                      <span className="font-medium">{formatCurrency(balanceData.balance_sheet.assets.cash_and_equivalents)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500 dark:text-gray-400">Piutang</span>
                      <span className="font-medium">{formatCurrency(balanceData.balance_sheet.assets.accounts_receivable)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500 dark:text-gray-400">Persediaan</span>
                      <span className="font-medium">{formatCurrency(balanceData.balance_sheet.assets.inventory)}</span>
                    </div>
                    <div className="border-t border-gray-200 dark:border-gray-700 pt-3 mt-3">
                      <div className="flex justify-between font-bold">
                        <span>Total Aset</span>
                        <span>{formatCurrency(balanceData.balance_sheet.assets.total_assets)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Liabilities */}
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                    <div className="w-8 h-8 bg-red-50 dark:bg-red-900/30 rounded-lg flex items-center justify-center">
                      <TrendingUp className="w-4 h-4 text-red-600 dark:text-red-400" />
                    </div>
                    Kewajiban
                  </h2>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-gray-500 dark:text-gray-400">Utang Usaha</span>
                      <span className="font-medium">{formatCurrency(balanceData.balance_sheet.liabilities.accounts_payable)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500 dark:text-gray-400">Utang Gaji</span>
                      <span className="font-medium">{formatCurrency(balanceData.balance_sheet.liabilities.payroll_payable)}</span>
                    </div>
                    <div className="border-t border-gray-200 dark:border-gray-700 pt-3 mt-3">
                      <div className="flex justify-between font-bold">
                        <span>Total Kewajiban</span>
                        <span>{formatCurrency(balanceData.balance_sheet.liabilities.total_liabilities)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Equity */}
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                    <div className="w-8 h-8 bg-blue-50 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
                      <PieChart className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    </div>
                    Ekuitas
                  </h2>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-gray-500 dark:text-gray-400">Laba Ditahan</span>
                      <span className="font-medium">{formatCurrency(balanceData.balance_sheet.equity.retained_earnings)}</span>
                    </div>
                    <div className="border-t border-gray-200 dark:border-gray-700 pt-3 mt-3">
                      <div className="flex justify-between font-bold">
                        <span>Total Ekuitas</span>
                        <span>{formatCurrency(balanceData.balance_sheet.equity.total_equity)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Asset Breakdown */}
              {balanceData.asset_breakdown.length > 0 && (
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Nilai Aset per Kategori</h2>
                  <div className="h-64">
                    <Doughnut
                      options={{ responsive: true, maintainAspectRatio: false, cutout: '65%', plugins: { legend: { position: 'bottom' } } }}
                      data={{
                        labels: balanceData.asset_breakdown.map((a: any) => a.category),
                        datasets: [{
                          data: balanceData.asset_breakdown.map((a: any) => a.total_value),
                          backgroundColor: ['rgba(37, 99, 235, 0.8)', 'rgba(16, 185, 129, 0.8)', 'rgba(245, 158, 11, 0.8)', 'rgba(239, 68, 68, 0.8)', 'rgba(139, 92, 246, 0.8)'],
                        }]
                      }}
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {/* Cash Flow */}
          {activeTab === 'cashflow' && cashFlowData && (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
                  <p className="text-sm text-gray-500 dark:text-gray-400">Kas Masuk (Penjualan)</p>
                  <p className="text-xl font-bold mt-2 text-green-600 dark:text-green-400">{formatCurrency(cashFlowData.cash_flow.operating.cash_in_from_sales)}</p>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
                  <p className="text-sm text-gray-500 dark:text-gray-400">Kas Keluar (Gaji)</p>
                  <p className="text-xl font-bold mt-2 text-red-600 dark:text-red-400">{formatCurrency(cashFlowData.cash_flow.operating.cash_out_for_expenses)}</p>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
                  <p className="text-sm text-gray-500 dark:text-gray-400">Arus Kas Bersih</p>
                  <p className={`text-xl font-bold mt-2 ${cashFlowData.cash_flow.operating.net_operating_cash_flow >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                    {formatCurrency(cashFlowData.cash_flow.operating.net_operating_cash_flow)}
                  </p>
                </div>
              </div>

              {/* Monthly Trend */}
              {cashFlowData.monthly_trend.length > 0 && (
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Tren Arus Kas Bulanan</h2>
                  <div className="h-64">
                    <Bar
                      options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }}
                      data={{
                        labels: cashFlowData.monthly_trend.map((m: any) => m.month),
                        datasets: [{
                          label: 'Total Masuk',
                          data: cashFlowData.monthly_trend.map((m: any) => m.total_in),
                          backgroundColor: 'rgba(37, 99, 235, 0.8)',
                          borderRadius: 8,
                        }]
                      }}
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {/* Financial Ratios */}
          {activeTab === 'ratios' && ratiosData && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Profitabilitas</h2>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-500 dark:text-gray-400">Margin Kotor</span>
                    <span className="text-lg font-bold">{ratiosData.profitability.gross_margin}%</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-500 dark:text-gray-400">Margin Bersih</span>
                    <span className="text-lg font-bold">{ratiosData.profitability.net_margin}%</span>
                  </div>
                </div>
              </div>
              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Efisiensi</h2>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-500 dark:text-gray-400">Perputaran Persediaan</span>
                    <span className="text-lg font-bold">{ratiosData.efficiency.inventory_turnover.toFixed(2)}x</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-500 dark:text-gray-400">Rata-rata Transaksi</span>
                    <span className="text-lg font-bold">{formatCurrency(ratiosData.activity.avg_transaction_value)}</span>
                  </div>
                </div>
              </div>
              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Aktivitas</h2>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-500 dark:text-gray-400">Jumlah Transaksi (30 hari)</span>
                    <span className="text-lg font-bold">{ratiosData.activity.transaction_count}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}