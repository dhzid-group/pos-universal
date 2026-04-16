'use client';

import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../../src/lib/auth-context';
import {
  Search, Eye, Printer, X, Calendar, DollarSign, CreditCard,
  ChevronLeft, ChevronRight, Receipt, User, MapPin, FileText,
  ArrowDown, ArrowUp, Wallet, Smartphone, QrCode, SmartphoneNfc
} from 'lucide-react';
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

interface TransactionItem {
  id: number;
  product_name: string;
  sku: string;
  quantity: number;
  unit_price: number;
  discount_amount: number;
  subtotal: number;
}

interface Transaction {
  id: number;
  transaction_number: string;
  cashier_name: string;
  customer_name: string | null;
  store_name: string;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total_amount: number;
  payment_method: string;
  payment_amount: number;
  change_amount: number;
  status: string;
  notes: string | null;
  created_at: string;
  items?: TransactionItem[];
  // Member fields
  member_id?: number | null;
  member_name?: string | null;
  member_number?: string | null;
  tier?: string | null;
  member_points?: number | null;
}

export default function TransactionsPage() {
  const { user, token } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalTransactions, setTotalTransactions] = useState(0);
  const [dateFilter, setDateFilter] = useState({ start: '', end: '' });
  const [receiptTemplate, setReceiptTemplate] = useState<any>(null);
  const [receiptTemplates, setReceiptTemplates] = useState<any[]>([]);
  const [showReceiptPreview, setShowReceiptPreview] = useState(false);
  const [printLoading, setPrintLoading] = useState(false);
  const [storeInfo, setStoreInfo] = useState<{ name: string; address: string; phone: string } | null>(null);
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchTransactions();
    if (token) fetchStores();
  }, [user, token, page, dateFilter]);

  const fetchStores = async () => {
    try {
      const response = await fetch(`${API_URL}/api/stores`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        if (data.data && data.data.length > 0) {
          const store = data.data[0];
          setStoreInfo({
            name: store.name || '',
            address: store.address || '',
            phone: store.phone || ''
          });
        }
      }
    } catch (error) {
      console.error('Error fetching stores:', error);
    }
  };

  const fetchTransactions = async () => {
    if (!user) return;
    setLoading(true);
    try {
      let url = `${API_URL}/api/transactions?page=${page}&limit=20`;
      if (dateFilter.start) url += `&start_date=${dateFilter.start}`;
      if (dateFilter.end) url += `&end_date=${dateFilter.end}`;

      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.ok) {
        const data = await response.json();
        setTransactions(data.data);
        setTotalTransactions(data.pagination.total);
        setTotalPages(Math.ceil(data.pagination.total / data.pagination.limit));
      }
    } catch (error) {
      console.error('Error fetching transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  const viewTransaction = async (id: number) => {
    try {
      const response = await fetch(`${API_URL}/api/transactions/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.ok) {
        const data = await response.json();
        setSelectedTransaction(data.data);
        setShowDetailModal(true);
        fetchReceiptTemplate();
      }
    } catch (error) {
      console.error('Error fetching transaction details:', error);
    }
  };

  const fetchReceiptTemplate = async () => {
    try {
      const response = await fetch(`${API_URL}/api/receipt-templates`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setReceiptTemplates(data.data || []);
        const template = data.data?.find((t: any) => t.is_default) || data.data?.[0];
        setReceiptTemplate(template);
      }
    } catch (error) {
      console.error('Error fetching receipt template:', error);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleString('id-ID', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getPaymentIcon = (method: string) => {
    switch (method) {
      case 'cash': return <Wallet className="w-4 h-4" />;
      case 'card': return <CreditCard className="w-4 h-4" />;
      case 'qris': return <QrCode className="w-4 h-4" />;
      case 'ewallet': return <Smartphone className="w-4 h-4" />;
      default: return <DollarSign className="w-4 h-4" />;
    }
  };

  const handlePrint = async () => {
    if (!selectedTransaction) return;
    window.print();
  };

  const handlePrintReceipt = async () => {
    if (!selectedTransaction) return;

    const t = selectedTransaction;
    
    // ALWAYS use generateReceiptText with the template
    const templateElements = receiptTemplate?.elements || [];
    
    // Build transaction object with all fields needed by generateReceiptText
    const transactionForPrint = {
      ...selectedTransaction,
      items: selectedTransaction.items || [],
      // Ensure member fields are available
      member_name: t.member_name || '-',
      member_number: t.member_number || '-',
      member_points: t.member_points || 0,
      tier: t.tier || '-',
      customer_name: t.customer_name || '-',
      payment_method: t.payment_method || 'cash'
    };
    
    console.log('=== handlePrintReceipt Debug ===');
    console.log('templateElements count:', templateElements.length);
    console.log('transactionForPrint:', JSON.stringify(transactionForPrint, null, 2));
    console.log('storeInfo:', storeInfo);
    console.log('================================');

    // Generate ESC/POS text for RawBT
    const { generateReceiptText, smartPrintReceipt } = await import('../../../src/lib/rawbtPrint');
    const { browserPrintReceipt } = await import('../../../src/lib/bluetoothAlternativePrint');

    const customText = generateReceiptText(templateElements, transactionForPrint, storeInfo);

    console.log('=== Generated Receipt Text ===');
    console.log('Text length:', customText.length);
    console.log('First 500 chars:', customText.substring(0, 500));
    console.log('==============================');

    const receiptData: any = {
      storeName: storeInfo?.name || t.store_name,
      address: storeInfo?.address || '',
      phone: storeInfo?.phone || '',
      transactionNumber: t.transaction_number,
      cashier: t.cashier_name,
      date: formatDate(t.created_at),
      items: (t.items || []).map(item => ({
        name: item.product_name,
        qty: item.quantity,
        price: item.unit_price,
        total: item.subtotal
      })),
      subtotal: t.subtotal,
      discount: t.discount_amount,
      tax: t.tax_amount,
      total: t.total_amount,
      payment: t.payment_amount,
      change: t.change_amount,
      customText, // IMPORTANT: Pass customText to RawBT
      // Pass member data too
      member_name: t.member_name,
      member_number: t.member_number,
      member_points: t.member_points,
      tier: t.tier
    };

    setPrintLoading(true);

    try {
      const success = await smartPrintReceipt(receiptData, {
        forceRawBT: true, // FORCE use RawBT on Android
        elements: templateElements,
        transaction: transactionForPrint,
        storeInfo,
        onRawBTFail: () => {
          console.log('RawBT failed, falling back to browser print');
        },
        browserPrintFallback: async (data: any) => {
          return browserPrintReceipt({ ...data, elements: templateElements });
        }
      });

      if (!success) {
        alert('Gagal mencetak. Pastikan printer terhubung dan coba lagi.');
      }
    } catch (error) {
      console.error('Print error:', error);
      try {
        const { browserPrintReceipt } = await import('../../../src/lib/bluetoothAlternativePrint');
        await browserPrintReceipt({ ...receiptData, elements: templateElements });
      } catch (fallbackError) {
        console.error('Fallback print error:', fallbackError);
        alert('Gagal mencetak. Pastikan printer terhubung dan coba lagi.');
      }
    } finally {
      setPrintLoading(false);
    }
  };

  const handlePrintRawBT = async () => {
    if (!selectedTransaction) return;

    setPrintLoading(true);

    try {
      const { isAndroid, printViaRawBT, printViaRawBTIntent, generateReceiptText } = await import('../../../src/lib/rawbtPrint');

      const transactionWithItems = {
        ...selectedTransaction,
        items: selectedTransaction.items || []
      };

      if (receiptTemplate?.elements && Array.isArray(receiptTemplate.elements)) {
        console.log('=== DEBUG: Template Elements ===');
        receiptTemplate.elements.forEach((el: any, idx: number) => {
          console.log(`Element ${idx}:`, JSON.stringify(el));
        });
      } else {
        console.log('No template elements found, using default');
      }

      // Get backend-rendered text for consistency with browser print
      let customText = generateReceiptText(
        receiptTemplate?.elements || [],
        transactionWithItems,
        storeInfo
      );
      try {
        const renderResponse = await fetch(`${API_URL}/api/receipt-templates/render/${selectedTransaction.id}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ template_id: receiptTemplate?.id || null })
        });
        if (renderResponse.ok) {
          const renderData = await renderResponse.json();
          customText = renderData.data?.receipt_text || '';
          console.log('Using backend-rendered text for direct RawBT print');
        }
      } catch (renderError) {
        console.log('Failed to get backend-rendered receipt, using default');
      }

      const receiptData: any = {
        storeName: storeInfo?.name || selectedTransaction.store_name,
        address: storeInfo?.address || '',
        phone: storeInfo?.phone || '',
        transactionNumber: selectedTransaction.transaction_number,
        cashier: selectedTransaction.cashier_name,
        date: formatDate(selectedTransaction.created_at),
        items: (selectedTransaction.items || []).map(item => ({
          name: item.product_name,
          qty: item.quantity,
          price: item.unit_price,
          total: item.subtotal
        })),
        subtotal: selectedTransaction.subtotal,
        discount: selectedTransaction.discount_amount,
        tax: selectedTransaction.tax_amount,
        total: selectedTransaction.total_amount,
        payment: selectedTransaction.payment_amount,
        change: selectedTransaction.change_amount,
        customer_name: selectedTransaction.customer_name,
        member_name: selectedTransaction.member_name,
        member_number: selectedTransaction.member_number,
        tier: selectedTransaction.tier,
        member_points: selectedTransaction.member_points,
      };

      if (customText) {
        receiptData.customText = customText;
      }

      if (isAndroid()) {
        // Try direct URL scheme first
        let success = await printViaRawBT(receiptData);
        if (!success) {
          // Fallback to Intent method (no args needed)
          success = await printViaRawBTIntent();
        }

        if (!success) {
          alert('Gagal membuka aplikasi RawBT. Pastikan aplikasi sudah terinstall.');
        }
      } else {
        alert('RawBT hanya tersedia untuk perangkat Android. Gunakan tombol Print Browser untuk mencetak.');
      }
    } catch (error) {
      console.error('RawBT print error:', error);
      alert('Terjadi kesalahan saat mencetak dengan RawBT.');
    } finally {
      setPrintLoading(false);
    }
  };

  const renderReceiptElements = (elements: any[], t: any) => {
    const storeAddress = storeInfo?.address || '';
    const storePhone = storeInfo?.phone || '';
    
    return elements.map((el: any, idx: number) => {
      switch (el.type) {
        case 'text': {
          const formatAmt = (val: number) => `Rp ${new Intl.NumberFormat('id-ID').format(val)}`;
          let content = (el.content || '')
            .replace(/\{\{company_name\}\}/g, storeInfo?.name || t.store_name || '')
            .replace(/\{\{company_address\}\}/g, storeAddress)
            .replace(/\{\{company_phone\}\}/g, storePhone)
            .replace(/\{\{store_name\}\}/g, storeInfo?.name || t.store_name || '')
            .replace(/\{\{store_address\}\}/g, storeAddress)
            .replace(/\{\{store_phone\}\}/g, storePhone)
            .replace(/\{\{transaction_number\}\}/g, t.transaction_number || '')
            .replace(/\{\{cashier_name\}\}/g, t.cashier_name || '')
            .replace(/\{\{customer_name\}\}/g, t.customer_name || '-')
            .replace(/\{\{member_name\}\}/g, t.member_name || t.customer_name || '-')
            .replace(/\{\{member_number\}\}/g, t.member_number || '-')
            .replace(/\{\{member_tier\}\}/g, t.tier || '-')
            .replace(/\{\{member_points\}\}/g, t.member_points || '-')
            .replace(/\{\{date\}\}/g, formatDate(t.created_at))
            .replace(/\{\{total\}\}/g, formatAmt(t.total_amount))
            .replace(/\{\{total_amount\}\}/g, formatAmt(t.total_amount))
            // Legacy replacements
            .replace(/NAMA TOKO/g, storeInfo?.name || t.store_name)
            .replace(/Jl\. Contoh No\. 123, Jakarta/g, storeAddress)
            .replace(/Telp: 021-12345678/g, storePhone ? `Telp: ${storePhone}` : '');
          return <p key={idx} className={`${el.align === 'center' ? 'text-center' : el.align === 'right' ? 'text-right' : 'text-left'} text-gray-900 dark:text-white`} style={{ fontWeight: el.bold ? 'bold' : 'normal', fontSize: el.size === 'lg' ? '14px' : el.size === 'xs' ? '8px' : '10px', marginBottom: `${(el.marginBottom || 0) * 2}px` }}>{content}</p>;
        }
        case 'line':
          return <hr key={idx} className="border-t border-dashed border-gray-400 dark:border-gray-500" style={{ margin: `${(el.marginBottom || 0) * 2}px 0` }} />;
        case 'spacer':
          return <div key={idx} style={{ height: `${((el.marginTop || 0) + (el.marginBottom || 0)) * 2}px` }} />;
        case 'row': {
          const formatAmt = (val: number) => `Rp ${new Intl.NumberFormat('id-ID').format(val)}`;
          let label = el.label || '';
          let value = el.value || '';
          // Replace all {{placeholder}} format consistently
          label = label
            .replace(/\{\{transaction_number\}\}/g, t.transaction_number || '')
            .replace(/\{\{cashier_name\}\}/g, t.cashier_name || '')
            .replace(/\{\{customer_name\}\}/g, t.customer_name || '-')
            .replace(/\{\{member_name\}\}/g, t.member_name || t.customer_name || '-')
            .replace(/\{\{member_number\}\}/g, t.member_number || '-')
            .replace(/\{\{member_tier\}\}/g, t.tier || '-')
            .replace(/\{\{member_points\}\}/g, t.member_points || '-')
            .replace(/\{\{date\}\}/g, formatDate(t.created_at))
            .replace(/\{\{store_name\}\}/g, storeInfo?.name || t.store_name || '')
            // Legacy replacements (backward compat)
            .replace(/No\. Transaksi/g, 'No')
            .replace(/Tanggal/g, 'Date')
            .replace(/Kasir/g, 'Cashier');
          value = value
            .replace(/\{\{transaction_number\}\}/g, t.transaction_number || '')
            .replace(/\{\{cashier_name\}\}/g, t.cashier_name || '')
            .replace(/\{\{customer_name\}\}/g, t.customer_name || '-')
            .replace(/\{\{member_name\}\}/g, t.member_name || t.customer_name || '-')
            .replace(/\{\{member_number\}\}/g, t.member_number || '-')
            .replace(/\{\{member_tier\}\}/g, t.tier || '-')
            .replace(/\{\{member_points\}\}/g, t.member_points || '-')
            .replace(/\{\{date\}\}/g, formatDate(t.created_at))
            .replace(/\{\{store_name\}\}/g, storeInfo?.name || t.store_name || '')
            .replace(/\{\{subtotal\}\}/g, formatAmt(t.subtotal || 0))
            .replace(/\{\{discount\}\}/g, formatAmt(t.discount_amount || 0))
            .replace(/\{\{tax\}\}/g, formatAmt(t.tax_amount || 0))
            .replace(/\{\{total\}\}/g, formatAmt(t.total_amount || 0))
            .replace(/\{\{total_amount\}\}/g, formatAmt(t.total_amount || 0))
            .replace(/\{\{payment_amount\}\}/g, formatAmt(t.payment_amount || 0))
            .replace(/\{\{change\}\}/g, formatAmt(t.change_amount || 0))
            // Legacy replacements (backward compat)
            .replace(/TRX-20240101-001/g, t.transaction_number)
            .replace(/01\/01\/2024 14:30/g, formatDate(t.created_at))
            .replace(/John Doe/g, t.cashier_name || '');
          const separator = el.separator || ' : ';
          return (
            <div key={idx} className="flex justify-between text-gray-900 dark:text-white" style={{ marginBottom: `${(el.marginBottom || 0) * 2}px` }}>
              <span style={{ fontWeight: el.labelBold ? 'bold' : 'normal' }} className="text-gray-700 dark:text-gray-300">{label}{separator}</span>
              <span style={{ fontWeight: el.valueBold ? 'bold' : 'normal' }}>{value}</span>
            </div>
          );
        }
        case 'items-header':
          return (
            <div key={idx} className="flex justify-between font-bold border-b border-gray-300 dark:border-gray-600 pb-1 text-gray-900 dark:text-white" style={{ marginBottom: `${(el.marginBottom || 0) * 2}px` }}>
              <span>{el.label}</span>
              <span>{el.value}</span>
            </div>
          );
        case 'total': {
          const formatAmt = (val: number) => `Rp ${new Intl.NumberFormat('id-ID').format(val)}`;
          let label = el.label || 'TOTAL';
          let value = el.value || formatCurrency(t.total_amount);
          // Replace placeholders in label and value
          label = label
            .replace(/\{\{total\}\}/g, formatAmt(t.total_amount))
            .replace(/\{\{total_amount\}\}/g, formatAmt(t.total_amount));
          value = value
            .replace(/\{\{total\}\}/g, formatAmt(t.total_amount))
            .replace(/\{\{total_amount\}\}/g, formatAmt(t.total_amount));
          return (
            <div key={idx} className="flex justify-between font-bold border-t border-dashed border-gray-300 dark:border-gray-600 pt-1 text-gray-900 dark:text-white" style={{ marginTop: `${(el.marginTop || 0) * 2}px`, marginBottom: `${(el.marginBottom || 0) * 2}px` }}>
              <span>{label}</span>
              <span>{value}</span>
            </div>
          );
        }
        default:
          return null;
      }
    });
  };

  // const generateReceiptText = (template?: any) => {
  //   if (!selectedTransaction) return '';
  //   const t = selectedTransaction;
  //   const formatAmt = (val: number) => `Rp ${new Intl.NumberFormat('id-ID').format(val)}`;
    
  //   if (!template || !template.elements || template.elements.length === 0) {
  //     let text = '================================\n';
  //     text += '         POINT OF SALE\n';
  //     text += '================================\n';
  //     text += `No: ${t.transaction_number}\n`;
  //     text += `Date: ${formatDate(t.created_at)}\n`;
  //     text += `Cashier: ${t.cashier_name}\n`;
  //     text += `Store: ${t.store_name}\n`;
  //     text += '--------------------------------\n';
  //     if (t.items) {
  //       t.items.forEach((item) => {
  //         text += `${item.product_name}\n`;
  //         text += `  ${item.quantity} x ${formatCurrency(item.unit_price)} = ${formatCurrency(item.subtotal)}\n`;
  //       });
  //     }
  //     text += '--------------------------------\n';
  //     text += `Subtotal: ${formatCurrency(t.subtotal)}\n`;
  //     if (t.discount_amount > 0) text += `Discount: -${formatCurrency(t.discount_amount)}\n`;
  //     if (t.tax_amount > 0) text += `Tax: ${formatCurrency(t.tax_amount)}\n`;
  //     text += `TOTAL: ${formatCurrency(t.total_amount)}\n`;
  //     text += '--------------------------------\n';
  //     text += `Payment: ${t.payment_method.toUpperCase()}\n`;
  //     text += `Paid: ${formatCurrency(t.payment_amount)}\n`;
  //     text += `Change: ${formatCurrency(t.change_amount)}\n`;
  //     text += '================================\n';
  //     text += '    Thank you for your purchase!\n';
  //     text += '================================\n';
  //     return text;
  //   }

  //   let text = '';
  //   const storeAddress = storeInfo?.address || '';
  //   const storePhone = storeInfo?.phone || '';
  //   const storeName = storeInfo?.name || t.store_name || '';
  //   const items = t.items || [];
    
  //   for (const el of template.elements) {
  //     switch (el.type) {
  //       case 'text': {
  //         let content = (el.content || '')
  //           .replace(/\{\{company_name\}\}/g, storeName)
  //           .replace(/\{\{company_address\}\}/g, storeAddress)
  //           .replace(/\{\{company_phone\}\}/g, storePhone)
  //           .replace(/\{\{store_name\}\}/g, storeName)
  //           .replace(/\{\{store_address\}\}/g, storeAddress)
  //           .replace(/\{\{store_phone\}\}/g, storePhone)
  //           .replace(/\{\{transaction_number\}\}/g, t.transaction_number || '')
  //           .replace(/\{\{cashier_name\}\}/g, t.cashier_name || '')
  //           .replace(/\{\{customer_name\}\}/g, t.customer_name || '-')
  //           .replace(/\{\{date\}\}/g, formatDate(t.created_at))
  //           .replace(/\{\{total_amount\}\}/g, formatAmt(t.total_amount))
  //           // Legacy replacements
  //           .replace(/NAMA TOKO/g, storeName)
  //           .replace(/Jl\. Contoh No\. 123, Jakarta/g, storeAddress)
  //           .replace(/Telp: 021-12345678/g, storePhone ? `Telp: ${storePhone}` : '');
  //         text += content + '\n';
  //         break;
  //       }
  //       case 'line':
  //         text += '================================\n';
  //         break;
  //       case 'spacer': {
  //         const spacerLines = Math.max((el.marginTop || 0) + (el.marginBottom || 0), 1);
  //         for (let i = 0; i < spacerLines; i++) {
  //           text += '\n';
  //         }
  //         break;
  //       }
  //       case 'row': {
  //         let label = el.label || '';
  //         let value = el.value || '';
  //         // Replace all {{placeholder}} format
  //         label = label
  //           .replace(/\{\{transaction_number\}\}/g, t.transaction_number || '')
  //           .replace(/\{\{cashier_name\}\}/g, t.cashier_name || '')
  //           .replace(/\{\{customer_name\}\}/g, t.customer_name || '-')
  //           .replace(/\{\{member_name\}\}/g, t.member_name || t.customer_name || '-')
  //           .replace(/\{\{member_number\}\}/g, t.member_number || '-')
  //           .replace(/\{\{member_tier\}\}/g, t.tier || '-')
  //           .replace(/\{\{date\}\}/g, formatDate(t.created_at))
  //           .replace(/\{\{store_name\}\}/g, storeName)
  //           // Legacy replacements
  //           .replace(/No\. Transaksi/g, t.transaction_number)
  //           .replace(/Tanggal/g, formatDate(t.created_at))
  //           .replace(/Kasir/g, t.cashier_name || '');
  //         value = value
  //           .replace(/\{\{transaction_number\}\}/g, t.transaction_number || '')
  //           .replace(/\{\{cashier_name\}\}/g, t.cashier_name || '')
  //           .replace(/\{\{customer_name\}\}/g, t.customer_name || '-')
  //           .replace(/\{\{member_name\}\}/g, t.member_name || t.customer_name || '-')
  //           .replace(/\{\{member_number\}\}/g, t.member_number || '-')
  //           .replace(/\{\{member_tier\}\}/g, t.tier || '-')
  //           .replace(/\{\{date\}\}/g, formatDate(t.created_at))
  //           .replace(/\{\{store_name\}\}/g, storeName)
  //           .replace(/\{\{subtotal\}\}/g, formatAmt(t.subtotal || 0))
  //           .replace(/\{\{discount\}\}/g, formatAmt(t.discount_amount || 0))
  //           .replace(/\{\{tax\}\}/g, formatAmt(t.tax_amount || 0))
  //           .replace(/\{\{total\}\}/g, formatAmt(t.total_amount || 0))
  //           .replace(/\{\{total_amount\}\}/g, formatAmt(t.total_amount || 0))
  //           .replace(/\{\{payment_amount\}\}/g, formatAmt(t.payment_amount || 0))
  //           .replace(/\{\{change\}\}/g, formatAmt(t.change_amount || 0))
  //           // Legacy replacements
  //           .replace(/TRX-20240101-001/g, t.transaction_number)
  //           .replace(/01\/01\/2024 14:30/g, formatDate(t.created_at))
  //           .replace(/John Doe/g, t.cashier_name || '');
  //         const sep = el.separator || ' : ';
  //         text += `${label}${sep}${value}\n`;
  //         break;
  //       }
  //       case 'items-header': {
  //         const headerLabel = (el.label || 'Item').padEnd(24);
  //         const headerValue = (el.value || 'Harga').padStart(8);
  //         text += headerLabel + headerValue + '\n';
  //         // Render items after header
  //         for (const item of items) {
  //           const itemName = (item.product_name || '').substring(0, 24).padEnd(24);
  //           const qtyPrice = `${item.quantity}x Rp ${new Intl.NumberFormat('id-ID').format(item.unit_price || 0)}`.padStart(8);
  //           text += itemName + qtyPrice + '\n';
  //           const itemSubtotal = item.subtotal !== undefined ? item.subtotal : (item.unit_price || 0) * (item.quantity || 1);
  //           const itemTotal = `  Rp ${new Intl.NumberFormat('id-ID').format(itemSubtotal)}`;
  //           text += itemTotal.padStart(32) + '\n';
  //         }
  //         break;
  //       }
  //       case 'total': {
  //         let totalLabel = el.label || 'TOTAL';
  //         let totalValue = el.value || formatAmt(t.total_amount);
  //         // Replace placeholders
  //         totalLabel = totalLabel
  //           .replace(/\{\{total\}\}/g, formatAmt(t.total_amount))
  //           .replace(/\{\{total_amount\}\}/g, formatAmt(t.total_amount));
  //         totalValue = totalValue
  //           .replace(/\{\{total\}\}/g, formatAmt(t.total_amount))
  //           .replace(/\{\{total_amount\}\}/g, formatAmt(t.total_amount));
  //         text += `${totalLabel.padEnd(24)}${totalValue.padStart(8)}\n`;
  //         // Add payment info
  //         if (t.payment_amount) {
  //           const payLabel = 'Bayar'.padEnd(24);
  //           const payAmount = formatAmt(t.payment_amount).padStart(8);
  //           text += `${payLabel}${payAmount}\n`;
  //         }
  //         if (t.change_amount !== undefined) {
  //           const changeLabel = 'Kembali'.padEnd(24);
  //           const changeAmount = formatAmt(t.change_amount).padStart(8);
  //           text += `${changeLabel}${changeAmount}\n`;
  //         }
  //         break;
  //       }
  //       default:
  //         break;
  //     }
  //   }
  //   text += '\n    *** Terima Kasih ***\n';
  //   text += '\n\n\n\n\n';
  //   return text;
  // };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Transactions</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">View and manage all transactions</p>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search by transaction number..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-white"
            />
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-gray-400" />
            <input
              type="date"
              value={dateFilter.start}
              onChange={(e) => { setDateFilter({ ...dateFilter, start: e.target.value }); setPage(1); }}
              className="px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-white"
            />
            <span className="text-gray-400">-</span>
            <input
              type="date"
              value={dateFilter.end}
              onChange={(e) => { setDateFilter({ ...dateFilter, end: e.target.value }); setPage(1); }}
              className="px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-white"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
          <p className="text-sm text-gray-500 dark:text-gray-400">Total Transactions</p>
          <p className="text-2xl font-bold mt-1 text-gray-900 dark:text-white">{totalTransactions}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
          <p className="text-sm text-gray-500 dark:text-gray-400">Total Revenue</p>
          <p className="text-2xl font-bold mt-1 text-green-600 dark:text-green-400">
            {formatCurrency(transactions.reduce((sum, t) => sum + t.total_amount, 0))}
          </p>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
          <p className="text-sm text-gray-500 dark:text-gray-400">Completed</p>
          <p className="text-2xl font-bold mt-1 text-blue-600 dark:text-blue-400">
            {transactions.filter(t => t.status === 'completed').length}
          </p>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
          <p className="text-sm text-gray-500 dark:text-gray-400">Cancelled</p>
          <p className="text-2xl font-bold mt-1 text-red-600 dark:text-red-400">
            {transactions.filter(t => t.status === 'cancelled').length}
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-3 text-gray-500 dark:text-gray-400 text-sm">Loading transactions...</p>
            </div>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-700/50">
                  <tr>
                    <th className="text-left p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Transaction No</th>
                    <th className="text-left p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Date</th>
                    <th className="text-left p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Cashier</th>
                    <th className="text-left p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Store</th>
                    <th className="text-right p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Total</th>
                    <th className="text-center p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Payment</th>
                    <th className="text-center p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                    <th className="text-center p-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {transactions.map((t) => (
                    <tr key={t.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                      <td className="p-4">
                        <span className="font-mono text-sm font-medium text-gray-900 dark:text-white">{t.transaction_number}</span>
                      </td>
                      <td className="p-4 text-sm text-gray-500 dark:text-gray-400">{formatDate(t.created_at)}</td>
                      <td className="p-4 text-sm text-gray-600 dark:text-gray-300">{t.cashier_name}</td>
                      <td className="p-4 text-sm text-gray-600 dark:text-gray-300">{t.store_name}</td>
                      <td className="p-4 text-sm text-right font-semibold text-gray-900 dark:text-white">{formatCurrency(t.total_amount)}</td>
                      <td className="p-4 text-center">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-lg text-xs font-medium capitalize">
                          {getPaymentIcon(t.payment_method)}
                          {t.payment_method}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                          t.status === 'completed'
                            ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 border-green-100 dark:border-green-800'
                            : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border-red-100 dark:border-red-800'
                        }`}>
                          {t.status === 'completed' ? '✓' : '✗'} {t.status}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <button
                          onClick={() => viewTransaction(t.id)}
                          className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {transactions.length === 0 && (
                    <tr>
                      <td colSpan={8} className="p-12 text-center">
                        <div className="flex flex-col items-center">
                          <FileText className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-3" />
                          <p className="text-gray-500 dark:text-gray-400 font-medium">No transactions found</p>
                          <p className="text-gray-400 dark:text-gray-500 text-sm mt-1">Try adjusting your filters</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between p-4 border-t border-gray-100 dark:border-gray-700">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Showing {((page - 1) * 20) + 1} to {Math.min(page * 20, totalTransactions)} of {totalTransactions} transactions
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="p-2 rounded-lg border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-3 py-1 text-sm font-medium text-gray-700 dark:text-gray-300">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="p-2 rounded-lg border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {showDetailModal && selectedTransaction && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 mb-0 h-screen">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-700 shrink-0">
              <div className="flex items-center gap-3 ">
                <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
                  <Receipt className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Transaction Details</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 font-mono">{selectedTransaction.transaction_number}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {receiptTemplates.length > 0 && (
                  <select
                    value={receiptTemplate?.id || ''}
                    onChange={(e) => {
                      const tmpl = receiptTemplates.find((t: any) => t.id === parseInt(e.target.value));
                      setReceiptTemplate(tmpl);
                    }}
                    className="px-3 py-2 text-sm bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white"
                  >
                    {receiptTemplates.map((t: any) => (
                      <option key={t.id} value={t.id}>{t.name || 'Template Tanpa Nama'}{t.is_default ? ' (Default)' : ''}</option>
                    ))}
                  </select>
                )}
                <button
                  onClick={() => setShowReceiptPreview(true)}
                  className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                  title="Preview Receipt"
                >
                  <Eye className="w-5 h-5" />
                </button>
                <button
                  onClick={handlePrint}
                  className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/20 rounded-lg transition-colors"
                  title="Print via Browser"
                >
                  <Printer className="w-5 h-5" />
                </button>
                <button
                  onClick={handlePrintReceipt}
                  disabled={printLoading}
                  className="p-2 text-gray-400 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-lg transition-colors disabled:opacity-50"
                  title="Smart Print (Desktop: Browser Print, Mobile: RawBT)"
                >
                  {printLoading ? (
                    <div className="w-5 h-5 border-2 border-gray-400 border-t-green-600 rounded-full animate-spin" />
                  ) : (
                    // <Printer className="w-5 h-5" />?
                    <SmartphoneNfc className="w-5 h-5" />
                  )}
                </button>
                {/* <button
                  onClick={handlePrintRawBT}
                  disabled={printLoading}
                  className="p-2 text-gray-400 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/20 rounded-lg transition-colors disabled:opacity-50"
                  title="Print via RawBT App (Android only)"
                >
                  {printLoading ? (
                    <div className="w-5 h-5 border-2 border-gray-400 border-t-purple-600 rounded-full animate-spin" />
                  ) : (
                    <SmartphoneNfc className="w-5 h-5" />
                  )}
                </button> */}
                <button
                  onClick={() => setShowDetailModal(false)}
                  className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-auto flex-1 max-h-72 lg:max-h-80 xl:max-h-96 2xl:max-h-full">
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="space-y-3">
                  <div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Date & Time</p>
                    <p className="text-sm font-medium text-gray-900 dark:text-white">{formatDate(selectedTransaction.created_at)}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Cashier</p>
                    <p className="text-sm font-medium text-gray-900 dark:text-white flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5" />
                      {selectedTransaction.cashier_name}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Store</p>
                    <p className="text-sm font-medium text-gray-900 dark:text-white flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      {selectedTransaction.store_name}
                    </p>
                  </div>
                </div>
                <div className="space-y-3">
                  <div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Payment Method</p>
                    <p className="text-sm font-medium text-gray-900 dark:text-white capitalize flex items-center gap-1.5">
                      {getPaymentIcon(selectedTransaction.payment_method)}
                      {selectedTransaction.payment_method}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Amount Paid</p>
                    <p className="text-sm font-medium text-gray-900 dark:text-white">{formatCurrency(selectedTransaction.payment_amount)}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Change</p>
                    <p className="text-sm font-medium text-green-600 dark:text-green-400">{formatCurrency(selectedTransaction.change_amount)}</p>
                  </div>
                </div>
              </div>

              <div className="mb-6">
                <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Items Purchased</h4>
                <div className="bg-gray-50 dark:bg-gray-700/50 rounded-xl overflow-hidden">
                  <table className="w-full">
                    <thead className="bg-gray-100 dark:bg-gray-700">
                      <tr>
                        <th className="text-left p-3 text-xs font-medium text-gray-500 dark:text-gray-400">Product</th>
                        <th className="text-center p-3 text-xs font-medium text-gray-500 dark:text-gray-400">Qty</th>
                        <th className="text-right p-3 text-xs font-medium text-gray-500 dark:text-gray-400">Price</th>
                        <th className="text-right p-3 text-xs font-medium text-gray-500 dark:text-gray-400">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-600">
                      {selectedTransaction.items?.map((item) => (
                        <tr key={item.id} className="bg-white dark:bg-gray-800">
                          <td className="p-3 text-sm text-gray-900 dark:text-white">{item.product_name}</td>
                          <td className="p-3 text-sm text-center text-gray-600 dark:text-gray-300">{item.quantity}</td>
                          <td className="p-3 text-sm text-right text-gray-600 dark:text-gray-300">{formatCurrency(item.unit_price)}</td>
                          <td className="p-3 text-sm text-right font-medium text-gray-900 dark:text-white">{formatCurrency(item.subtotal)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-gray-50 dark:bg-gray-700/50 rounded-xl p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500 dark:text-gray-400">Subtotal</span>
                  <span className="font-medium text-gray-900 dark:text-white">{formatCurrency(selectedTransaction.subtotal)}</span>
                </div>
                {selectedTransaction.discount_amount > 0 && (
                  <div className="flex justify-between text-sm text-green-600 dark:text-green-400">
                    <span>Discount</span>
                    <span>-{formatCurrency(selectedTransaction.discount_amount)}</span>
                  </div>
                )}
                {selectedTransaction.tax_amount > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500 dark:text-gray-400">Tax</span>
                    <span className="font-medium text-gray-900 dark:text-white">{formatCurrency(selectedTransaction.tax_amount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-lg font-bold pt-2 border-t border-gray-200 dark:border-gray-600">
                  <span className="text-gray-900 dark:text-white">Total</span>
                  <span className="text-blue-600 dark:text-blue-400">{formatCurrency(selectedTransaction.total_amount)}</span>
                </div>
              </div>

              {selectedTransaction.notes && (
                <div className="mt-4 p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-100 dark:border-yellow-800">
                  <p className="text-sm text-yellow-700 dark:text-yellow-400">
                    <span className="font-medium">Notes:</span> {selectedTransaction.notes}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showReceiptPreview && selectedTransaction && receiptTemplate && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-700">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Preview Nota</h3>
              <button onClick={() => setShowReceiptPreview(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 bg-gray-100 dark:bg-gray-900 flex justify-center overflow-auto max-h-[60vh]">
              <div className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-lg" style={{ 
                width: receiptTemplate.paper_width === 58 ? '220px' : '300px', 
                padding: '12px', 
                fontFamily: '"Courier New", Courier, monospace', 
                fontSize: '10px' 
              }}>
                {renderReceiptElements(receiptTemplate.elements, selectedTransaction)}
              </div>
            </div>
            <div className="p-4 border-t border-gray-100 dark:border-gray-700 flex justify-end gap-2">
              <button onClick={() => setShowReceiptPreview(false)} className="px-4 py-2 border border-gray-200 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 text-sm">Tutup</button>
              <button onClick={() => { setShowReceiptPreview(false); handlePrint(); }} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm">
                <Printer className="w-4 h-4" /> Print
              </button>
            </div>
          </div>
        </div>
      )}

      <div ref={printRef} className="hidden print:block">
        {selectedTransaction && receiptTemplate && receiptTemplate.elements && receiptTemplate.elements.length > 0 ? (
          <div className="p-3 max-w-[80mm]" style={{ fontFamily: '"Courier New", Courier, monospace', fontSize: '10px' }}>
            {renderReceiptElements(receiptTemplate.elements, selectedTransaction)}
          </div>
        ) : selectedTransaction && (
          <div className="p-4 max-w-[80mm]">
            <div className="text-center mb-4">
              <h2 className="text-lg font-bold">POINT OF SALE</h2>
              <p className="text-sm">{selectedTransaction.store_name}</p>
            </div>
            <div className="text-sm mb-2">
              <p>No: {selectedTransaction.transaction_number}</p>
              <p>Date: {formatDate(selectedTransaction.created_at)}</p>
              <p>Cashier: {selectedTransaction.cashier_name}</p>
            </div>
            <hr className="my-2" />
            {selectedTransaction.items?.map((item: any) => (
              <div key={item.id} className="text-sm mb-1">
                <p>{item.product_name}</p>
                <p>{item.quantity} x {formatCurrency(item.unit_price)} = {formatCurrency(item.subtotal)}</p>
              </div>
            ))}
            <hr className="my-2" />
            <div className="text-sm">
              <p>Subtotal: {formatCurrency(selectedTransaction.subtotal)}</p>
              {selectedTransaction.discount_amount > 0 && <p>Discount: -{formatCurrency(selectedTransaction.discount_amount)}</p>}
              {selectedTransaction.tax_amount > 0 && <p>Tax: {formatCurrency(selectedTransaction.tax_amount)}</p>}
              <p className="font-bold text-lg">Total: {formatCurrency(selectedTransaction.total_amount)}</p>
              <p>Payment: {selectedTransaction.payment_method}</p>
              <p>Paid: {formatCurrency(selectedTransaction.payment_amount)}</p>
              <p>Change: {formatCurrency(selectedTransaction.change_amount)}</p>
            </div>
            <hr className="my-2" />
            <p className="text-center text-sm">Thank you for your purchase!</p>
          </div>
        )}
      </div>
    </div>
  );
}