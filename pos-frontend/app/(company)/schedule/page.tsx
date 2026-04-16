'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '../../../src/lib/auth-context';
import {
  Calendar, Clock, Plus, Edit, Trash2, Search,
  ChevronLeft, ChevronRight, MapPin, Truck, Package, User,
  CheckCircle, XCircle, AlertCircle, X
} from 'lucide-react';

type ScheduleStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';
type ScheduleType = 'reservation' | 'delivery' | 'pickup' | 'event';

interface ScheduleEvent {
  id: number;
  title: string;
  type: ScheduleType;
  event_date: string;
  start_time: string;
  end_time: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  location: string;
  notes: string;
  status: ScheduleStatus;
  products: { name: string; quantity: number }[];
}

export default function SchedulePage() {
  const { user, token } = useAuth();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [events, setEvents] = useState<ScheduleEvent[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [filterType, setFilterType] = useState<ScheduleType | 'all'>('all');
  const [filterStatus, setFilterStatus] = useState<ScheduleStatus | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [loading, setLoading] = useState(true);
  const [editingEvent, setEditingEvent] = useState<ScheduleEvent | null>(null);

  useEffect(() => {
    fetchEvents();
  }, [editingEvent]);

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/schedule`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.ok) {
        const data = await response.json();
        setEvents(data.data);
      } else {
        setEvents([]);
      }
    } catch (error) {
      console.error('Fetch events error:', error);
      setEvents([]);
    } finally {
      setLoading(false);
    }
  };

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDay = firstDay.getDay();
    const days = [];
    for (let i = 0; i < startingDay; i++) days.push(null);
    for (let i = 1; i <= daysInMonth; i++) days.push(i);
    return days;
  };

  const getEventsForDate = (day: number) => {
    const dateStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return events.filter(e => {
      // Normalize event_date for comparison (handle both Date objects and strings)
      let eventDateStr: string = '';
      const rawDate = e.event_date as any;
      if (rawDate instanceof Date) {
        eventDateStr = rawDate.toISOString().split('T')[0];
      } else if (rawDate) {
        eventDateStr = String(rawDate).trim().split(' ')[0];
      }
      const matchesDate = eventDateStr === dateStr;
      const matchesType = filterType === 'all' || e.type === filterType;
      const matchesStatus = filterStatus === 'all' || e.status === filterStatus;
      const matchesSearch = e.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (e.customer_name || '').toLowerCase().includes(searchTerm.toLowerCase());
      return matchesDate && matchesType && matchesStatus && matchesSearch;
    });
  };

  const navigateMonth = (direction: 'prev' | 'next') => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(prev.getMonth() + (direction === 'next' ? 1 : -1));
      return newDate;
    });
  };

  const getStatusIcon = (status: ScheduleStatus) => {
    switch (status) {
      case 'confirmed': return <CheckCircle className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />;
      case 'pending': return <AlertCircle className="w-3.5 h-3.5 text-yellow-600 dark:text-yellow-400" />;
      case 'completed': return <CheckCircle className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />;
      case 'cancelled': return <XCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />;
    }
  };

  const getTypeIcon = (type: ScheduleType) => {
    switch (type) {
      case 'delivery': return <Truck className="w-4 h-4" />;
      case 'reservation': return <Calendar className="w-4 h-4" />;
      case 'pickup': return <Package className="w-4 h-4" />;
      case 'event': return <User className="w-4 h-4" />;
    }
  };

  const getTypeColor = (type: ScheduleType) => {
    switch (type) {
      case 'delivery': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'reservation': return 'bg-purple-100 text-purple-700 border-purple-200';
      case 'pickup': return 'bg-green-100 text-green-700 border-green-200';
      case 'event': return 'bg-orange-100 text-orange-700 border-orange-200';
    }
  };

  const monthNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const days = getDaysInMonth(currentDate);
  const today = new Date();
  const isToday = (day: number) => day === today.getDate() && currentDate.getMonth() === today.getMonth() && currentDate.getFullYear() === today.getFullYear();

  const filteredEvents = events.filter(e => {
    const matchesType = filterType === 'all' || e.type === filterType;
    const matchesStatus = filterStatus === 'all' || e.status === filterStatus;
    const matchesSearch = e.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (e.customer_name || '').toLowerCase().includes(searchTerm.toLowerCase());
    return matchesType && matchesStatus && matchesSearch;
  }).sort((a, b) => a.event_date.localeCompare(b.event_date));

  const handleEdit = (event: ScheduleEvent) => {
    setEditingEvent(event);
    setShowCreateModal(true);
  };

  const handleDelete = async (eventId: number) => {
    if (!token) {
      console.error('No token available');
      return;
    }
    if (window.confirm('Are you sure you want to delete this event?')) {
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/schedule/${eventId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) {
          fetchEvents(); // Re-fetch events after successful deletion
        } else {
          const data = await response.json();
          alert(data.message || 'Failed to delete event');
        }
      } catch (error) {
        console.error('Delete event error:', error);
        alert('Failed to delete event');
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Schedule & Reservations</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Manage deliveries, reservations, and events</p>
        </div>
        <div className="flex gap-2">
          <div className="flex bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-1">
            <button onClick={() => setViewMode('calendar')} className={`px-3 py-1.5 rounded-lg text-sm font-medium ${viewMode === 'calendar' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400'}`}>Calendar</button>
            <button onClick={() => setViewMode('list')} className={`px-3 py-1.5 rounded-lg text-sm font-medium ${viewMode === 'list' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400'}`}>List</button>
          </div>
          <button onClick={() => setShowCreateModal(true)} className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 text-sm font-medium">
            <Plus className="w-4 h-4" /> New Event
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
            <input type="text" placeholder="Search events..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white" />
          </div>
          <select value={filterType} onChange={(e) => setFilterType(e.target.value as any)} className="px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white">
            <option value="all">All Types</option>
            <option value="delivery">Delivery</option>
            <option value="reservation">Reservation</option>
            <option value="pickup">Pickup</option>
            <option value="event">Event</option>
          </select>
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as any)} className="px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white">
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Calendar View */}
      {viewMode === 'calendar' && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
          <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-700">
            <button onClick={() => navigateMonth('prev')} className="p-2 hover:bg-gray-100 dark:bg-gray-700 rounded-lg"><ChevronLeft className="w-5 h-5" /></button>
            <h2 className="text-lg font-semibold">{monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}</h2>
            <button onClick={() => navigateMonth('next')} className="p-2 hover:bg-gray-100 dark:bg-gray-700 rounded-lg"><ChevronRight className="w-5 h-5" /></button>
          </div>
          <div className="grid grid-cols-7">
            {dayNames.map(day => (
              <div key={day} className="p-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-900 border-b border-gray-100 dark:border-gray-700">{day}</div>
            ))}
            {days.map((day, idx) => {
              if (!day) return <div key={`empty-${idx}`} className="min-h-[100px] bg-gray-50 dark:bg-gray-900/50 border-b border-r border-gray-100 dark:border-gray-700" />;
              const dayEvents = getEventsForDate(day);
              return (
                <div key={day} className={`min-h-[100px] p-2 border-b border-r border-gray-100 dark:border-gray-700 ${isToday(day) ? 'bg-blue-50 dark:bg-blue-900/30/50' : 'hover:bg-gray-50 dark:hover:bg-gray-700 dark:bg-gray-900'}`}>
                  <div className="flex items-center justify-between mb-1">
                    <span className={`text-sm font-medium ${isToday(day) ? 'text-blue-600 dark:text-blue-400' : 'text-gray-700 dark:text-gray-300'}`}>{day}</span>
                    {dayEvents.length > 0 && <span className="text-xs text-gray-400 dark:text-gray-500">{dayEvents.length}</span>}
                  </div>
                  <div className="space-y-1">
                    {dayEvents.slice(0, 2).map(event => (
                      <div key={event.id} className={`px-2 py-1 rounded text-xs font-medium border ${getTypeColor(event.type)} truncate`}>
                        {event.start_time?.substring(0, 5)} {event.title}
                      </div>
                    ))}
                    {dayEvents.length > 2 && <div className="text-xs text-gray-500 dark:text-gray-400 pl-1">+{dayEvents.length - 2} more</div>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* List View */}
      {viewMode === 'list' && (
        <div className="space-y-3">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
            </div>
          ) : (
            <>
              {filteredEvents.map(event => (
                <div key={event.id} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4 hover:shadow-sm transition-shadow">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-4">
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center border ${getTypeColor(event.type)}`}>{getTypeIcon(event.type)}</div>
                      <div>
                        <h3 className="font-semibold text-gray-900 dark:text-white">{event.title}</h3>
                        <div className="flex items-center gap-4 mt-1 text-sm text-gray-500 dark:text-gray-400">
                          <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />{event.event_date}</span>
                          <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{event.start_time?.substring(0, 5)} - {event.end_time?.substring(0, 5)}</span>
                          {event.location && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{event.location}</span>}
                        </div>
                        {event.customer_name && <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Customer: {event.customer_name} {event.customer_phone && `• ${event.customer_phone}`}</p>}
                        {event.products && event.products.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {event.products.map((p: any, i: number) => (
                              <span key={i} className="px-2 py-0.5 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 rounded text-xs">{p.name} x{p.quantity}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border ${
                        event.status === 'confirmed' ? 'bg-green-50 dark:bg-green-900/30 text-green-700 border-green-100' :
                        event.status === 'pending' ? 'bg-yellow-50 dark:bg-yellow-900/30 text-yellow-700 border-yellow-100' :
                        event.status === 'completed' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 border-blue-100' :
                        'bg-red-50 dark:bg-red-900/30 text-red-700 border-red-100'
                      }`}>{getStatusIcon(event.status)}{event.status.charAt(0).toUpperCase() + event.status.slice(1)}</span>
                      <div className="flex gap-1">
                        <button onClick={() => handleEdit(event)} className="p-1.5 text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:bg-blue-900/30 rounded-lg"><Edit className="w-4 h-4" /></button>
                        <button onClick={() => handleDelete(event.id)} className="p-1.5 text-gray-400 dark:text-gray-500 hover:text-red-600 dark:text-red-400 hover:bg-red-50 dark:bg-red-900/30 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              {filteredEvents.length === 0 && (
                <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700">
                  <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500 dark:text-gray-400">No events found</p>
                  <p className="text-gray-400 dark:text-gray-500 text-sm mt-1">Create a new event to get started</p>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Create/Edit Event Modal */}
      {showCreateModal && (
        <CreateEventModal 
          token={token} 
          onClose={() => { setShowCreateModal(false); setEditingEvent(null); }} 
          onSuccess={() => { setShowCreateModal(false); setEditingEvent(null); fetchEvents(); }} 
          initialData={editingEvent}
        />
      )}
    </div>
  );
}

function CreateEventModal({ token, onClose, onSuccess, initialData }: { token: string | null; onClose: () => void; onSuccess: () => void; initialData: ScheduleEvent | null }) {
  const [formData, setFormData] = useState({
    title: '', type: 'delivery' as ScheduleType, status: 'pending' as ScheduleStatus,
    event_date: '', start_time: '', end_time: '', customer_name: '', customer_phone: '',
    customer_email: '', location: '', notes: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialData) {
      setFormData({
        title: initialData.title,
        type: initialData.type,
        status: initialData.status,
        event_date: initialData.event_date,
        start_time: initialData.start_time || '',
        end_time: initialData.end_time || '',
        customer_name: initialData.customer_name || '',
        customer_phone: initialData.customer_phone || '',
        customer_email: initialData.customer_email || '',
        location: initialData.location || '',
        notes: initialData.notes || ''
      });
    } else {
      setFormData({
        title: '', type: 'delivery' as ScheduleType, status: 'pending' as ScheduleStatus,
        event_date: '', start_time: '', end_time: '', customer_name: '', customer_phone: '',
        customer_email: '', location: '', notes: ''
      });
    }
  }, [initialData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const isEditing = !!initialData;
      const url = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/schedule${isEditing ? `/${initialData?.id}` : ''}`;
      const method = isEditing ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(formData)
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || `Failed to ${isEditing ? 'update' : 'create'} event`);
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
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-700 sticky top-0 bg-white dark:bg-gray-800">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{initialData ? 'Edit Event' : 'Create New Event'}</h3>
          <button onClick={onClose} className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:text-gray-400"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && <div className="p-3 bg-red-50 dark:bg-red-900/30 border border-red-200 rounded-lg text-red-600 dark:text-red-400 text-sm">{error}</div>}
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Event Title</label>
              <input type="text" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Type</label>
              <select value={formData.type} onChange={(e) => setFormData({ ...formData, type: e.target.value as ScheduleType })} className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white">
                <option value="delivery">Delivery</option>
                <option value="reservation">Reservation</option>
                <option value="pickup">Pickup</option>
                <option value="event">Event</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Status</label>
              <select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value as ScheduleStatus })} className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white">
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Date</label>
              <input type="date" value={formData.event_date} onChange={(e) => setFormData({ ...formData, event_date: e.target.value })} className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white" required />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Start Time</label>
                <input type="time" value={formData.start_time} onChange={(e) => setFormData({ ...formData, start_time: e.target.value })} className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">End Time</label>
                <input type="time" value={formData.end_time} onChange={(e) => setFormData({ ...formData, end_time: e.target.value })} className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Customer Name</label>
              <input type="text" value={formData.customer_name} onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })} className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Phone</label>
              <input type="tel" value={formData.customer_phone} onChange={(e) => setFormData({ ...formData, customer_phone: e.target.value })} className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white" />
            </div>
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Location</label>
              <input type="text" value={formData.location} onChange={(e) => setFormData({ ...formData, location: e.target.value })} className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white" />
            </div>
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Notes</label>
              <textarea value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white" rows={3} />
            </div>
          </div>
        </form>
        <div className="p-6 border-t border-gray-100 dark:border-gray-700 flex gap-3 sticky bottom-0 bg-white dark:bg-gray-800">
          <button type="button" onClick={onClose} className="flex-1 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 dark:bg-gray-900 text-sm font-medium">Cancel</button>
          <button type="submit" onClick={handleSubmit} disabled={loading} className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium disabled:opacity-50">
            {loading ? (initialData ? 'Updating...' : 'Creating...') : (initialData ? 'Update Event' : 'Create Event')}
          </button>
        </div>
      </div>
    </div>
  );
}