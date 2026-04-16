'use client';
// Next.js 16 Client Component marker

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/src/lib/auth-context';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';

interface EmployeeSchedule {
  id: number;
  user_id: number;
  day_of_week: string;
  shift_start: string;
  shift_end: string;
  employee_name: string;
}

interface User {
  id: number;
  full_name: string;
  username: string;
}

const daysOfWeek = [
  { value: 'Monday', label: 'Senin' },
  { value: 'Tuesday', label: 'Selasa' },
  { value: 'Wednesday', label: 'Rabu' },
  { value: 'Thursday', label: 'Kamis' },
  { value: 'Friday', label: 'Jumat' },
  { value: 'Saturday', label: 'Sabtu' },
  { value: 'Sunday', label: 'Minggu' },
];

export default function EmployeeSchedulesPage() {
  const { user, token, isAuthenticated } = useAuth();
  const router = useRouter();
  const [schedules, setSchedules] = useState<EmployeeSchedule[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<EmployeeSchedule | null>(null);
  const [formData, setFormData] = useState({
    user_id: '',
    day_of_week: '',
    shift_start: '',
    shift_end: '',
  });

  useEffect(() => {
    // Cek apakah user login
    if (!user) {
      router.push('/login');
      return;
    }
    
    if (user.company_id) {
      fetchSchedules();
      fetchUsers();
    }
  }, [user, router]);

  const fetchSchedules = async () => {
    try {
      const response = await fetch(`${API_URL}/api/employee-schedules`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setSchedules(data.data);
      } else {
        console.error('Failed to fetch schedules');
      }
    } catch (error) {
      console.error('Error fetching schedules:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const response = await fetch(`${API_URL}/api/users`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setUsers(data.data);
      } else {
        console.error('Failed to fetch users');
      }
    } catch (error) {
      console.error('Error fetching users:', error);
    }
  };

  const handleAddSchedule = () => {
    setEditingSchedule(null);
    setFormData({ user_id: '', day_of_week: '', shift_start: '', shift_end: '' });
    setIsDialogOpen(true);
  };

  const handleEditSchedule = (schedule: EmployeeSchedule) => {
    setEditingSchedule(schedule);
    setFormData({
      user_id: schedule.user_id.toString(),
      day_of_week: schedule.day_of_week,
      shift_start: schedule.shift_start,
      shift_end: schedule.shift_end,
    });
    setIsDialogOpen(true);
  };

  const handleDeleteSchedule = async (id: number) => {
    if (!confirm('Apakah Anda yakin ingin menghapus jadwal ini?')) return;

    try {
      const response = await fetch(`${API_URL}/api/employee-schedules/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (response.ok) {
        fetchSchedules();
      } else {
        console.error('Failed to delete schedule');
      }
    } catch (error) {
      console.error('Error deleting schedule:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.user_id || !formData.day_of_week || !formData.shift_start || !formData.shift_end) {
      alert('Semua field harus diisi');
      return;
    }

    try {
      const url = editingSchedule ? `${API_URL}/api/employee-schedules/${editingSchedule.id}` : `${API_URL}/api/employee-schedules`;
      const method = editingSchedule ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        fetchSchedules();
        setIsDialogOpen(false);
      } else {
        const errorData = await response.json();
        alert(errorData.message || 'Gagal menyimpan jadwal');
      }
    } catch (error) {
      console.error('Error saving schedule:', error);
      alert('Terjadi kesalahan saat menyimpan jadwal');
    }
  };

  const getDayLabel = (dayValue: string) => {
    const day = daysOfWeek.find(d => d.value === dayValue);
    return day ? day.label : dayValue;
  };

  const groupedSchedules = schedules.reduce((acc, schedule) => {
    if (!acc[schedule.day_of_week]) {
      acc[schedule.day_of_week] = [];
    }
    acc[schedule.day_of_week].push(schedule);
    return acc;
  }, {} as Record<string, EmployeeSchedule[]>);

  if (isLoading) {
    return <div className="flex justify-center items-center h-screen">Loading...</div>;
  }

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Pengaturan Jadwal Karyawan</h1>
          <p className="text-muted-foreground mt-2">Kelola jadwal kerja untuk setiap karyawan</p>
        </div>
        <Button onClick={handleAddSchedule}>Tambah Jadwal</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {daysOfWeek.map(day => (
          <Card key={day.value} className="bg-white dark:bg-gray-800">
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-gray-900 dark:text-white">
                {day.label}
                <Badge variant="secondary">
                  {groupedSchedules[day.value]?.length || 0} Karyawan
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {groupedSchedules[day.value] && groupedSchedules[day.value].length > 0 ? (
                <div className="space-y-3">
                  {groupedSchedules[day.value].map(schedule => (
                    <div key={schedule.id} className="flex justify-between items-center p-2 bg-gray-50 dark:bg-gray-700/50 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition-colors">
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">{schedule.employee_name}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                          {format(new Date(`1970-01-01T${schedule.shift_start}`), 'HH:mm')} - {format(new Date(`1970-01-01T${schedule.shift_end}`), 'HH:mm')}
                        </p>
                      </div>
                      <div className="flex space-x-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditSchedule(schedule)}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleDeleteSchedule(schedule.id)}
                        >
                          Hapus
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground text-sm">Tidak ada jadwal</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="bg-white dark:bg-gray-800">
        <CardHeader>
          <CardTitle className="text-gray-900 dark:text-white">Semua Jadwal</CardTitle>
          <CardDescription className="text-gray-500 dark:text-gray-400">Tabel lengkap jadwal karyawan</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Karyawan</TableHead>
                <TableHead>Hari</TableHead>
                <TableHead>Jam Mulai</TableHead>
                <TableHead>Jam Selesai</TableHead>
                <TableHead>Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {schedules.map(schedule => (
                <TableRow key={schedule.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                  <TableCell className="text-gray-900 dark:text-white">{schedule.employee_name}</TableCell>
                  <TableCell className="text-gray-900 dark:text-white">{getDayLabel(schedule.day_of_week)}</TableCell>
                  <TableCell className="text-gray-900 dark:text-white">{format(new Date(`1970-01-01T${schedule.shift_start}`), 'HH:mm')}</TableCell>
                  <TableCell className="text-gray-900 dark:text-white">{format(new Date(`1970-01-01T${schedule.shift_end}`), 'HH:mm')}</TableCell>
                  <TableCell>
                    <div className="flex space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEditSchedule(schedule)}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => handleDeleteSchedule(schedule.id)}
                      >
                        Hapus
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[425px] bg-white dark:bg-gray-800 [&>button]:text-gray-900 [&>button]:dark:text-white [&>button]:hover:bg-gray-100 [&>button]:dark:hover:bg-gray-700">
          <DialogHeader>
            <DialogTitle className="text-gray-900 dark:text-white">{editingSchedule ? 'Edit Jadwal' : 'Tambah Jadwal'}</DialogTitle>
            <DialogDescription className="text-gray-500 dark:text-gray-400">
              {editingSchedule ? 'Perbarui informasi jadwal karyawan.' : 'Buat jadwal baru untuk karyawan.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="user_id" className="text-right text-gray-900 dark:text-white">
                  Karyawan
                </Label>
                <Select
                  value={formData.user_id}
onValueChange={(value: string | null) => setFormData({ ...formData, user_id: value || '' })}
                >
                  <SelectTrigger className="bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-gray-200 dark:border-gray-600">
                    <SelectValue placeholder="Pilih karyawan" />
                  </SelectTrigger>
                  <SelectContent className="bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-gray-200 dark:border-gray-600">
                    {users && users.map(user => (
                      <SelectItem key={user.id} value={user.id.toString()}>
                        {user.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="day_of_week" className="text-right text-gray-900 dark:text-white">
                  Hari
                </Label>
                <Select
                  value={formData.day_of_week}
onValueChange={(value: string | null) => setFormData({ ...formData, day_of_week: value || '' })}
                >
                  <SelectTrigger className="bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-gray-200 dark:border-gray-600">
                    <SelectValue placeholder="Pilih hari" />
                  </SelectTrigger>
                  <SelectContent className="bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-gray-200 dark:border-gray-600">
                    {daysOfWeek.map(day => (
                      <SelectItem key={day.value} value={day.value}>
                        {day.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="shift_start" className="text-right text-gray-900 dark:text-white">
                  Jam Mulai
                </Label>
                <Input
                  id="shift_start"
                  type="time"
                  value={formData.shift_start}
                  onChange={(e) => setFormData({ ...formData, shift_start: e.target.value })}
                  className="bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-gray-200 dark:border-gray-600"
                />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="shift_end" className="text-right text-gray-900 dark:text-white">
                  Jam Selesai
                </Label>
                <Input
                  id="shift_end"
                  type="time"
                  value={formData.shift_end}
                  onChange={(e) => setFormData({ ...formData, shift_end: e.target.value })}
                  className="bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-gray-200 dark:border-gray-600"
                />
              </div>
            </div>
            <DialogFooter className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
              <Button type="submit">{editingSchedule ? 'Simpan Perubahan' : 'Tambah Jadwal'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}