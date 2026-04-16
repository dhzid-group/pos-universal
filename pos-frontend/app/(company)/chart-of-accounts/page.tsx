'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/src/lib/auth-context';
import PermissionGate from '@/src/components/PermissionGate';
import { Book, Plus, Edit, Trash2, RefreshCw, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useToast } from '@/src/hooks/use-toast';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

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
  created_at: string;
  updated_at: string;
}

const ACCOUNT_TYPES: string[] = [
  'Asset',
  'Liability',
  'Equity',
  'Revenue',
  'Expense',
  'Cost of Goods Sold',
  'Other Income',
  'Other Expense',
];

export default function ChartOfAccountsPage() {
  const { user, token } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  
  const [accounts, setAccounts] = useState<ChartOfAccount[]>([]);
  const [filteredAccounts, setFilteredAccounts] = useState<ChartOfAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<ChartOfAccount | null>(null);
  const [formData, setFormData] = useState({
    account_code: '',
    account_name: '',
    account_type: '',
    parent_account_id: '',
    opening_balance: 0,
    opening_balance_type: 'debit' as 'debit' | 'credit',
  });
  const [filters, setFilters] = useState({
    type: '',
    is_active: '',
  });

  const fetchAccounts = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/chart_of_accounts`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `Failed to fetch accounts (${response.status})`);
      }
      
      const data = await response.json();
      if (data.success) {
        setAccounts(data.data);
      } else {
        throw new Error(data.message || 'Failed to fetch accounts');
      }
    } catch (error: unknown) {
      if (error instanceof Error) {
        setError(error.message);
        toast({
          title: 'Error',
          description: error.message,
          variant: 'destructive',
        });
      }
    } finally {
      setLoading(false);
    }
  }, [token, toast]);

  useEffect(() => {
    if (!user) {
      router.push('/login');
      return;
    }
    fetchAccounts();
  }, [user, router, fetchAccounts]);

  useEffect(() => {
    let result = [...accounts];

    if (filters.type) {
      result = result.filter(account => account.account_type === filters.type);
    }

    if (filters.is_active !== '') {
      result = result.filter(account => 
        filters.is_active === 'true' ? account.is_active : !account.is_active
      );
    }

    setFilteredAccounts(result);
  }, [accounts, filters]);

  const resetForm = () => {
    setFormData({
      account_code: '',
      account_name: '',
      account_type: '',
      parent_account_id: '',
      opening_balance: 0,
      opening_balance_type: 'debit',
    });
    setEditingAccount(null);
  };

  const handleDialogClose = (open: boolean) => {
    if (!open) {
      resetForm();
      setIsDialogOpen(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!formData.account_code || !formData.account_name || !formData.account_type) {
      toast({
        title: 'Validation Error',
        description: 'Account code, name, and type are required.',
        variant: 'destructive',
      });
      return;
    }

    try {
      const url = editingAccount 
        ? `${API_URL}/api/chart_of_accounts/${editingAccount.id}` 
        : `${API_URL}/api/chart_of_accounts`;
      const method = editingAccount ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          ...formData,
          parent_account_id: formData.parent_account_id ? parseInt(formData.parent_account_id) : null,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || 'Failed to save account');
      }

      const data = await response.json();
      toast({
        title: data.success ? 'Success' : 'Error',
        description: data.message,
        variant: data.success ? 'default' : 'destructive',
      });

      if (data.success) {
        fetchAccounts();
        handleDialogClose(false);
      }
    } catch (error: unknown) {
      if (error instanceof Error) {
        toast({
          title: 'Error',
          description: error.message,
          variant: 'destructive',
        });
      }
    }
  };

  const handleEdit = (account: ChartOfAccount) => {
    setEditingAccount(account);
    setFormData({
      account_code: account.account_code,
      account_name: account.account_name,
      account_type: account.account_type,
      parent_account_id: account.parent_account_id?.toString() || '',
      opening_balance: account.opening_balance,
      opening_balance_type: account.opening_balance_type,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (accountId: number) => {
    if (!confirm('Are you sure you want to delete this account?')) {
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/chart_of_accounts/${accountId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || 'Failed to delete account');
      }

      const data = await response.json();
      toast({
        title: data.success ? 'Success' : 'Error',
        description: data.message,
        variant: data.success ? 'default' : 'destructive',
      });

      if (data.success) {
        fetchAccounts();
      }
    } catch (error: unknown) {
      if (error instanceof Error) {
        toast({
          title: 'Error',
          description: error.message,
          variant: 'destructive',
        });
      }
    }
  };

  const getActiveParentAccounts = (): ChartOfAccount[] => {
    return accounts
      .filter(account => account.is_active && account.id !== editingAccount?.id)
      .sort((a, b) => a.account_code.localeCompare(b.account_code));
  };

  // Stats calculation
  const stats = {
    total: accounts.length,
    active: accounts.filter(a => a.is_active).length,
    inactive: accounts.filter(a => !a.is_active).length,
    byType: ACCOUNT_TYPES.reduce((acc, type) => {
      acc[type] = accounts.filter(a => a.account_type === type).length;
      return acc;
    }, {} as Record<string, number>),
  };

  return (
    <PermissionGate module="journals" action="view">
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Book className="w-6 h-6 text-teal-600 dark:text-teal-400" />
            Chart of Accounts
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Manage your company's master accounts list</p>
        </div>
        <Button onClick={() => setIsDialogOpen(true)} className="bg-teal-600 hover:bg-teal-700">
          <Plus className="w-4 h-4 mr-2" />
          Add Account
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Total Accounts</p>
              <p className="text-2xl font-bold mt-1 text-gray-900 dark:text-white">{stats.total}</p>
            </div>
            <div className="w-12 h-12 bg-blue-50 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
              <Book className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Active</p>
              <p className="text-2xl font-bold mt-1 text-green-600 dark:text-green-400">{stats.active}</p>
            </div>
            <div className="w-12 h-12 bg-green-50 dark:bg-green-900/30 rounded-xl flex items-center justify-center">
              <RefreshCw className="w-6 h-6 text-green-600 dark:text-green-400" />
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Inactive</p>
              <p className="text-2xl font-bold mt-1 text-gray-600 dark:text-gray-400">{stats.inactive}</p>
            </div>
            <div className="w-12 h-12 bg-gray-50 dark:bg-gray-700 rounded-xl flex items-center justify-center">
              <AlertCircle className="w-6 h-6 text-gray-600 dark:text-gray-400" />
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Account Types</p>
              <p className="text-2xl font-bold mt-1 text-purple-600 dark:text-purple-400">
                {Object.values(stats.byType).filter(v => v > 0).length}
              </p>
            </div>
            <div className="w-12 h-12 bg-purple-50 dark:bg-purple-900/30 rounded-xl flex items-center justify-center">
              <Badge className="w-6 h-6 bg-purple-600" variant="secondary" />
            </div>
          </div>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive" className="bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Filters */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <Label htmlFor="filter-type" className="text-sm text-gray-500 dark:text-gray-400 mb-1 block">Account Type</Label>
            <Select
              value={filters.type || ''}
              onValueChange={(value: string | null) => setFilters({...filters, type: value || ''})}
            >
              <SelectTrigger className="bg-gray-50 dark:bg-gray-700 border-gray-200 dark:border-gray-600">
                <SelectValue placeholder="All types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All types</SelectItem>
                {ACCOUNT_TYPES.map(type => (
                  <SelectItem key={type} value={type}>{type}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="filter-status" className="text-sm text-gray-500 dark:text-gray-400 mb-1 block">Status</Label>
            <Select
              value={filters.is_active || ''}
              onValueChange={(value: string | null) => setFilters({...filters, is_active: value || ''})}
            >
              <SelectTrigger className="bg-gray-50 dark:bg-gray-700 border-gray-200 dark:border-gray-600">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All statuses</SelectItem>
                <SelectItem value="true">Active</SelectItem>
                <SelectItem value="false">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end">
            <Button 
              onClick={() => setFilters({ type: '', is_active: '' })} 
              variant="outline" 
              className="w-full bg-gray-50 dark:bg-gray-700 border-gray-200 dark:border-gray-600"
            >
              Clear Filters
            </Button>
          </div>
        </div>
      </div>

      {/* Accounts List */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-teal-600 mx-auto"></div>
              <p className="mt-3 text-gray-500 dark:text-gray-400 text-sm">Loading accounts...</p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700/50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Account Code</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Account Name</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Type</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Parent</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {filteredAccounts.length > 0 ? filteredAccounts.map(account => (
                  <tr key={account.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-mono font-medium text-gray-900 dark:text-gray-100">
                      {account.account_code}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-gray-100">
                      {account.account_name}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Badge variant="outline" className="bg-gray-50 dark:bg-gray-700 text-gray-600 dark:text-gray-300">
                        {account.account_type}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                      {account.parent_account_name || <span className="text-gray-300 dark:text-gray-600">—</span>}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Badge 
                        variant={account.is_active ? 'default' : 'secondary'}
                        className={account.is_active 
                          ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' 
                          : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400'}
                      >
                        {account.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEdit(account)}
                          className="hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:text-blue-600 dark:hover:text-blue-400"
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDelete(account.id)}
                          className="hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center">
                      <div className="flex flex-col items-center">
                        <Book className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-3" />
                        <p className="text-gray-500 dark:text-gray-400 font-medium">No accounts found</p>
                        <p className="text-gray-400 dark:text-gray-500 text-sm mt-1">
                          {filters.type || filters.is_active ? 'Try adjusting your filters' : 'Add your first account to get started'}
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
        {!loading && filteredAccounts.length > 0 && (
          <div className="px-6 py-3 border-t border-gray-100 dark:border-gray-700">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Showing {filteredAccounts.length} of {accounts.length} accounts
            </p>
          </div>
        )}
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={handleDialogClose}>
        <DialogContent className="max-w-md bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
          <DialogHeader>
            <DialogTitle className="text-gray-900 dark:text-white">
              {editingAccount ? 'Edit Account' : 'Add New Account'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="account_code" className="text-gray-700 dark:text-gray-300">Account Code *</Label>
              <Input
                id="account_code"
                value={formData.account_code}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({...formData, account_code: e.target.value})}
                required
                className="bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 dark:text-gray-300 text-gray-700"
                placeholder="e.g., 1000"
              />
            </div>
            <div>
              <Label htmlFor="account_name" className="text-gray-700 dark:text-gray-300">Account Name *</Label>
              <Input
                id="account_name"
                value={formData.account_name}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({...formData, account_name: e.target.value})}
                required
                className="bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 dark:text-gray-300 text-gray-700"
                placeholder="e.g., Cash"
              />
            </div>
            <div>
              <Label htmlFor="account_type" className="text-gray-700 dark:text-gray-300">Account Type *</Label>
              <Select
                value={formData.account_type}
                onValueChange={(value: string | null) => setFormData({...formData, account_type: value || ''})}
              >
                <SelectTrigger className="bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 dark:text-gray-300 text-gray-700">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {ACCOUNT_TYPES.map(type => (
                    <SelectItem key={type} value={type}>{type}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="parent_account_id" className="text-gray-700 dark:text-gray-300">Parent Account (Optional)</Label>
              <Select
                value={formData.parent_account_id}
                onValueChange={(value: string | null) => setFormData({...formData, parent_account_id: value || ''})}
              >
                <SelectTrigger className="bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 dark:text-gray-300 text-gray-700">
                  <SelectValue placeholder="No parent" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">No parent</SelectItem>
                  {getActiveParentAccounts().map(account => (
                    <SelectItem key={account.id} value={account.id.toString()}>
                      {account.account_code} - {account.account_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="opening_balance" className="text-gray-700 dark:text-gray-300">Opening Balance</Label>
                <Input
                  id="opening_balance"
                  type="number"
                  value={formData.opening_balance}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({...formData, opening_balance: parseFloat(e.target.value) || 0})}
                  className="bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 dark:text-gray-300 text-gray-700"
                />
              </div>
              <div>
                <Label htmlFor="opening_balance_type" className="text-gray-700 dark:text-gray-300">Balance Type</Label>
                <Select
                  value={formData.opening_balance_type}
                  onValueChange={(value: 'debit' | 'credit' | null) => {
                    if (value) {
                      setFormData({...formData, opening_balance_type: value})
                    }
                  }}
                >
                  <SelectTrigger className="bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 dark:text-gray-300 text-gray-700">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="debit">Debit</SelectItem>
                    <SelectItem value="credit">Credit</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex justify-end space-x-2 pt-4">
              <Button type="button" variant="outline" onClick={() => handleDialogClose(false)} className="border-gray-300 dark:border-gray-600 dark:text-gray-300 text-gray-700">
                Cancel
              </Button>
              <Button type="submit" className="bg-teal-600 hover:bg-teal-700">
                {editingAccount ? 'Update' : 'Create'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
    </PermissionGate>
  );
}