'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '../../../src/lib/auth-context';
import {
  Users, Calendar, Clock, CheckCircle, XCircle, AlertTriangle, 
  Search, Filter, Download, ChevronDown, ChevronUp, BarChart3,
  ArrowRightLeft, MapPin, TrendingUp, UserCheck, UserX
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
import { exportToPDF, exportToExcel, formatDateTime } from '../../../src/lib/exportUtils';

ChartJS.register(
  CategoryScale, LinearScale, BarElement, LineElement, PointElement,
  ArcElement, Title, Tooltip, Legend, Filler
);

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

interface AttendanceRecord {
  id: number;
  employee_id: number;
  employee_name: string;
  position?: string;
  date: string;
  check_in: string;
  check_out: string;
  status: 'present' | 'late' | 'absent' | 'leave';
  notes?: string;
}

// Interface for raw backend response
interface BackendAttendanceRecord {
  id: number;
  user_id: number;
  full_name: string;
  date: string;
  check_in: string;
  check_out: string;
  status: 'present' | 'late' | 'absent' | 'leave';
  notes?: string;
}

interface AttendanceSummary {
  total_employees: number;
  present_count: number;
  late_count: number;
  absent_count: number;
  leave_count: number;
}

interface MyAttendanceStatus {
  checked_in: boolean;
  checked_out: boolean;
  check_in_time: string | null;
  check_out_time: string | null;
  status: string | null;
}

export default function AttendancePage() {
  const { user, token } = useAuth();
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [myAttendanceStatus, setMyAttendanceStatus] = useState<MyAttendanceStatus | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMonth, setFilterMonth] = useState(new Date().getMonth() + 1);
  const [filterYear, setFilterYear] = useState(new Date().getFullYear());
  const [filterStatus, setFilterStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('attendance');
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFormat, setExportFormat] = useState<'pdf' | 'excel'>('pdf');
  const [checkingIn, setCheckingIn] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);

  useEffect(() => {
    fetchAttendance();
    fetchSummary();
    fetchMyAttendanceStatus();
  }, [user, token, filterMonth, filterYear]);

  const fetchMyAttendanceStatus = async () => {
    if (!user) return;
    
    try {
      const response = await fetch(
        `${API_URL}/api/attendance/my-status`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.ok) {
        const data = await response.json();
        setMyAttendanceStatus(data.data);
      } else {
        console.warn('Failed to fetch my attendance status');
        setMyAttendanceStatus(null);
      }
    } catch (error) {
      console.error('Failed to fetch my attendance status:', error);
      setMyAttendanceStatus(null);
    }
  };

  const fetchAttendance = async () => {
    if (!user) return;
    
    try {
      const response = await fetch(
        `${API_URL}/api/attendance?month=${filterMonth}&year=${filterYear}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.ok) {
        const data = await response.json();
        // Map backend response to frontend format
        const mappedData = (data.data || []).map((record: BackendAttendanceRecord) => ({
          id: record.id,
          employee_id: record.user_id,
          employee_name: record.full_name,
          date: record.date,
          check_in: record.check_in,
          check_out: record.check_out,
          status: record.status,
          notes: record.notes
        }));
        setAttendance(mappedData);
      } else {
        console.warn('Attendance API returned non-OK status');
        setAttendance([]);
      }
    } catch (error) {
      console.error('Failed to fetch attendance:', error);
      setAttendance([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchSummary = async () => {
    if (!user) return;
    
    try {
      const response = await fetch(
        `${API_URL}/api/attendance/summary?month=${filterMonth}&year=${filterYear}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.ok) {
        const data = await response.json();
        setSummary(data.data || null);
      } else {
        console.warn('Attendance summary API returned non-OK status');
        setSummary(null);
      }
    } catch (error) {
      console.error('Failed to fetch attendance summary:', error);
      setSummary(null);
    }
  };

  const handleCheckIn = async () => {
    if (!user) return;
    setCheckingIn(true);
    try {
      const response = await fetch(
        `${API_URL}/api/attendance/checkin`,
        {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json', 
            Authorization: `Bearer ${token}` 
          },
          body: JSON.stringify({ // Backend expects location data, even if optional
            location: 'Office', // Default location, can be enhanced with GPS
            latitude: null,
            longitude: null
          })
        }
      );
      const data = await response.json();
      if (response.ok) {
        alert(`Check-in successful at ${data.data.check_in}`);
        fetchMyAttendanceStatus();
        fetchAttendance(); // Refresh attendance list
        fetchSummary();   // Refresh summary
      } else {
        alert(data.message || 'Check-in failed');
      }
    } catch (error) {
      console.error('Check-in error:', error);
      alert('Check-in failed');
    } finally {
      setCheckingIn(false);
    }
  };

  const handleCheckOut = async () => {
    if (!user) return;
    setCheckingOut(true);
    try {
      const response = await fetch(
        `${API_URL}/api/attendance/checkout`,
        {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json', 
            Authorization: `Bearer ${token}` 
          },
          // Backend checkout doesn't require body for location data in current implementation
        }
      );
      const data = await response.json();
      if (response.ok) {
        alert(`Check-out successful at ${data.data.check_out}`);
        fetchMyAttendanceStatus();
        fetchAttendance(); // Refresh attendance list
        fetchSummary();   // Refresh summary
      } else {
        alert(data.message || 'Check-out failed');
      }
    } catch (error) {
      console.error('Check-out error:', error);
      alert('Check-out failed');
    } finally {
      setCheckingOut(false);
    }
  };
  
  const getCurrentTime = () => {
    const now = new Date();
    return now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  };

  const filteredAttendance = attendance.filter(record => {
    // Ensure record and record.employee_name exist before calling toLowerCase()
    const matchesSearch = record && record.employee_name && 
                          record.employee_name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' || record.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const handleExport = () => {
    const monthName = new Date(filterYear, filterMonth - 1).toLocaleDateString('id-ID', { month: 'long' });
    const title = `Attendance Report - ${monthName} ${filterYear}`;
    const headers = ['Employee ID', 'Employee Name', 'Position', 'Date', 'Day', 'Check In', 'Check In Location', 'Check Out', 'Check Out Location', 'Status', 'Notes', 'Late Minutes', 'Overtime Hours'];
    
    // Transform data for PDF export
    const pdfData = filteredAttendance.map(record => [
      record.employee_id || 'N/A',
      record.employee_name,
      record.position || 'N/A',
      formatDate(record.date),
      new Date(record.date).toLocaleDateString('id-ID', { weekday: 'long' }),
      formatTime(record.check_in),
      'Office', // This would need to be fetched from actual data
      formatTime(record.check_out),
      'Office', // This would need to be fetched from actual data
      getStatusText(record.status),
      record.notes || '',
      calculateLateMinutes(record.check_in) + ' min',
      calculateOvertimeHours(record.check_out) + ' hrs'
    ]);

    // Transform data for Excel export
    const excelData = filteredAttendance.map(record => ({
      'Employee ID': record.employee_id || 'N/A',
      'Employee Name': record.employee_name,
      'Position': record.position || 'N/A',
      'Date': formatDate(record.date),
      'Day': new Date(record.date).toLocaleDateString('id-ID', { weekday: 'long' }),
      'Check In': formatTime(record.check_in),
      'Check In Location': 'Office',
      'Check Out': formatTime(record.check_out),
      'Check Out Location': 'Office',
      'Status': getStatusText(record.status),
      'Notes': record.notes || '',
      'Late Minutes': calculateLateMinutes(record.check_in),
      'Overtime Hours': calculateOvertimeHours(record.check_out)
    }));

    // Add summary data
    const summaryHeaders = ['Metric', 'Value'];
    const summaryData = [
      ['Total Employees', summary?.total_employees || 0],
      ['Present', summary?.present_count || 0],
      ['Late', summary?.late_count || 0],
      ['Absent', summary?.absent_count || 0],
      ['Leave', summary?.leave_count || 0],
      ['Attendance Rate', summary ? `${((summary.present_count || 0) / (summary.total_employees || 1) * 100).toFixed(1)}%` : '0%'],
      ['Late Rate', summary ? `${((summary.late_count || 0) / (summary.total_employees || 1) * 100).toFixed(1)}%` : '0%']
    ];

    // Combine regular data with summary
    const allPdfData = [...summaryData, ['', ''], ...pdfData];
    const allHeaders = [...summaryHeaders, ...headers];

    const baseFilename = `attendance_report_${filterYear}_${filterMonth.toString().padStart(2, '0')}`;

    if (exportFormat === 'pdf') {
      exportToPDF(title, allHeaders, allPdfData, `${baseFilename}.pdf`);
    } else {
      exportToExcel([...excelData], `${baseFilename}.xlsx`, title);
    }
    
    setShowExportModal(false);
  };

  const calculateLateMinutes = (checkInTime: string) => {
    if (!checkInTime) return '0';
    const [hours, minutes] = checkInTime.split(':').map(Number);
    const lateThreshold = 9 * 60; // 9 AM in minutes
    const actualTime = hours * 60 + minutes;
    const lateMinutes = Math.max(0, actualTime - lateThreshold);
    return lateMinutes.toString();
  };

  const calculateOvertimeHours = (checkOutTime: string) => {
    if (!checkOutTime) return '0';
    const [hours, minutes] = checkOutTime.split(':').map(Number);
    const overtimeThreshold = 17 * 60; // 5 PM in minutes
    const actualTime = hours * 60 + minutes;
    const overtimeMinutes = Math.max(0, actualTime - overtimeThreshold);
    const overtimeHours = (overtimeMinutes / 60).toFixed(1);
    return overtimeHours === '0.0' ? '0' : overtimeHours;
  };

  const formatTime = (time: string) => {
    if (!time) return '--:--';
    const [hours, minutes] = time.split(':');
    return `${hours}:${minutes}`;
  };

  const formatDate = (date: string) => {
    const d = new Date(date);
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'present': return 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 border-green-100 dark:border-green-800';
      case 'late': return 'text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20 border-yellow-100 dark:border-yellow-800';
      case 'absent': return 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border-red-100 dark:border-red-800';
      case 'leave': return 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 border-blue-100 dark:border-blue-800';
      default: return 'text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-900/20 border-gray-100 dark:border-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'present': return <CheckCircle className="w-4 h-4" />;
      case 'late': return <Clock className="w-4 h-4" />;
      case 'absent': return <XCircle className="w-4 h-4" />;
      case 'leave': return <AlertTriangle className="w-4 h-4" />;
      default: return <Users className="w-4 h-4" />;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'present': return 'Present';
      case 'late': return 'Late';
      case 'absent': return 'Absent';
      case 'leave': return 'Leave';
      default: return status;
    }
  };

  // Chart data
  const statusData = {
    labels: ['Present', 'Late', 'Absent', 'Leave'],
    datasets: [
      {
        data: [
          summary?.present_count || 0,
          summary?.late_count || 0,
          summary?.absent_count || 0,
          summary?.leave_count || 0,
        ],
        backgroundColor: [
          'rgba(16, 185, 129, 0.8)',
          'rgba(245, 158, 11, 0.8)',
          'rgba(239, 68, 68, 0.8)',
          'rgba(37, 99, 235, 0.8)',
        ],
        borderWidth: 0,
      },
    ],
  };

  const trendData = {
    labels: attendance.slice(-7).map(record => formatDate(record.date)),
    datasets: [
      {
        label: 'Attendance',
        data: attendance.slice(-7).map(record => {
          if (record.status === 'present') return 1;
          if (record.status === 'late') return 0.8;
          return 0;
        }),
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
        label: 'Attendance Rate',
        data: [85, 92, 78, 88],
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
      y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } },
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
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Attendance</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Track employee attendance and punctuality</p>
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
                <p className="text-sm text-gray-500 dark:text-gray-400">Present</p>
                <p className="text-2xl font-bold mt-1 text-green-600 dark:text-green-400">{summary.present_count}</p>
              </div>
              <div className="w-12 h-12 bg-green-50 dark:bg-green-900/30 rounded-xl flex items-center justify-center">
                <UserCheck className="w-6 h-6 text-green-600 dark:text-green-400" />
              </div>
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Late</p>
                <p className="text-2xl font-bold mt-1 text-yellow-600 dark:text-yellow-400">{summary.late_count}</p>
              </div>
              <div className="w-12 h-12 bg-yellow-50 dark:bg-yellow-900/30 rounded-xl flex items-center justify-center">
                <Clock className="w-6 h-6 text-yellow-600 dark:text-yellow-400" />
              </div>
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Absent</p>
                <p className="text-2xl font-bold mt-1 text-red-600 dark:text-red-400">{summary.absent_count}</p>
              </div>
              <div className="w-12 h-12 bg-red-50 dark:bg-red-900/30 rounded-xl flex items-center justify-center">
                <UserX className="w-6 h-6 text-red-600 dark:text-red-400" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Attendance Status */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Attendance Status</h2>
          <div className="h-64">
            <Doughnut options={doughnutOptions} data={statusData} />
          </div>
        </div>

        {/* Attendance Trend */}
        <div className="lg:col-span-2 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Attendance Trend</h2>
            <span className="text-sm text-gray-500 dark:text-gray-400">Last 7 days</span>
          </div>
          <div className="h-64">
            <Line options={chartOptions} data={trendData} />
          </div>
        </div>
      </div>

      {/* Department Performance */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Department Attendance Rate</h2>
        <div className="h-64">
          <Bar options={chartOptions} data={departmentData} />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-white dark:bg-gray-800 p-1 rounded-xl shadow-sm w-fit border border-gray-100 dark:border-gray-700">
        {[
          { id: 'attendance', label: 'Attendance', icon: Users },
          { id: 'schedule', label: 'Schedule', icon: Calendar },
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

      {/* Attendance Tab */}
      {activeTab === 'attendance' && (
        <>
          {/* User Attendance Actions */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-100 to-blue-200 dark:from-blue-900 dark:to-blue-800 rounded-xl flex items-center justify-center">
                  <span className="text-lg font-bold text-blue-600 dark:text-blue-300">{user?.full_name?.charAt(0)}</span>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Your Attendance Today</p>
                  <p className="font-medium text-gray-900 dark:text-white">{user?.full_name}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-center">
                  <p className="text-xs text-gray-500 dark:text-gray-400">Current Time</p>
                  <p className="font-bold text-lg text-gray-900 dark:text-white">{getCurrentTime()}</p>
                </div>
                <div className="flex gap-2">
                  {!myAttendanceStatus?.checked_in && (
                    <button
                      onClick={handleCheckIn}
                      disabled={checkingIn}
                      className="flex items-center gap-2 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl font-medium text-sm disabled:bg-green-300 disabled:cursor-not-allowed"
                    >
                      {checkingIn ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                          Processing...
                        </>
                      ) : (
                        <>
                          <CheckCircle className="w-4 h-4" />
                          Check In
                        </>
                      )}
                    </button>
                  )}
                  {myAttendanceStatus?.checked_in && !myAttendanceStatus?.checked_out && (
                    <button
                      onClick={handleCheckOut}
                      disabled={checkingOut}
                      className="flex items-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-medium text-sm disabled:bg-red-300 disabled:cursor-not-allowed"
                    >
                      {checkingOut ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                          Processing...
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4" />
                          Check Out
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
            {myAttendanceStatus && (
              <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700 flex flex-wrap gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-gray-500 dark:text-gray-400">Check In:</span>
                  <span className="font-medium text-gray-900 dark:text-white">{myAttendanceStatus.check_in_time ? formatTime(myAttendanceStatus.check_in_time) : 'Not yet'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-gray-500 dark:text-gray-400">Check Out:</span>
                  <span className="font-medium text-gray-900 dark:text-white">{myAttendanceStatus.check_out_time ? formatTime(myAttendanceStatus.check_out_time) : 'Not yet'}</span>
                </div>
                {myAttendanceStatus.status && (
                  <div className="flex items-center gap-2">
                    <span className="text-gray-500 dark:text-gray-400">Status:</span>
                    <span className={`font-medium ${getStatusColor(myAttendanceStatus.status)}`}>
                      {getStatusIcon(myAttendanceStatus.status)}
                      {getStatusText(myAttendanceStatus.status)}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Filters */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search by employee name..."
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
                  <option value="present">Present</option>
                  <option value="late">Late</option>
                  <option value="absent">Absent</option>
                  <option value="leave">Leave</option>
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
                   <p className="mt-3 text-gray-500 dark:text-gray-400 text-sm">Loading attendance...</p>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                 <table className="w-full">
                   <thead className="bg-gray-50 dark:bg-gray-700/50">
                     <tr>
                       <th className="text-left p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Employee</th>
                       <th className="text-left p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Date</th>
                       <th className="text-center p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Clock In</th>
                       <th className="text-center p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Clock Out</th>
                       <th className="text-center p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                       <th className="text-left p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Notes</th>
                     </tr>
                   </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {filteredAttendance.map(record => (
                        <tr key={record.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                          <td className="p-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-700 dark:to-gray-600 rounded-lg flex items-center justify-center">
                                <span className="text-sm font-bold text-gray-500 dark:text-gray-400">{record.employee_name.charAt(0)}</span>
                              </div>
                              <span className="font-medium text-sm text-gray-900 dark:text-white">{record.employee_name}</span>
                           </div>
                         </td>
                          <td className="p-4 text-sm text-gray-500 dark:text-gray-400">{formatDate(record.date)}</td>
                          <td className="p-4 text-sm text-center font-medium">
                            <span className={
                              record.check_in && 
                              (parseInt(record.check_in.split(':')[0]) > 9 || 
                              (parseInt(record.check_in.split(':')[0]) === 9 && parseInt(record.check_in.split(':')[1]) > 0)) 
                              ? 'text-yellow-600 dark:text-yellow-400' 
                              : 'text-gray-900 dark:text-white'
                            }>
                              {formatTime(record.check_in)}
                           </span>
                         </td>
                          <td className="p-4 text-sm text-center text-gray-500 dark:text-gray-400">
                            {formatTime(record.check_out)}
                          </td>
                          <td className="p-4 text-center">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${getStatusColor(record.status)}`}>
                              {getStatusIcon(record.status)}
                              {getStatusText(record.status)}
                            </span>
                          </td>
                          <td className="p-4 text-sm text-gray-500 dark:text-gray-400">
                            {record.notes || '--'}
                          </td>
                       </tr>
                     ))}
                     {filteredAttendance.length === 0 && (
                        <tr>
                          <td colSpan={6} className="p-12 text-center">
                            <div className="flex flex-col items-center">
                              <Users className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-3" />
                              <p className="text-gray-500 dark:text-gray-400 font-medium">No attendance records found</p>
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

      {/* Schedule Tab */}
      {activeTab === 'schedule' && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
              <Calendar className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Employee Schedule</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400">Manage work schedules and shifts</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {['Sales Team', 'Marketing', 'HR Department', 'Operations', 'IT Support', 'Finance'].map(dept => (
              <div key={dept} className="bg-gray-50 dark:bg-gray-700 rounded-xl p-4">
                <h4 className="font-medium text-gray-900 dark:text-white mb-3">{dept}</h4>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500 dark:text-gray-400">Shift</span>
                    <span className="text-gray-900 dark:text-white">08:00 - 17:00</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500 dark:text-gray-400">Employees</span>
                    <span className="text-gray-900 dark:text-white">12</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500 dark:text-gray-400">On Leave</span>
                    <span className="text-blue-600 dark:text-blue-400">2</span>
                  </div>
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
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Export Attendance</h3>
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