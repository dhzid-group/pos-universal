'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '../../../src/lib/auth-context';
import {
  FileText, Download, TrendingUp, DollarSign, ShoppingCart, Package,
  Users, BarChart3, Calendar, ChevronDown, Filter, ArrowUpRight, ArrowDownRight,
  Clock, CheckCircle, Banknote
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

type ReportType = 'sales' | 'inventory' | 'profit' | 'attendance' | 'payroll';
type DateFilterType = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

interface ReportData {
  total_sales: number;
  total_transactions: number;
  avg_transaction: number;
  profit_margin: number;
  sales_trend: { date: string; daily_revenue: number }[];
  category_sales: { label: string; value: number }[];
  payment_methods: { label: string; value: number }[];
  transactions: { date: string; invoice: string; amount: number; payment: string; status: string }[];
}

interface AttendanceSummary {
  present_count: number;
  absent_count: number;
  late_count: number;
  leave_count: number;
  sick_count: number;
  total_employees: number;
}

interface PayrollSummary {
  total_net: number;
  total_gross: number;
  total_base_salary: number;
  total_allowances: number;
  total_deductions: number;
  total_overtime: number;
  total_bonus: number;
  draft_count: number;
  approved_count: number;
  paid_count: number;
  total_payroll: number;
  total_employees?: number;
}

// Helper to get current month and year
const getCurrentMonthYear = () => {
  const now = new Date();
  return {
    month: now.getMonth() + 1, // JavaScript months are 0-indexed
    year: now.getFullYear()
  };
};

export default function ReportsPage() {
  const { token } = useAuth();
  const currentMonthYear = getCurrentMonthYear();
  const [reportType, setReportType] = useState<ReportType>('sales');
  const [dateFilterType, setDateFilterType] = useState<DateFilterType>('monthly');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [filterMonth, setFilterMonth] = useState(currentMonthYear.month);
  const [filterYear, setFilterYear] = useState(currentMonthYear.year);
  const [exportFormat, setExportFormat] = useState<'pdf' | 'excel'>('pdf');
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [attendanceSummary, setAttendanceSummary] = useState<AttendanceSummary | null>(null);
  const [payrollSummary, setPayrollSummary] = useState<PayrollSummary | null>(null);

  const reportTypes = [
    { id: 'sales' as ReportType, name: 'Sales', icon: TrendingUp, color: 'bg-blue-50 dark:bg-blue-900/300' },
    { id: 'profit' as ReportType, name: 'Profit & Loss', icon: DollarSign, color: 'bg-green-50 dark:bg-green-900/300' },
    { id: 'inventory' as ReportType, name: 'Inventory', icon: Package, color: 'bg-purple-50 dark:bg-purple-900/300' },
    { id: 'attendance' as ReportType, name: 'Attendance', icon: Users, color: 'bg-orange-50 dark:bg-orange-900/300' },
    { id: 'payroll' as ReportType, name: 'Payroll', icon: FileText, color: 'bg-pink-50 dark:bg-pink-900/300' },
  ];

  const getDateRangeForFilter = (filterType: DateFilterType, customStart?: string, customEnd?: string) => {
    const now = new Date();
    
    if (filterType === 'custom') {
      return {
        start: customStart || '',
        end: customEnd || ''
      };
    }
    
    let startDate: Date;
    let endDate: Date = new Date(now);
    
    switch (filterType) {
      case 'daily':
        startDate = new Date(now);
        startDate.setHours(0, 0, 0, 0);
        endDate.setHours(23, 59, 59, 999);
        break;
      case 'weekly':
        startDate = new Date(now);
        startDate.setDate(now.getDate() - now.getDay());
        startDate.setHours(0, 0, 0, 0);
        endDate.setHours(23, 59, 59, 999);
        break;
      case 'monthly':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        endDate.setHours(23, 59, 59, 999);
        break;
      case 'yearly':
        startDate = new Date(now.getFullYear(), 0, 1);
        endDate = new Date(now.getFullYear(), 11, 31);
        endDate.setHours(23, 59, 59, 999);
        break;
      default:
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        endDate = new Date(now);
    }
    
    return {
      start: startDate.toISOString().split('T')[0],
      end: endDate.toISOString().split('T')[0]
    };
  };

  const handleDateFilterChange = (filterType: DateFilterType) => {
    setDateFilterType(filterType);
    const dateRange = getDateRangeForFilter(filterType);
    setDateRange(dateRange);
  };

  useEffect(() => {
    fetchReportData();
  }, [reportType, dateFilterType, dateRange]);

  const fetchReportData = async () => {
    setLoading(true);
    try {
      const { start: startDate, end: endDate } = getDateRangeForFilter(dateFilterType, dateRange.start, dateRange.end);
      
      if (reportType === 'sales') {
        // Fetch income statement for revenue data
        const [incomeRes, transactionsRes] = await Promise.all([
          fetch(`${API_URL}/api/financial-reports/income-statement?start_date=${startDate}&end_date=${endDate}`, {
            headers: { Authorization: `Bearer ${token}` }
          }),
          fetch(`${API_URL}/api/transactions?start_date=${startDate}&end_date=${endDate}`, {
            headers: { Authorization: `Bearer ${token}` }
          })
        ]);

        if (incomeRes.ok) {
          const incomeData = await incomeRes.json();
          const income = incomeData.data || {};
          
          // Fetch category data from dashboard stats
          const dashRes = await fetch(`${API_URL}/api/dashboard/stats`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          let topProducts: any[] = [];
          if (dashRes.ok) {
            const dashData = await dashRes.json();
            topProducts = dashData.data?.top_products || [];
          }

          const categoryMap: Record<string, number> = {};
          topProducts.forEach((p: any) => {
            const name = p.name ? p.name.split(' ').slice(0, 2).join(' ') : 'Unknown';
            categoryMap[name] = (categoryMap[name] || 0) + (p.revenue || 0);
          });

          setReportData({
            total_sales: income.income_statement?.revenue || 0,
            total_transactions: income.transaction_count || 0,
            avg_transaction: income.income_statement?.revenue && income.transaction_count 
              ? (income.income_statement.revenue / income.transaction_count) : 0,
            profit_margin: income.income_statement?.gross_profit 
              ? ((income.income_statement.gross_profit / (income.income_statement?.revenue || 1)) * 100) : 0,
            sales_trend: income.daily_revenue || [],
            category_sales: Object.entries(categoryMap).map(([label, value]) => ({ label, value: value as number })),
            payment_methods: [],
            transactions: transactionsRes.ok ? (await transactionsRes.json()).data?.slice(0, 10) || [] : []
          });
        } else {
          setReportData({
            total_sales: 0, total_transactions: 0, avg_transaction: 0, profit_margin: 0,
            sales_trend: [], category_sales: [], payment_methods: [], transactions: []
          });
        }
      } else if (reportType === 'profit') {
        // Fetch profit & loss data
        const incomeRes = await fetch(`${API_URL}/api/financial-reports/income-statement?start_date=${startDate}&end_date=${endDate}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        if (incomeRes.ok) {
          const incomeData = await incomeRes.json();
          const income = incomeData.data || {};
          
          setReportData({
            total_sales: income.income_statement?.revenue || 0,
            total_transactions: income.transaction_count || 0,
            avg_transaction: income.income_statement?.revenue && income.transaction_count 
              ? (income.income_statement.revenue / income.transaction_count) : 0,
            profit_margin: income.income_statement?.gross_profit 
              ? ((income.income_statement.gross_profit / (income.income_statement?.revenue || 1)) * 100) : 0,
            sales_trend: income.daily_revenue || [],
            category_sales: [],
            payment_methods: [],
            transactions: []
          });
        } else {
          setReportData({
            total_sales: 0, total_transactions: 0, avg_transaction: 0, profit_margin: 0,
            sales_trend: [], category_sales: [], payment_methods: [], transactions: []
          });
        }
      } else if (reportType === 'inventory') {
        // Fetch inventory data
        const inventoryRes = await fetch(`${API_URL}/api/inventory`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        if (inventoryRes.ok) {
          const inventoryData = await inventoryRes.json();
          const inventory = inventoryData.data || [];
          
          // Calculate inventory stats
          const totalValue = inventory.reduce((sum: number, item: any) => sum + (item.quantity * item.cost_price), 0);
          const categoryMap: Record<string, number> = {};
          inventory.forEach((item: any) => {
            categoryMap[item.category] = (categoryMap[item.category] || 0) + item.quantity;
          });
          
          setReportData({
            total_sales: totalValue,
            total_transactions: inventory.length,
            avg_transaction: totalValue / inventory.length || 0,
            profit_margin: 0,
            sales_trend: [],
            category_sales: Object.entries(categoryMap).map(([label, value]) => ({ label, value: value as number })),
            payment_methods: [],
            transactions: []
          });
        } else {
          setReportData({
            total_sales: 0, total_transactions: 0, avg_transaction: 0, profit_margin: 0,
            sales_trend: [], category_sales: [], payment_methods: [], transactions: []
          });
        }
      } else if (reportType === 'attendance') {
        // Fetch attendance data using filterMonth and filterYear
        const attendanceRes = await fetch(`${API_URL}/api/attendance/summary?month=${filterMonth}&year=${filterYear}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        if (attendanceRes.ok) {
          const attendanceData = await attendanceRes.json();
          const summary = attendanceData.data || {};
          setAttendanceSummary(summary);
          
          // Create trend data for the last 7 days
          const trendData = [];
          const today = new Date();
          for (let i = 6; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(date.getDate() - i);
            trendData.push({
              date: date.toISOString().split('T')[0],
              daily_revenue: summary.present_count || 0
            });
          }
          
          setReportData({
            total_sales: summary.present_count || 0,
            total_transactions: (summary.present_count || 0) + (summary.absent_count || 0) + (summary.late_count || 0) + (summary.leave_count || 0) + (summary.sick_count || 0),
            avg_transaction: 0,
            profit_margin: 0,
            sales_trend: trendData,
            category_sales: [
              { label: 'Present', value: summary.present_count || 0 },
              { label: 'Late', value: summary.late_count || 0 },
              { label: 'Absent', value: summary.absent_count || 0 },
              { label: 'Leave', value: summary.leave_count || 0 },
              { label: 'Sick', value: summary.sick_count || 0 }
            ],
            payment_methods: [],
            transactions: []
          });
        } else {
          setAttendanceSummary(null);
          setReportData({
            total_sales: 0, total_transactions: 0, avg_transaction: 0, profit_margin: 0,
            sales_trend: [], category_sales: [], payment_methods: [], transactions: []
          });
        }
      } else if (reportType === 'payroll') {
        // Fetch payroll data
        const payrollRes = await fetch(`${API_URL}/api/payroll/summary/overview`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        if (payrollRes.ok) {
          const payrollData = await payrollRes.json();
          const summary = payrollData.data || {};
          setPayrollSummary(summary);
          
          // Create trend data for the last 6 months
          const trendData = [];
          const today = new Date();
          for (let i = 5; i >= 0; i--) {
            const date = new Date(today.getFullYear(), today.getMonth() - i, 1);
            trendData.push({
              date: date.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' }),
              daily_revenue: summary.total_net || 0
            });
          }
          
          const totalPayrollRecords = (summary.draft_count || 0) + (summary.approved_count || 0) + (summary.paid_count || 0);
          
          setReportData({
            total_sales: summary.total_net || 0,
            total_transactions: totalPayrollRecords,
            avg_transaction: totalPayrollRecords > 0 ? (summary.total_net || 0) / totalPayrollRecords : 0,
            profit_margin: 0,
            sales_trend: trendData,
            category_sales: [
              { label: 'Draft', value: summary.draft_count || 0 },
              { label: 'Approved', value: summary.approved_count || 0 },
              { label: 'Paid', value: summary.paid_count || 0 }
            ],
            payment_methods: [],
            transactions: []
          });
        } else {
          setPayrollSummary(null);
          setReportData({
            total_sales: 0, total_transactions: 0, avg_transaction: 0, profit_margin: 0,
            sales_trend: [], category_sales: [], payment_methods: [], transactions: []
          });
        }
      }
    } catch (error) {
      console.error(`Failed to fetch ${reportType} report:`, error);
      setReportData({
        total_sales: 0, total_transactions: 0, avg_transaction: 0, profit_margin: 0,
        sales_trend: [], category_sales: [], payment_methods: [], transactions: []
      });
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

  // Summary cards based on report type
  const getSummaryData = () => {
    if (reportType === 'attendance' && attendanceSummary) {
      const totalRecords = (attendanceSummary.present_count || 0) + 
                          (attendanceSummary.absent_count || 0) + 
                          (attendanceSummary.late_count || 0) +
                          (attendanceSummary.leave_count || 0) + 
                          (attendanceSummary.sick_count || 0);
      const attendanceRate = totalRecords > 0 ? ((attendanceSummary.present_count || 0) / totalRecords * 100).toFixed(1) : '0';
      return [
        { label: 'Present', value: attendanceSummary.present_count?.toLocaleString('id-ID') || '0', change: '0%', icon: Users, color: 'text-green-600 dark:text-green-400', bgColor: 'bg-green-50 dark:bg-green-900/30' },
        { label: 'Late', value: attendanceSummary.late_count?.toLocaleString('id-ID') || '0', change: '0%', icon: Clock, color: 'text-yellow-600 dark:text-yellow-400', bgColor: 'bg-yellow-50 dark:bg-yellow-900/30' },
        { label: 'Absent', value: attendanceSummary.absent_count?.toLocaleString('id-ID') || '0', change: '0%', icon: Users, color: 'text-red-600 dark:text-red-400', bgColor: 'bg-red-50 dark:bg-red-900/30' },
        { label: 'Attendance Rate', value: `${attendanceRate}%`, change: '0%', icon: BarChart3, color: 'text-blue-600 dark:text-blue-400', bgColor: 'bg-blue-50 dark:bg-blue-900/30' },
      ];
    } else if (reportType === 'payroll' && payrollSummary) {
      return [
        { label: 'Total Net Payroll', value: formatCurrency(payrollSummary.total_net || 0), change: '0%', icon: DollarSign, color: 'text-green-600 dark:text-green-400', bgColor: 'bg-green-50 dark:bg-green-900/30' },
        { label: 'Total Gross', value: formatCurrency(payrollSummary.total_gross || 0), change: '0%', icon: TrendingUp, color: 'text-blue-600 dark:text-blue-400', bgColor: 'bg-blue-50 dark:bg-blue-900/30' },
        { label: 'Paid', value: payrollSummary.paid_count?.toLocaleString('id-ID') || '0', change: '0%', icon: CheckCircle, color: 'text-purple-600 dark:text-purple-400', bgColor: 'bg-purple-50 dark:bg-purple-900/30' },
        { label: 'Pending', value: ((payrollSummary.draft_count || 0) + (payrollSummary.approved_count || 0)).toLocaleString('id-ID'), change: '0%', icon: FileText, color: 'text-orange-600 dark:text-orange-400', bgColor: 'bg-orange-50 dark:bg-orange-900/30' },
      ];
    }
    // Default for sales, profit, inventory
    return [
      { label: 'Total Sales', value: reportData ? formatCurrency(reportData.total_sales) : 'Rp 0', change: '0%', icon: TrendingUp, color: 'text-green-600 dark:text-green-400', bgColor: 'bg-green-50 dark:bg-green-900/30' },
      { label: 'Transactions', value: reportData ? reportData.total_transactions.toLocaleString('id-ID') : '0', change: '0%', icon: ShoppingCart, color: 'text-blue-600 dark:text-blue-400', bgColor: 'bg-blue-50 dark:bg-blue-900/30' },
      { label: 'Avg. Transaction', value: reportData ? formatCurrency(reportData.avg_transaction) : 'Rp 0', change: '0%', icon: DollarSign, color: 'text-purple-600 dark:text-purple-400', bgColor: 'bg-purple-50 dark:bg-purple-900/30' },
      { label: 'Profit Margin', value: reportData ? `${reportData.profit_margin}%` : '0%', change: '0%', icon: BarChart3, color: 'text-indigo-600', bgColor: 'bg-indigo-50 dark:bg-indigo-900/30' },
    ];
  };

  const summaryData = getSummaryData();

  // Chart data from API
  const salesTrendData = {
    labels: reportData?.sales_trend?.map(s => s.date) || [],
    datasets: [
      {
        label: 'Sales',
        data: reportData?.sales_trend?.map(s => s.daily_revenue) || [],
        borderColor: 'rgb(37, 99, 235)',
        backgroundColor: 'rgba(37, 99, 235, 0.1)',
        fill: true,
        tension: 0.4,
        pointRadius: 4,
        pointHoverRadius: 6,
      },
    ],
  };

  const categoryData = {
    labels: reportData?.category_sales?.map(c => c.label) || [],
    datasets: [
      {
        label: 'Sales by Category',
        data: reportData?.category_sales?.map(c => c.value) || [],
        backgroundColor: [
          'rgba(37, 99, 235, 0.8)',
          'rgba(16, 185, 129, 0.8)',
          'rgba(245, 158, 11, 0.8)',
          'rgba(239, 68, 68, 0.8)',
          'rgba(139, 92, 246, 0.8)',
        ],
        borderRadius: 8,
      },
    ],
  };

  const paymentMethodData = {
    labels: reportData?.payment_methods?.map(p => p.label) || [],
    datasets: [{
      data: reportData?.payment_methods?.map(p => p.value) || [],
      backgroundColor: [
        'rgba(37, 99, 235, 0.8)',
        'rgba(16, 185, 129, 0.8)',
        'rgba(245, 158, 11, 0.8)',
        'rgba(139, 92, 246, 0.8)',
      ],
      borderWidth: 0,
    }],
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

  const barOptions = {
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

  const handleExport = () => {
    const title = `${reportType.charAt(0).toUpperCase() + reportType.slice(1)} Report`;
    const baseFilename = `${reportType}_report_${dateFilterType}`;
    const date = new Date().toISOString().split('T')[0];
    const filename = `${baseFilename}_${date}`;
    
    // Prepare data based on report type
    let headers: string[] = [];
    let pdfData: any[][] = [];
    let excelData: any[] = [];

    if (reportType === 'sales' || reportType === 'profit') {
      headers = ['Metric', 'Value', 'Percentage'];
      
      // Main metrics
      const metrics = [
        ['Total Sales', formatCurrency(reportData?.total_sales || 0), '100.0%'],
        ['Total Transactions', reportData?.total_transactions?.toLocaleString('id-ID') || '0', ''],
        ['Average Transaction Value', formatCurrency(reportData?.avg_transaction || 0), ''],
        ['', '', ''],
        ['Profit Margin', `${reportData?.profit_margin.toFixed(1) || 0}%`, ''],
      ];
      
      // Trend data
      if (reportData?.sales_trend && reportData.sales_trend.length > 0) {
        metrics.push(['', '', '']);
        metrics.push(['Sales Trend by Date', '', '']);
        reportData.sales_trend.slice(-5).forEach((trend: any) => {
          metrics.push([trend.date, formatCurrency(trend.daily_revenue), '']);
        });
      }
      
      // Category data
      if (reportData?.category_sales && reportData.category_sales.length > 0) {
        metrics.push(['', '', '']);
        metrics.push(['Sales by Category', '', '']);
        reportData.category_sales.forEach((cat: any) => {
          metrics.push([cat.label, formatCurrency(cat.value), `${((cat.value / (reportData?.total_sales || 1)) * 100).toFixed(1)}%`]);
        });
      }
      
      // Transaction details
      if (reportData?.transactions && reportData.transactions.length > 0) {
        metrics.push(['', '', '']);
        metrics.push(['Recent Transactions', '', '']);
        reportData.transactions.slice(0, 5).forEach((tx: any) => {
          metrics.push([tx.invoice, formatCurrency(tx.amount), `${tx.status}`]);
        });
      }
      
      pdfData = metrics;
      excelData = metrics.map(([metric, value, percentage]) => ({ 
        Metric: metric, 
        Value: value, 
        Percentage: percentage 
      }));
    } else if (reportType === 'inventory') {
      headers = ['Category', 'Quantity', 'Total Value'];
      
      const inventoryData = [];
      let totalValue = 0;
      
      if (reportData?.category_sales) {
        reportData.category_sales.forEach((cat: any) => {
          const value = cat.value * 1000; // Assuming average cost of 1000 per item
          totalValue += value;
          inventoryData.push([cat.label, cat.value.toLocaleString('id-ID'), formatCurrency(value)]);
        });
      }
      
      inventoryData.push(['', '', '']);
      inventoryData.push(['Total Inventory Items', (reportData?.total_transactions || 0).toLocaleString('id-ID'), formatCurrency(totalValue)]);
      
      pdfData = inventoryData;
      excelData = reportData?.category_sales?.map((c: any) => ({ 
        Category: c.label, 
        Quantity: c.value, 
        TotalValue: formatCurrency(c.value * 1000)
      })) || [];
    } else if (reportType === 'attendance' && attendanceSummary) {
      headers = ['Status', 'Count', 'Percentage'];
      
      const totalRecords = (attendanceSummary.present_count || 0) + 
                          (attendanceSummary.absent_count || 0) + 
                          (attendanceSummary.late_count || 0) +
                          (attendanceSummary.leave_count || 0) + 
                          (attendanceSummary.sick_count || 0);
      
      const statusData = [
        ['Present', attendanceSummary.present_count?.toLocaleString('id-ID') || '0', `${totalRecords > 0 ? ((attendanceSummary.present_count || 0) / totalRecords * 100).toFixed(1) : '0'}%`],
        ['Late', attendanceSummary.late_count?.toLocaleString('id-ID') || '0', `${totalRecords > 0 ? ((attendanceSummary.late_count || 0) / totalRecords * 100).toFixed(1) : '0'}%`],
        ['Absent', attendanceSummary.absent_count?.toLocaleString('id-ID') || '0', `${totalRecords > 0 ? ((attendanceSummary.absent_count || 0) / totalRecords * 100).toFixed(1) : '0'}%`],
        ['Leave', attendanceSummary.leave_count?.toLocaleString('id-ID') || '0', `${totalRecords > 0 ? ((attendanceSummary.leave_count || 0) / totalRecords * 100).toFixed(1) : '0'}%`],
        ['Sick', attendanceSummary.sick_count?.toLocaleString('id-ID') || '0', `${totalRecords > 0 ? ((attendanceSummary.sick_count || 0) / totalRecords * 100).toFixed(1) : '0'}%`],
      ];
      
      statusData.push(['', '', '']);
      statusData.push(['Total Employees', attendanceSummary.total_employees?.toLocaleString('id-ID') || '0', '100%']);
      statusData.push(['Attendance Rate', `${totalRecords > 0 ? ((attendanceSummary.present_count || 0) / totalRecords * 100).toFixed(1) : '0'}%`, '']);
      
      pdfData = statusData;
      excelData = [
        { Status: 'Present', Count: attendanceSummary.present_count || 0, Percentage: `${totalRecords > 0 ? ((attendanceSummary.present_count || 0) / totalRecords * 100).toFixed(1) : '0'}%` },
        { Status: 'Late', Count: attendanceSummary.late_count || 0, Percentage: `${totalRecords > 0 ? ((attendanceSummary.late_count || 0) / totalRecords * 100).toFixed(1) : '0'}%` },
        { Status: 'Absent', Count: attendanceSummary.absent_count || 0, Percentage: `${totalRecords > 0 ? ((attendanceSummary.absent_count || 0) / totalRecords * 100).toFixed(1) : '0'}%` },
        { Status: 'Leave', Count: attendanceSummary.leave_count || 0, Percentage: `${totalRecords > 0 ? ((attendanceSummary.leave_count || 0) / totalRecords * 100).toFixed(1) : '0'}%` },
        { Status: 'Sick', Count: attendanceSummary.sick_count || 0, Percentage: `${totalRecords > 0 ? ((attendanceSummary.sick_count || 0) / totalRecords * 100).toFixed(1) : '0'}%` },
        { Status: 'Total Employees', Count: attendanceSummary.total_employees || 0, Percentage: '100%' },
        { Status: 'Attendance Rate', Count: `${totalRecords > 0 ? ((attendanceSummary.present_count || 0) / totalRecords * 100).toFixed(1) : '0'}%`, Percentage: '' },
      ];
    } else if (reportType === 'payroll' && payrollSummary) {
      headers = ['Category', 'Item', 'Amount'];
      
      const payrollData = [];
      
      // Summary
      payrollData.push(['Summary', '', '']);
      payrollData.push(['', 'Total Gross Payroll', formatCurrency(payrollSummary.total_gross || 0)]);
      payrollData.push(['', 'Total Net Payroll', formatCurrency(payrollSummary.total_net || 0)]);
      payrollData.push(['', 'Total Allowances', formatCurrency(payrollSummary.total_allowances || 0)]);
      payrollData.push(['', 'Total Deductions', formatCurrency(payrollSummary.total_deductions || 0)]);
      payrollData.push(['', 'Total Overtime', formatCurrency(payrollSummary.total_overtime || 0)]);
      payrollData.push(['', 'Total Bonus', formatCurrency(payrollSummary.total_bonus || 0)]);
      
      payrollData.push(['', '', '']);
      payrollData.push(['Status Count', '', '']);
      payrollData.push(['', 'Draft Payroll', payrollSummary.draft_count?.toLocaleString('id-ID') || '0']);
      payrollData.push(['', 'Approved Payroll', payrollSummary.approved_count?.toLocaleString('id-ID') || '0']);
      payrollData.push(['', 'Paid Payroll', payrollSummary.paid_count?.toLocaleString('id-ID') || '0']);
      payrollData.push(['', 'Total Records', payrollSummary.total_payroll?.toLocaleString('id-ID') || '0']);
      
      pdfData = payrollData;
      excelData = [
        { Category: 'Summary', Item: 'Total Gross Payroll', Amount: payrollSummary.total_gross || 0 },
        { Category: 'Summary', Item: 'Total Net Payroll', Amount: payrollSummary.total_net || 0 },
        { Category: 'Summary', Item: 'Total Allowances', Amount: payrollSummary.total_allowances || 0 },
        { Category: 'Summary', Item: 'Total Deductions', Amount: payrollSummary.total_deductions || 0 },
        { Category: 'Summary', Item: 'Total Overtime', Amount: payrollSummary.total_overtime || 0 },
        { Category: 'Summary', Item: 'Total Bonus', Amount: payrollSummary.total_bonus || 0 },
        { Category: 'Status Count', Item: 'Draft Payroll', Amount: payrollSummary.draft_count || 0 },
        { Category: 'Status Count', Item: 'Approved Payroll', Amount: payrollSummary.approved_count || 0 },
        { Category: 'Status Count', Item: 'Paid Payroll', Amount: payrollSummary.paid_count || 0 },
        { Category: 'Status Count', Item: 'Total Records', Amount: payrollSummary.total_payroll || 0 },
      ];
    }

    if (exportFormat === 'pdf') {
      exportToPDF(title, headers, pdfData, `${filename}.pdf`);
    } else {
      exportToExcel(excelData, `${filename}.xlsx`, title);
    }
    
    setShowExportMenu(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-500 dark:text-gray-400">Loading report...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Reports</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">View and export business reports</p>
        </div>
        <div className="relative">
          <button
            onClick={() => setShowExportMenu(!showExportMenu)}
            className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 dark:bg-gray-900 text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            <Download className="w-4 h-4" />
            Export
            <ChevronDown className="w-4 h-4" />
          </button>
          {showExportMenu && (
            <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-100 dark:border-gray-700 py-2 z-10">
              <button
                onClick={() => { setExportFormat('pdf'); handleExport(); }}
                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-700 dark:bg-gray-900 flex items-center gap-2"
              >
                <FileText className="w-4 h-4 text-red-500" />
                Export as PDF
              </button>
              <button
                onClick={() => { setExportFormat('excel'); handleExport(); }}
                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-700 dark:bg-gray-900 flex items-center gap-2"
              >
                <FileText className="w-4 h-4 text-green-500" />
                Export as Excel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Report Type Selector */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex gap-2 overflow-x-auto pb-1 w-full sm:w-auto">
            {reportTypes.map(type => (
              <button
                key={type.id}
                onClick={() => setReportType(type.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${
                  reportType === type.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-50 dark:bg-gray-900 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:bg-gray-700'
                }`}
              >
                <type.icon className="w-4 h-4" />
                {type.name}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-gray-600 dark:text-gray-400" />
              <select
                value={dateFilterType}
                onChange={(e) => handleDateFilterChange(e.target.value as DateFilterType)}
                className="px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 text-gray-600 dark:text-gray-400"
              >
                <option value="daily">Harian</option>
                <option value="weekly">Mingguan</option>
                <option value="monthly">Bulanan</option>
                <option value="yearly">Tahunan</option>
                <option value="custom">Custom</option>
              </select>
            </div>
            
            {dateFilterType === 'custom' && (
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={dateRange.start}
                  onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                  className="px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 text-gray-600 dark:text-gray-400"
                />
                <span className="text-gray-400 dark:text-gray-500">-</span>
                <input
                  type="date"
                  value={dateRange.end}
                  onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                  className="px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 text-gray-600 dark:text-gray-400"
                />
              </div>
            )}
            
            <button 
              onClick={fetchReportData}
              className="p-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-100 dark:bg-gray-700"
            >
              <Filter className="w-4 h-4 text-gray-500 dark:text-gray-400" />
            </button>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {summaryData.map((item, i) => (
          <div key={i} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
            <div className="flex items-center justify-between mb-3">
              <div className={`w-10 h-10 ${item.bgColor} rounded-xl flex items-center justify-center`}>
                <item.icon className={`w-5 h-5 ${item.color}`} />
              </div>
              <span className={`flex items-center gap-1 text-xs font-medium ${
                item.change.startsWith('+') ? 'text-green-600 dark:text-green-400' : item.change.startsWith('-') ? 'text-red-600 dark:text-red-400' : 'text-gray-400'
              }`}>
                {item.change.startsWith('+') ? <ArrowUpRight className="w-3 h-3" /> : item.change.startsWith('-') ? <ArrowDownRight className="w-3 h-3" /> : ''}
                {item.change}
              </span>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400">{item.label}</p>
            <p className="text-xl font-bold mt-1">{item.value}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Trend */}
        <div className="lg:col-span-2 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              {reportType === 'sales' && 'Sales Trend'}
              {reportType === 'profit' && 'Profit Trend'}
              {reportType === 'inventory' && 'Inventory Value Trend'}
              {reportType === 'attendance' && 'Attendance Trend'}
              {reportType === 'payroll' && 'Payroll Trend'}
              {dateFilterType === 'custom' && `(${dateRange.start} - ${dateRange.end})`}
            </h2>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {reportData?.sales_trend?.length ? 'Based on selected period' : 'No data available'}
            </span>
          </div>
          {reportData?.sales_trend && reportData.sales_trend.length > 0 ? (
            <div className="h-64">
              <Line options={chartOptions} data={salesTrendData} />
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center">
              <p className="text-gray-500 dark:text-gray-400">Belum ada data</p>
            </div>
          )}
        </div>

        {/* Category/Payment Methods */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            {reportType === 'sales' && 'Payment Methods'}
            {reportType === 'profit' && 'Profit Categories'}
            {reportType === 'inventory' && 'Inventory by Category'}
            {reportType === 'attendance' && 'Attendance Status'}
            {reportType === 'payroll' && 'Payroll Status'}
          </h2>
          {reportData?.category_sales && reportData.category_sales.length > 0 ? (
            <div className="h-48">
              <Doughnut options={doughnutOptions} data={{
                labels: reportData.category_sales.map(c => c.label),
                datasets: [{
                  data: reportData.category_sales.map(c => c.value),
                  backgroundColor: [
                    'rgba(37, 99, 235, 0.8)',
                    'rgba(16, 185, 129, 0.8)',
                    'rgba(245, 158, 11, 0.8)',
                    'rgba(239, 68, 68, 0.8)',
                    'rgba(139, 92, 246, 0.8)',
                  ],
                  borderWidth: 0,
                }]
              }} />
            </div>
          ) : (
            <div className="h-48 flex items-center justify-center">
              <p className="text-gray-500 dark:text-gray-400">Belum ada data</p>
            </div>
          )}
        </div>
      </div>

      {/* Category Sales */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            {reportType === 'sales' && 'Sales by Category'}
            {reportType === 'profit' && 'Profit by Category'}
            {reportType === 'inventory' && 'Inventory by Category'}
            {reportType === 'attendance' && 'Attendance by Category'}
            {reportType === 'payroll' && 'Payroll by Category'}
          </h2>
          <span className="text-sm text-gray-500 dark:text-gray-400">
            {dateFilterType === 'custom' ? `${dateRange.start} - ${dateRange.end}` : 
             dateFilterType === 'daily' ? 'Today' :
             dateFilterType === 'weekly' ? 'This Week' :
             dateFilterType === 'monthly' ? 'This Month' : 'This Year'}
          </span>
        </div>
        {reportData?.category_sales && reportData.category_sales.length > 0 ? (
          <div className="h-64">
            <Bar options={barOptions} data={categoryData} />
          </div>
        ) : (
          <div className="h-64 flex items-center justify-center">
            <p className="text-gray-500 dark:text-gray-400">Belum ada data kategori</p>
          </div>
        )}
      </div>

      {/* Recent Transactions - Only for Sales report */}
      {reportType === 'sales' && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
          <div className="p-6 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Recent Transactions</h2>
            <button className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-700 font-medium">View All</button>
          </div>
          {reportData?.transactions && reportData.transactions.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-900">
                  <tr>
                    <th className="text-left p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Date</th>
                    <th className="text-left p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Invoice</th>
                    <th className="text-right p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Amount</th>
                    <th className="text-center p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Payment</th>
                    <th className="text-center p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {reportData.transactions.map((tx, i) => (
                    <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-700 dark:bg-gray-900 transition-colors">
                      <td className="p-4 text-sm text-gray-500 dark:text-gray-400">{tx.date}</td>
                      <td className="p-4 text-sm font-mono font-medium">{tx.invoice}</td>
                      <td className="p-4 text-sm text-right font-semibold">{formatCurrency(tx.amount)}</td>
                      <td className="p-4 text-center">
                        <span className="px-2.5 py-1 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 rounded-lg text-xs font-medium">
                          {tx.payment}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                          tx.status === 'Completed'
                            ? 'bg-green-50 dark:bg-green-900/30 text-green-700 border-green-100'
                            : 'bg-red-50 dark:bg-red-900/30 text-red-700 border-red-100'
                        }`}>
                          {tx.status === 'Completed' ? '✓' : '✗'} {tx.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-12 text-center">
              <ShoppingCart className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
              <p className="text-gray-500 dark:text-gray-400 font-medium">No transactions found</p>
              <p className="text-gray-400 dark:text-gray-500 text-sm mt-1">Try adjusting the date range</p>
            </div>
          )}
        </div>
      )}

      {/* Attendance Details - Only for Attendance report */}
      {reportType === 'attendance' && attendanceSummary && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Attendance Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-green-50 dark:bg-green-900/30 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-green-600 dark:text-green-400 font-medium">Present</p>
                  <p className="text-2xl font-bold text-green-700 dark:text-green-300">{attendanceSummary.present_count}</p>
                </div>
                <Users className="w-8 h-8 text-green-500" />
              </div>
            </div>
            <div className="bg-yellow-50 dark:bg-yellow-900/30 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-yellow-600 dark:text-yellow-400 font-medium">Late</p>
                  <p className="text-2xl font-bold text-yellow-700 dark:text-yellow-300">{attendanceSummary.late_count}</p>
                </div>
                <Clock className="w-8 h-8 text-yellow-500" />
              </div>
            </div>
            <div className="bg-red-50 dark:bg-red-900/30 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-red-600 dark:text-red-400 font-medium">Absent</p>
                  <p className="text-2xl font-bold text-red-700 dark:text-red-300">{attendanceSummary.absent_count}</p>
                </div>
                <Users className="w-8 h-8 text-red-500" />
              </div>
            </div>
          </div>
          <div className="mt-6">
            <p className="text-sm text-gray-500 dark:text-gray-400">Total Employees: {attendanceSummary.total_employees}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Attendance Rate: {attendanceSummary.total_employees > 0 ? ((attendanceSummary.present_count / attendanceSummary.total_employees) * 100).toFixed(1) : '0'}%
            </p>
          </div>
        </div>
      )}

      {/* Payroll Details - Only for Payroll report */}
      {reportType === 'payroll' && payrollSummary && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Payroll Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-gray-50 dark:bg-gray-900/30 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400 font-medium">Draft</p>
                  <p className="text-2xl font-bold text-gray-700 dark:text-gray-300">{payrollSummary.draft_count}</p>
                </div>
                <FileText className="w-8 h-8 text-gray-500" />
              </div>
            </div>
            <div className="bg-blue-50 dark:bg-blue-900/30 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-blue-600 dark:text-blue-400 font-medium">Approved</p>
                  <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">{payrollSummary.approved_count}</p>
                </div>
                <CheckCircle className="w-8 h-8 text-blue-500" />
              </div>
            </div>
            <div className="bg-green-50 dark:bg-green-900/30 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-green-600 dark:text-green-400 font-medium">Paid</p>
                  <p className="text-2xl font-bold text-green-700 dark:text-green-300">{payrollSummary.paid_count}</p>
                </div>
                <Banknote className="w-8 h-8 text-green-500" />
              </div>
            </div>
            <div className="bg-purple-50 dark:bg-purple-900/30 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-purple-600 dark:text-purple-400 font-medium">Total Records</p>
                  <p className="text-2xl font-bold text-purple-700 dark:text-purple-300">{payrollSummary.total_payroll}</p>
                </div>
                <BarChart3 className="w-8 h-8 text-purple-500" />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
            <div className="bg-white dark:bg-gray-900 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
              <p className="text-sm text-gray-500 dark:text-gray-400">Total Gross</p>
              <p className="text-lg font-bold text-gray-900 dark:text-white mt-1">{formatCurrency(payrollSummary.total_gross || 0)}</p>
            </div>
            <div className="bg-white dark:bg-gray-900 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
              <p className="text-sm text-gray-500 dark:text-gray-400">Total Net</p>
              <p className="text-lg font-bold text-gray-900 dark:text-white mt-1">{formatCurrency(payrollSummary.total_net || 0)}</p>
            </div>
            <div className="bg-white dark:bg-gray-900 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
              <p className="text-sm text-gray-500 dark:text-gray-400">Total Allowances</p>
              <p className="text-lg font-bold text-gray-900 dark:text-white mt-1">{formatCurrency(payrollSummary.total_allowances || 0)}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}