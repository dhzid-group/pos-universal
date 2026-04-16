'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '../../../src/lib/auth-context';
import {
  Users, DollarSign, Calendar, Clock, CheckCircle, XCircle, AlertTriangle,
  Search, Filter, Download, ChevronDown, ChevronUp, BarChart3,
  ArrowRightLeft, MapPin, TrendingUp, UserCheck, UserX, FileText,
  CreditCard, Banknote, Receipt
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import { exportToPDF, exportToExcel } from '../../../src/lib/exportUtils';

ChartJS.register(
  CategoryScale, LinearScale, BarElement, LineElement, PointElement,
  ArcElement, Title, Tooltip, Legend, Filler
);

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

interface PayrollRecord {
  id: number;
  employee_id: number;
  employee_name: string;
  position: string;
  base_salary: number;
  overtime: number;
  deductions: number;
  net_salary: number;
  status: 'draft' | 'approved' | 'paid';
  payment_date?: string;
  payment_method?: string;
}

interface PayrollSummary {
  total_employees: number;
  total_net: number;
  draft_count: number;
  approved_count: number;
  paid_count: number;
}

export default function PayrollPage() {
  const { user, token } = useAuth();
  const [payroll, setPayroll] = useState<PayrollRecord[]>([]);
  const [summary, setSummary] = useState<PayrollSummary | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMonth, setFilterMonth] = useState(new Date().getMonth() + 1);
  const [filterYear, setFilterYear] = useState(new Date().getFullYear());
  const [filterStatus, setFilterStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('payroll');
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFormat, setExportFormat] = useState<'pdf' | 'excel'>('pdf');

  useEffect(() => {
    fetchPayroll();
    fetchSummary();
  }, [user, token, filterMonth, filterYear]);

  const fetchPayroll = async () => {
    if (!user) return;
    
    try {
      const response = await fetch(
        `${API_URL}/api/payroll?month=${filterMonth}&year=${filterYear}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.ok) {
        const data = await response.json();
        setPayroll(data.data || []);
      } else {
        console.warn('Payroll API returned non-OK status');
        setPayroll([]);
      }
    } catch (error) {
      console.error('Failed to fetch payroll:', error);
      setPayroll([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchSummary = async () => {
    if (!user) return;
    
    try {
      const response = await fetch(
        `${API_URL}/api/payroll/summary/overview`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.ok) {
        const data = await response.json();
        setSummary(data.data || null);
      } else {
        console.warn('Payroll summary API returned non-OK status');
        setSummary(null);
      }
    } catch (error) {
      console.error('Failed to fetch payroll summary:', error);
      setSummary(null);
    }
  };

  const filteredPayroll = payroll.filter(record => {
    const matchesSearch = record.employee_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      record.position.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' || record.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const handleExport = () => {
    const monthName = new Date(filterYear, filterMonth - 1).toLocaleDateString('id-ID', { month: 'long' });
    const title = `Payroll Report - ${monthName} ${filterYear}`;
    const headers = ['Employee ID', 'Employee Name', 'Position', 'Department', 'Base Salary', 'Overtime Pay', 'Allowances', 'Deductions', 'Tax', 'Insurance', 'Net Salary', 'Payment Date', 'Payment Method', 'Status'];
    
    // Transform data for PDF export
    const pdfData = filteredPayroll.map(record => [
      record.employee_id || 'N/A',
      record.employee_name,
      record.position,
      'Sales', // This would need to be fetched from actual data
      formatCurrency(record.base_salary),
      formatCurrency(record.overtime),
      formatCurrency(0), // Allowances placeholder
      formatCurrency(record.deductions),
      formatCurrency(0), // Tax placeholder
      formatCurrency(0), // Insurance placeholder
      formatCurrency(record.net_salary),
      record.payment_date || '--',
      record.payment_method || '--',
      getStatusText(record.status)
    ]);

    // Transform data for Excel export
    const excelData = filteredPayroll.map(record => ({
      'Employee ID': record.employee_id || 'N/A',
      'Employee Name': record.employee_name,
      'Position': record.position,
      'Department': 'Sales',
      'Base Salary': record.base_salary,
      'Overtime Pay': record.overtime,
      'Allowances': 0,
      'Deductions': record.deductions,
      'Tax': 0,
      'Insurance': 0,
      'Net Salary': record.net_salary,
      'Payment Date': record.payment_date || '--',
      'Payment Method': record.payment_method || '--',
      'Status': getStatusText(record.status)
    }));

    // Add summary data
    const summaryHeaders = ['Metric', 'Value'];
    const summaryData = [
      ['Total Employees', summary?.total_employees || 0],
      ['Total Payroll', formatCurrency(summary?.total_net || 0)],
      ['Draft Count', summary?.draft_count || 0],
      ['Approved Count', summary?.approved_count || 0],
      ['Paid Count', summary?.paid_count || 0],
      ['Average Salary', formatCurrency((summary?.total_net || 0) / (summary?.total_employees || 1))]
    ];

    // Combine regular data with summary
    const allPdfData = [...summaryData, ['', ''], ...pdfData];
    const allHeaders = [...summaryHeaders, ...headers];

    const baseFilename = `payroll_report_${filterYear}_${filterMonth.toString().padStart(2, '0')}`;

    if (exportFormat === 'pdf') {
      exportToPDF(title, allHeaders, allPdfData, `${baseFilename}.pdf`);
    } else {
      exportToExcel([...excelData], `${baseFilename}.xlsx`, title);
    }
    
    setShowExportModal(false);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const formatDate = (date: string) => {
    const d = new Date(date);
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'draft': return 'text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-900/20 border-gray-100 dark:border-gray-800';
      case 'approved': return 'text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20 border-yellow-100 dark:border-yellow-800';
      case 'paid': return 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 border-green-100 dark:border-green-800';
      default: return 'text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-900/20 border-gray-100 dark:border-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'draft': return <FileText className="w-4 h-4" />;
      case 'approved': return <CheckCircle className="w-4 h-4" />;
      case 'paid': return <Banknote className="w-4 h-4" />;
      default: return <Users className="w-4 h-4" />;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'draft': return 'Draft';
      case 'approved': return 'Approved';
      case 'paid': return 'Paid';
      default: return status;
    }
  };

  // Chart data
  const statusData = {
    labels: ['Draft', 'Approved', 'Paid'],
    datasets: [
      {
        data: [
          summary?.draft_count || 0,
          summary?.approved_count || 0,
          summary?.paid_count || 0,
        ],
        backgroundColor: [
          'rgba(156, 163, 175, 0.8)',
          'rgba(245, 158, 11, 0.8)',
          'rgba(16, 185, 129, 0.8)',
        ],
        borderWidth: 0,
      },
    ],
  };

  const trendData = {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
    datasets: [
      {
        label: 'Payroll',
        data: [85000000, 92000000, 88000000, 95000000, 102000000, 98000000],
        borderColor: 'rgb(37, 99, 235)',
        backgroundColor: 'rgba(37, 99, 235, 0.1)',
        fill: true,
        tension: 0.4,
        pointRadius: 4,
        pointHoverRadius: 6,
      },
    ],
  };

  const departmentData = {
    labels: ['Sales', 'Marketing', 'HR', 'Operations'],
    datasets: [
      {
        label: 'Payroll Amount',
        data: [25000000, 18000000, 12000000, 22000000],
        backgroundColor: 'rgba(37, 99, 235, 0.8)',
        borderRadius: 8,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      y: { 
        beginAtZero: true, 
        grid: { color: 'rgba(0,0,0,0.05)' },
        ticks: {
          callback: function(value: any) {
            return 'Rp ' + Number(value).toLocaleString('id-ID');
          }
        }
      },
      x: { grid: { display: false } },
    },
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '65%',
    plugins: {
      legend: { position: 'bottom' as const, labels: { padding: 15, usePointStyle: true, pointStyle: 'circle' } },
    },
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Payroll</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Manage employee salaries and payments</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowExportModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Total Employees</p>
                <p className="text-2xl font-bold mt-1 text-gray-900 dark:text-white">{summary.total_employees}</p>
              </div>
              <div className="w-12 h-12 bg-blue-50 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
                <Users className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Total Payroll</p>
                <p className="text-2xl font-bold mt-1 text-green-600 dark:text-green-400">{formatCurrency(summary.total_net)}</p>
              </div>
              <div className="w-12 h-12 bg-green-50 dark:bg-green-900/30 rounded-xl flex items-center justify-center">
                <DollarSign className="w-6 h-6 text-green-600 dark:text-green-400" />
              </div>
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Pending</p>
                <p className="text-2xl font-bold mt-1 text-yellow-600 dark:text-yellow-400">{summary.draft_count}</p>
              </div>
              <div className="w-12 h-12 bg-yellow-50 dark:bg-yellow-900/30 rounded-xl flex items-center justify-center">
                <FileText className="w-6 h-6 text-yellow-600 dark:text-yellow-400" />
              </div>
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Paid</p>
                <p className="text-2xl font-bold mt-1 text-green-600 dark:text-green-400">{summary.paid_count}</p>
              </div>
              <div className="w-12 h-12 bg-green-50 dark:bg-green-900/30 rounded-xl flex items-center justify-center">
                <Banknote className="w-6 h-6 text-green-600 dark:text-green-400" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Payroll Status */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Payroll Status</h2>
          <div className="h-64">
            <Doughnut options={doughnutOptions} data={statusData} />
          </div>
        </div>

        {/* Payroll Trend */}
        <div className="lg:col-span-2 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Payroll Trend</h2>
            <span className="text-sm text-gray-500 dark:text-gray-400">Last 6 months</span>
          </div>
          <div className="h-64">
            <Line options={chartOptions} data={trendData} />
          </div>
        </div>
      </div>

      {/* Department Payroll */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Department Payroll</h2>
        <div className="h-64">
          <Bar options={chartOptions} data={departmentData} />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-white dark:bg-gray-800 p-1 rounded-xl shadow-sm w-fit border border-gray-100 dark:border-gray-700">
        {[
          { id: 'payroll', label: 'Payroll', icon: Users },
          { id: 'payslips', label: 'Payslips', icon: Receipt },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
             className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
               activeTab === tab.id
                 ? 'bg-blue-600 text-white shadow-sm'
                 : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'
             }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Payroll Tab */}
      {activeTab === 'payroll' && (
        <>
          {/* Filters */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search by employee name or position..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm text-gray-900 dark:text-white"
                />
              </div>
              <div className="flex gap-2">
                <select
                  value={filterMonth}
                  onChange={(e) => setFilterMonth(parseInt(e.target.value))}
                  className="px-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white"
                >
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {new Date(0, i).toLocaleDateString('id-ID', { month: 'long' })}
                    </option>
                  ))}
                </select>
                <select
                  value={filterYear}
                  onChange={(e) => setFilterYear(parseInt(e.target.value))}
                  className="px-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white"
                >
                  {Array.from({ length: 5 }, (_, i) => {
                    const year = new Date().getFullYear() - i;
                    return (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    );
                  })}
                </select>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="px-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white"
                >
                  <option value="all">All Status</option>
                  <option value="draft">Draft</option>
                  <option value="approved">Approved</option>
                  <option value="paid">Paid</option>
                </select>
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden shadow-sm">
            {loading ? (
              <div className="flex items-center justify-center h-64">
                 <div className="text-center">
                   <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mx-auto"></div>
                   <p className="mt-3 text-gray-500 dark:text-gray-400 text-sm">Loading payroll...</p>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                 <table className="w-full">
                   <thead className="bg-gray-50 dark:bg-gray-700/50">
                     <tr>
                       <th className="text-left p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Employee</th>
                       <th className="text-left p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Position</th>
                       <th className="text-right p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Base Salary</th>
                       <th className="text-right p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Net Salary</th>
                       <th className="text-center p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                       <th className="text-center p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Actions</th>
                     </tr>
                   </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {filteredPayroll.map(record => (
                        <tr key={record.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                          <td className="p-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-700 dark:to-gray-600 rounded-lg flex items-center justify-center">
                                <span className="text-sm font-bold text-gray-500 dark:text-gray-400">{record.employee_name.charAt(0)}</span>
                              </div>
                              <div>
                                <span className="font-medium text-sm text-gray-900 dark:text-white">{record.employee_name}</span>
                                <p className="text-xs text-gray-500 dark:text-gray-400">{record.employee_id}</p>
                              </div>
                           </div>
                         </td>
                          <td className="p-4 text-sm text-gray-500 dark:text-gray-400">{record.position}</td>
                          <td className="p-4 text-sm text-right font-medium">
                            {formatCurrency(record.base_salary)}
                          </td>
                          <td className="p-4 text-sm text-right font-semibold">
                            <span className="text-green-600 dark:text-green-400">
                              {formatCurrency(record.net_salary)}
                            </span>
                          </td>
                          <td className="p-4 text-center">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${getStatusColor(record.status)}`}>
                              {getStatusIcon(record.status)}
                              {getStatusText(record.status)}
                            </span>
                          </td>
                          <td className="p-4 text-center">
                            <div className="flex items-center justify-center gap-1">
                              {record.status === 'draft' && (
                                <button className="p-2 text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors">
                                  <CheckCircle className="w-4 h-4" />
                                </button>
                              )}
                              {record.status === 'approved' && (
                                <button className="p-2 text-gray-400 dark:text-gray-500 hover:text-green-600 dark:hover:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-lg transition-colors">
                                  <Banknote className="w-4 h-4" />
                                </button>
                              )}
                              <button className="p-2 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg transition-colors">
                                <Receipt className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                       </tr>
                     ))}
                     {filteredPayroll.length === 0 && (
                        <tr>
                          <td colSpan={6} className="p-12 text-center">
                            <div className="flex flex-col items-center">
                              <Users className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-3" />
                              <p className="text-gray-500 dark:text-gray-400 font-medium">No payroll records found</p>
                              <p className="text-gray-400 dark:text-gray-500 text-sm mt-1">Try adjusting your filters</p>
                           </div>
                         </td>
                       </tr>
                     )}
                   </tbody>
                 </table>
               </div>
            )}
          </div>
        </>
      )}

      {/* Payslips Tab */}
      {activeTab === 'payslips' && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
              <Receipt className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Employee Payslips</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400">View and download payslips</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {payroll.slice(0, 6).map(record => (
              <div key={record.id} className="bg-gray-50 dark:bg-gray-700 rounded-xl p-4">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-700 dark:to-gray-600 rounded-lg flex items-center justify-center">
                    <span className="text-sm font-bold text-gray-500 dark:text-gray-400">{record.employee_name.charAt(0)}</span>
                  </div>
                  <div>
                    <h4 className="font-medium text-gray-900 dark:text-white">{record.employee_name}</h4>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{record.position}</p>
                  </div>
                </div>
                <div className="space-y-2 mb-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500 dark:text-gray-400">Base Salary</span>
                    <span className="text-gray-900 dark:text-white">{formatCurrency(record.base_salary)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500 dark:text-gray-400">Net Salary</span>
                    <span className="font-medium text-green-600 dark:text-green-400">{formatCurrency(record.net_salary)}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${getStatusColor(record.status)}`}>
                    {getStatusIcon(record.status)}
                    {getStatusText(record.status)}
                  </span>
                  <button className="text-blue-600 dark:text-blue-400 hover:text-blue-700 text-sm font-medium">
                    Download
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Export Modal */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-700">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Export Payroll</h3>
              <button onClick={() => setShowExportModal(false)} className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300">
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6">
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Export Format</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setExportFormat('pdf')}
                    className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      exportFormat === 'pdf'
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                    }`}
                  >
                    PDF
                  </button>
                  <button
                    onClick={() => setExportFormat('excel')}
                    className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      exportFormat === 'excel'
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                    }`}
                  >
                    Excel
                  </button>
                </div>
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Date Range</label>
                <div className="text-sm text-gray-500 dark:text-gray-400">
                  {new Date(filterYear, filterMonth - 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
                </div>
              </div>
            </div>
            <div className="p-6 border-t border-gray-100 dark:border-gray-700 flex gap-3">
              <button
                onClick={() => setShowExportModal(false)}
                className="flex-1 py-2.5 border border-gray-200 dark:border-gray-600 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 font-medium text-sm text-gray-700 dark:text-gray-300"
              >
                Cancel
              </button>
              <button
                onClick={handleExport}
                className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 font-medium text-sm"
              >
                Export
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}