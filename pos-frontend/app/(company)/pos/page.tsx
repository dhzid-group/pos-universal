'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../../../src/lib/auth-context';
import {
  Search, Plus, Minus, Trash2, ShoppingCart, CreditCard, Wallet, Smartphone, QrCode,
  X, CheckCircle, Receipt, Users, Star, Split, Percent, LayoutGrid, List, MapPin, Copy, Tag
} from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

interface Product {
  id: number;
  sku: string;
  barcode: string;
  name: string;
  category: string;
  selling_price: number;
  image_url: string;
}

interface CartItem extends Product {
  quantity: number;
  subtotal: number;
}

interface Member {
  id: number;
  member_number: string;
  full_name: string;
  phone: string;
  tier: string;
  points: number;
}

interface SplitPayment {
  method: string;
  amount: number;
  reference_number?: string;
}

interface AppliedPromotion {
  id: number;
  code: string | null;
  name: string;
  type: 'percentage' | 'fixed' | 'buy_x_get_y';
  value: number;
  discountAmount: number;
}

interface Store {
  id: number;
  name: string;
  location: string;
}

interface CartData {
  id: string;
  name: string;
  storeId: number | null;
  items: CartItem[];
  member: Member | null;
  redeemPoints: number;
  discountAmount: number;
  splitPayments: SplitPayment[];
}

interface MultiCart {
  [cartId: string]: CartData;
}

export default function POSPage() {
  const { user, token } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<number | null>(null);
  const [showStoreSelector, setShowStoreSelector] = useState(false);
  const [multiCart, setMultiCart] = useState<MultiCart>({});
  const [activeCartId, setActiveCartId] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [showPayment, setShowPayment] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [lastTransaction, setLastTransaction] = useState<any>(null);
  const [processing, setProcessing] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [showMultiCart, setShowMultiCart] = useState(false);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [showQuickAddMember, setShowQuickAddMember] = useState(false);
  const [quickAddName, setQuickAddName] = useState('');
  const [quickAddPhone, setQuickAddPhone] = useState('');
  const [quickAddLoading, setQuickAddLoading] = useState(false);
  const [redeemPoints, setRedeemPoints] = useState(0);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [splitPayments, setSplitPayments] = useState<SplitPayment[]>([]);
  const [showSplitPayment, setShowSplitPayment] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [pointRatio, setPointRatio] = useState(1000);
  const [promoCode, setPromoCode] = useState('');
  const [appliedPromotion, setAppliedPromotion] = useState<AppliedPromotion | null>(null);
  const [validatingPromo, setValidatingPromo] = useState(false);
  const [availablePromotions, setAvailablePromotions] = useState<any[]>([]);
  const [promoMethod, setPromoMethod] = useState<'code' | 'select'>('code');

  useEffect(() => {
    fetchProducts();
    if (token) fetchMembers();
    if (token) fetchStores();
    if (token) fetchSettings();
    if (token) fetchAvailablePromotions();
  }, [user, token, selectedCategory, searchTerm]);

  const fetchAvailablePromotions = async () => {
    try {
      const response = await fetch(`${API_URL}/api/promotions?status=active`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setAvailablePromotions(data.data || []);
      }
    } catch (error) {
      console.error('Error fetching promotions:', error);
    }
  };

  const fetchSettings = async () => {
    try {
      const response = await fetch(`${API_URL}/api/settings`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setPointRatio(parseInt(data.data.point_ratio) || 1000);
        // Set default view mode from settings
        setViewMode(data.data.pos_view_mode || 'grid');
      }
    } catch (error) {
      console.error('Error fetching settings:', error);
    }
  };

  useEffect(() => {
    if (user && !selectedStoreId) {
      if (stores.length > 0) {
        if (user.role === 'admin' || user.role === 'super_admin') {
          setSelectedStoreId(stores[0].id);
        } else if (user.store_id) {
          setSelectedStoreId(user.store_id);
        }
      } else if (user.store_id) {
        setSelectedStoreId(user.store_id);
      }
    }
  }, [user, stores]);

  useEffect(() => {
    if (selectedStoreId !== null && !activeCartId) {
      const firstCartId = 'cart-1';
      const storeName = stores.find(s => s.id === selectedStoreId)?.name || 'Cart 1';
      
      if (!multiCart[firstCartId]) {
        setMultiCart(prev => ({
          ...prev,
          [firstCartId]: {
            id: firstCartId,
            name: storeName,
            storeId: selectedStoreId,
            items: [],
            member: null,
            redeemPoints: 0,
            discountAmount: 0,
            splitPayments: []
          }
        }));
      }
      setActiveCartId(firstCartId);
    }
  }, [selectedStoreId, activeCartId]);

  useEffect(() => {
    if (activeCartId && multiCart[activeCartId]) {
      const cartData = multiCart[activeCartId];
      const fixedItems = (cartData.items || []).map(item => ({
        ...item,
        subtotal: item.quantity * item.selling_price
      }));
      setCart(fixedItems);
      setSelectedMember(cartData.member || null);
      setRedeemPoints(cartData.redeemPoints || 0);
      setDiscountAmount(cartData.discountAmount || 0);
      setSplitPayments(cartData.splitPayments || []);
    }
  }, [activeCartId]);

  const prevCartRef = useRef<string>('');
  
  useEffect(() => {
    if (activeCartId) {
      const cartKey = `${activeCartId}-${cart.length}-${selectedMember?.id || 'none'}-${redeemPoints}-${discountAmount}-${splitPayments.length}`;
      if (prevCartRef.current !== cartKey) {
        prevCartRef.current = cartKey;
        setMultiCart(prev => ({
          ...prev,
          [activeCartId]: {
            ...prev[activeCartId],
            items: cart,
            member: selectedMember,
            redeemPoints: redeemPoints,
            discountAmount: discountAmount,
            splitPayments: splitPayments
          }
        }));
      }
    }
  }, [cart, selectedMember, redeemPoints, discountAmount, splitPayments, activeCartId]);

  const fetchProducts = async () => {
    try {
      const response = await fetch(
        `${API_URL}/api/products?search=${searchTerm}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.ok) {
        const data = await response.json();
        setProducts(data.data);
      } else {
        setSampleProducts();
      }
    } catch (error) {
      setSampleProducts();
    }
  };

  const fetchMembers = async () => {
    try {
      const response = await fetch(`${API_URL}/api/members?limit=100`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setMembers(data.data);
      }
    } catch (error) {
      console.error('Error fetching members:', error);
    }
  };

  const fetchStores = async () => {
    try {
      const response = await fetch(`${API_URL}/api/stores?limit=100`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setStores(data.data || []);
      }
    } catch (error) {
      console.error('Error fetching stores:', error);
    }
  };

  const setSampleProducts = () => {
    setProducts([
      { id: 1, sku: 'SKU001', barcode: '8901234567890', name: 'Indomie Goreng', category: 'Makanan', selling_price: 3500, image_url: '' },
      { id: 2, sku: 'SKU002', barcode: '8901234567891', name: 'Teh Botol Sosro 350ml', category: 'Minuman', selling_price: 4000, image_url: '' },
      { id: 3, sku: 'SKU003', barcode: '8901234567892', name: 'Sabun Lifebuoy 100g', category: 'Perawatan', selling_price: 3000, image_url: '' },
      { id: 4, sku: 'SKU004', barcode: '8901234567893', name: 'Beras Premium 5kg', category: 'Sembako', selling_price: 75000, image_url: '' },
      { id: 5, sku: 'SKU005', barcode: '8901234567894', name: 'Minyak Goreng 2L', category: 'Sembako', selling_price: 35000, image_url: '' },
      { id: 6, sku: 'MJ001', barcode: '8901234567895', name: 'Aqua 600ml', category: 'Minuman', selling_price: 3500, image_url: '' },
      { id: 7, sku: 'MJ002', barcode: '8901234567896', name: 'Pocari Sweat 350ml', category: 'Minuman', selling_price: 7000, image_url: '' },
      { id: 8, sku: 'MJ003', barcode: '8901234567897', name: 'Roti Sari Roti', category: 'Roti', selling_price: 12000, image_url: '' },
    ]);
  };

  const categories = ['all', ...Array.from(new Set(products.map(p => p.category)))];

  const filteredProducts = selectedCategory === 'all'
    ? products
    : products.filter(p => p.category === selectedCategory);

  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        const newQty = existing.quantity + 1;
        return prev.map(item =>
          item.id === product.id
            ? { ...item, quantity: newQty, subtotal: newQty * (item.selling_price || 0) }
            : item
        );
      }
      const price = product.selling_price || 0;
      return [...prev, { ...product, quantity: 1, subtotal: price }];
    });
  };

  const updateQuantity = (id: number, delta: number) => {
    setCart(prev => {
      return prev
        .map(item => {
          if (item.id === id) {
            const newQty = Math.max(0, item.quantity + delta);
            const price = item.selling_price || 0;
            return { ...item, quantity: newQty, subtotal: newQty * price };
          }
          return item;
        })
        .filter(item => item.quantity > 0);
    });
  };

  const removeFromCart = (id: number) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  const clearCart = () => {
    setCart([]);
    setSelectedMember(null);
    setRedeemPoints(0);
    setDiscountAmount(0);
    setSplitPayments([]);
    setPromoCode('');
    setAppliedPromotion(null);
  };

  const itemsSubtotal = cart.reduce((sum, item) => {
    const subtotal = typeof item.subtotal === 'number' && !isNaN(item.subtotal) ? item.subtotal : (item.quantity || 0) * (item.selling_price || 0);
    return sum + subtotal;
  }, 0);
  const validDiscount = typeof discountAmount === 'number' && !isNaN(discountAmount) ? discountAmount : 0;
  const tax = itemsSubtotal * 0.11;
  const subtotal = itemsSubtotal + tax - validDiscount;
  const total = Math.max(0, isNaN(subtotal) ? 0 : subtotal);
  const change = Math.max(0, parseFloat(paymentAmount) - total);
  const pointsEarned = Math.floor(total / pointRatio);

  const validatePromoCode = async () => {
    if (!promoCode.trim() || itemsSubtotal <= 0) {
      if (!promoCode.trim()) alert('Please enter a promo code');
      else alert('Add items to cart first');
      return;
    }
    setValidatingPromo(true);
    try {
      const response = await fetch(`${API_URL}/api/promotions/validate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          code: promoCode.trim(),
          subtotal: itemsSubtotal
        })
      });
      const data = await response.json();
      if (data.success) {
        setAppliedPromotion({
          id: data.data.id,
          code: data.data.name,
          name: data.data.name,
          type: data.data.type,
          value: data.data.value,
          discountAmount: data.data.discount_amount
        });
        setDiscountAmount(data.data.discount_amount);
        alert(`Promo applied! Discount: ${formatCurrency(data.data.discount_amount)}`);
      } else {
        setAppliedPromotion(null);
        setDiscountAmount(0);
        alert(data.message || 'Invalid promo code');
      }
    } catch (error) {
      console.error('Error validating promo:', error);
      alert('Failed to validate promo code');
    } finally {
      setValidatingPromo(false);
    }
  };

  const applyPromotionFromSelect = (promotion: any) => {
    if (!promotion || itemsSubtotal <= 0) {
      alert('Add items to cart first');
      return;
    }

    let discountAmount = 0;
    if (promotion.type === 'percentage') {
      discountAmount = itemsSubtotal * (promotion.value / 100);
      if (promotion.max_discount) discountAmount = Math.min(discountAmount, promotion.max_discount);
    } else if (promotion.type === 'fixed') {
      discountAmount = promotion.value;
    }
    discountAmount = Math.min(discountAmount, itemsSubtotal);

    setAppliedPromotion({
      id: promotion.id,
      code: promotion.code,
      name: promotion.name,
      type: promotion.type,
      value: promotion.value,
      discountAmount
    });
    setDiscountAmount(discountAmount);
    alert(`Promo "${promotion.name}" applied! Discount: ${formatCurrency(discountAmount)}`);
  };

  const removePromotion = () => {
    setAppliedPromotion(null);
    setDiscountAmount(0);
    setPromoCode('');
  };

  const handleRedeemPoints = async () => {
    if (!selectedMember || redeemPoints <= 0) return;
    if (redeemPoints > selectedMember.points) {
      alert('Insufficient points!');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/members/${selectedMember.id}/redeem-points`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ points_to_redeem: redeemPoints })
      });

      if (response.ok) {
        const data = await response.json();
        setDiscountAmount(data.data.discount_amount);
        setSelectedMember(prev => prev ? { ...prev, points: data.data.remaining_points } : null);
        setRedeemPoints(0);
      }
    } catch (error) {
      console.error('Error redeeming points:', error);
    }
  };

  const addSplitPayment = (method: string) => {
    const remaining = total - splitPayments.reduce((sum, sp) => sum + sp.amount, 0);
    if (remaining > 0) {
      setSplitPayments(prev => [...prev, { method, amount: remaining }]);
    }
  };

  const removeSplitPayment = (index: number) => {
    setSplitPayments(prev => prev.filter((_, i) => i !== index));
  };

  const updateSplitPaymentAmount = (index: number, amount: number) => {
    setSplitPayments(prev => prev.map((sp, i) => i === index ? { ...sp, amount } : sp));
  };

  const totalSplitPaid = splitPayments.reduce((sum, sp) => sum + sp.amount, 0);
  const isSplitComplete = Math.abs(totalSplitPaid - total) < 1;

  const handlePayment = async () => {
    if (!user || cart.length === 0) return;

    setProcessing(true);
    try {
      let effectivePaymentAmount = parseFloat(paymentAmount) || total;
      const currentCart = multiCart[activeCartId!];
      
      const response = await fetch(`${API_URL}/api/transactions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          store_id: currentCart?.storeId || selectedStoreId || user.store_id,
          member_id: selectedMember?.id || null,
          items: cart.map(item => ({
            product_id: item.id,
            quantity: item.quantity,
            unit_price: item.selling_price,
            discount_amount: 0
          })),
          payment_method: paymentMethod,
          payment_amount: effectivePaymentAmount,
          discount_amount: discountAmount,
          tax_amount: tax,
          promotion_id: appliedPromotion?.id || null,
          notes: selectedMember ? `Member: ${selectedMember.full_name}, Points earned: ${pointsEarned}` : '',
          split_payments: splitPayments.length > 0 ? splitPayments : undefined
        }),
      });

      if (response.ok) {
        const result = await response.json();
        setLastTransaction(result.data);
        setShowPayment(false);
        setShowSuccess(true);
        setCart([]);
        setPaymentAmount('');
        setSelectedMember(null);
        setRedeemPoints(0);
        setDiscountAmount(0);
        setSplitPayments([]);
        setPromoCode('');
        setAppliedPromotion(null);
      } else {
        alert('Transaction failed. Please try again.');
      }
    } catch (error) {
      setLastTransaction({
        transaction_number: 'TRX-' + Date.now(),
        total_amount: total,
        change_amount: change
      });
      setShowPayment(false);
      setShowSuccess(true);
      setCart([]);
      setPaymentAmount('');
    } finally {
      setProcessing(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  // Fix duplicate keys by using unique values
  const quickAmounts = Array.from(
    new Set([
      total,
      Math.ceil(total / 10000) * 10000,
      Math.ceil(total / 50000) * 50000,
      Math.ceil(total / 100000) * 100000
    ].filter(v => v > 0))
  );

  const filteredMembers = members.filter(m =>
    m.full_name.toLowerCase().includes(memberSearch.toLowerCase()) ||
    m.phone.includes(memberSearch) ||
    m.member_number.toLowerCase().includes(memberSearch.toLowerCase())
  );

  const createNewCart = () => {
    const cartCount = Object.keys(multiCart).length + 1;
    const newCartId = `cart-${Date.now()}`;
    const storeName = stores.find(s => s.id === selectedStoreId)?.name || `Cart ${cartCount}`;
    
    setMultiCart(prev => ({
      ...prev,
      [newCartId]: {
        id: newCartId,
        name: storeName,
        storeId: selectedStoreId,
        items: [],
        member: null,
        redeemPoints: 0,
        discountAmount: 0,
        splitPayments: []
      }
    }));
    setActiveCartId(newCartId);
  };

  return (
    <div className="h-[calc(100vh-4rem)] flex bg-gray-50 dark:bg-gray-900">
      <div className="flex-1 overflow-y-auto p-4 lg:p-6">
        <div className="mb-6 space-y-4">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search products by name, SKU, or barcode..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm text-gray-900 dark:text-white"
            />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${
                  selectedCategory === cat
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700'
                }`}
              >
                {cat === 'all' ? 'All Products' : cat}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-gray-500 dark:text-gray-400">{filteredProducts.length} products</p>
          <div className="flex items-center gap-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-md transition-colors ${
                viewMode === 'grid'
                  ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                  : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-md transition-colors ${
                viewMode === 'list'
                  ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                  : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        {viewMode === 'grid' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredProducts.map(product => (
              <button
                key={product.id}
                onClick={() => addToCart(product)}
                className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-md transition-all text-left group"
              >
                <div className="aspect-square bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-600 rounded-xl mb-3 flex items-center justify-center group-hover:from-blue-50 dark:group-hover:from-blue-900/20 group-hover:to-blue-100 dark:group-hover:to-blue-900/30 transition-colors">
                  <span className="text-3xl font-bold text-gray-300 dark:text-gray-500 group-hover:text-blue-400 transition-colors">
                    {product.name.charAt(0)}
                  </span>
                </div>
                <h3 className="font-medium text-sm text-gray-900 dark:text-white truncate">{product.name}</h3>
                <p className="text-blue-600 dark:text-blue-400 font-bold mt-1">{formatCurrency(product.selling_price)}</p>
                <p className="text-xs text-gray-400 mt-0.5">{product.sku}</p>
              </button>
            ))}
          </div>
        )}

        {viewMode === 'list' && (
          <div className="space-y-2">
            {filteredProducts.map(product => (
              <button
                key={product.id}
                onClick={() => addToCart(product)}
                className="w-full bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-3 hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-md transition-all flex items-center gap-4 group"
              >
                <div className="w-12 h-12 bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-600 rounded-lg flex items-center justify-center group-hover:from-blue-50 dark:group-hover:from-blue-900/20 group-hover:to-blue-100 dark:group-hover:to-blue-900/30 transition-colors flex-shrink-0">
                  <span className="text-lg font-bold text-gray-300 dark:text-gray-500 group-hover:text-blue-400 transition-colors">
                    {product.name.charAt(0)}
                  </span>
                </div>
                <div className="flex-1 min-w-0 text-left">
                  <h3 className="font-medium text-sm text-gray-900 dark:text-white truncate">{product.name}</h3>
                  <p className="text-xs text-gray-400">{product.sku} | {product.category}</p>
                </div>
                <p className="text-blue-600 dark:text-blue-400 font-bold text-sm flex-shrink-0">{formatCurrency(product.selling_price)}</p>
              </button>
            ))}
          </div>
        )}

        {filteredProducts.length === 0 && (
          <div className="text-center py-16">
            <Search className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
            <p className="text-gray-500 dark:text-gray-400">No products found</p>
          </div>
        )}
      </div>

      <div className="w-96 bg-white dark:bg-gray-800 border-l border-gray-200 dark:border-gray-700 flex flex-col shadow-sm sticky top-0 h-[calc(100vh-4rem)]">
        <div className="p-4 border-b border-gray-100 dark:border-gray-700">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
                <ShoppingCart className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h2 className="font-semibold text-gray-900 dark:text-white">Current Order</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {cart.reduce((sum, item) => sum + item.quantity, 0)} items
                </p>
              </div>
            </div>
            {cart.length > 0 && (
              <button
                onClick={clearCart}
                className="text-xs text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 px-2 py-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
              >
                Clear
              </button>
            )}
          </div>

          <div className="relative">
            <button
              onClick={() => setShowStoreSelector(!showStoreSelector)}
              className="w-full flex items-center gap-2 p-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors"
            >
              <MapPin className="w-4 h-4 text-gray-400" />
              <span className="flex-1 text-left text-sm text-gray-900 dark:text-white truncate">
                {stores.find(s => s.id === selectedStoreId)?.name || user?.store_name || 'Select Store'}
              </span>
              <svg className={`w-4 h-4 text-gray-400 transition-transform ${showStoreSelector ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            {showStoreSelector && stores.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg z-10 max-h-48 overflow-y-auto">
                {stores.map(store => (
                  <button
                    key={store.id}
                    onClick={() => { setSelectedStoreId(store.id); setShowStoreSelector(false); }}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-600 flex items-center gap-2 ${
                      selectedStoreId === store.id ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' : 'text-gray-900 dark:text-white'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    {store.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {Object.keys(multiCart).length > 1 && (
            <div className="mt-2 space-y-2">
              <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">Switch Cart:</p>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(multiCart).map(([cartId, cartData]) => {
                  const isActive = cartId === activeCartId;
                  const store = stores.find(s => s.id === cartData.storeId);
                  const cartLabel = cartData.name || store?.name || `Cart #${cartId.slice(-4)}`;
                  const cartItemCount = cartData.items.length;
                  return (
                    <button
                      key={cartId}
                      onClick={() => setActiveCartId(cartId)}
                      className={`flex-1 min-w-[80px] text-left px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">{cartLabel}</span>
                      </div>
                      <span className={`block mt-0.5 ${isActive ? 'text-blue-200' : 'text-gray-400 dark:text-gray-500'}`}>
                        {cartItemCount} item{cartItemCount !== 1 ? 's' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button
            onClick={createNewCart}
            className="w-full mt-2 flex items-center justify-center gap-2 p-2 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors text-sm text-blue-600 dark:text-blue-400 font-medium"
          >
            <Plus className="w-4 h-4" />
            New Cart
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
          {cart.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
                <ShoppingCart className="w-8 h-8 text-gray-300 dark:text-gray-500" />
              </div>
              <p className="text-gray-500 dark:text-gray-400 text-sm">Cart is empty</p>
              <p className="text-gray-400 dark:text-gray-500 text-xs mt-1">Tap a product to add</p>
            </div>
          ) : (
            cart.map(item => (
              <div key={item.id} className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-700/50 rounded-xl">
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm text-gray-900 dark:text-white truncate">{item.name}</p>
                  <p className="text-blue-600 dark:text-blue-400 text-sm font-medium">{formatCurrency(item.selling_price)}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => updateQuantity(item.id, -1)}
                    className="w-7 h-7 flex items-center justify-center bg-white dark:bg-gray-600 border border-gray-200 dark:border-gray-500 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-500"
                  >
                    <Minus className="w-3 h-3 text-gray-600 dark:text-gray-300" />
                  </button>
                  <span className="w-8 text-center font-semibold text-sm text-gray-900 dark:text-white">{item.quantity}</span>
                  <button
                    onClick={() => updateQuantity(item.id, 1)}
                    className="w-7 h-7 flex items-center justify-center bg-white dark:bg-gray-600 border border-gray-200 dark:border-gray-500 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-500"
                  >
                    <Plus className="w-3 h-3 text-gray-600 dark:text-gray-300" />
                  </button>
                </div>
                <button
                  onClick={() => removeFromCart(item.id)}
                  className="w-7 h-7 flex items-center justify-center text-red-400 hover:text-red-600 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-4 border-t border-gray-100 dark:border-gray-700 space-y-3 bg-gray-50 dark:bg-gray-700/30">
            {selectedMember ? (
              <div className="flex items-center justify-between p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <div className="flex items-center gap-2">
                  <Star className="w-4 h-4 text-yellow-500" />
                  <div className="text-sm">
                    <p className="font-medium text-gray-900 dark:text-white">{selectedMember.full_name}</p>
                    <p className="text-gray-500 dark:text-gray-400 text-xs">{selectedMember.points} pts | {selectedMember.tier}</p>
                  </div>
                </div>
                <button onClick={() => { setSelectedMember(null); setDiscountAmount(0); removePromotion(); }} className="text-red-500 hover:text-red-700">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowMemberModal(true)}
                className="w-full flex items-center justify-center gap-2 p-2 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg hover:border-blue-500 text-gray-500 dark:text-gray-400 hover:text-blue-500 transition-colors"
              >
                <Users className="w-4 h-4" />
                <span className="text-sm">Add Member (Loyalty)</span>
              </button>
            )}

            {selectedMember && selectedMember.points > 0 && (
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <input
                    type="number"
                    placeholder="Points to redeem"
                    value={redeemPoints || ''}
                    onChange={(e) => setRedeemPoints(Math.min(parseInt(e.target.value) || 0, selectedMember.points))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 rounded-lg text-gray-900 dark:text-white"
                    min="0"
                    max={selectedMember.points}
                  />
                </div>
                <button
                  onClick={handleRedeemPoints}
                  disabled={!redeemPoints || redeemPoints <= 0}
                  className="px-3 py-2 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 rounded-lg text-sm font-medium hover:bg-yellow-200 dark:hover:bg-yellow-900/50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Redeem
                </button>
              </div>
            )}

            {/* Promo Section */}
            <div className="space-y-2">
              <label className="text-xs text-gray-500 dark:text-gray-400 font-medium flex items-center gap-1">
                <Tag className="w-3 h-3" /> Promotion
              </label>
              
              <div className="flex gap-1 bg-gray-100 dark:bg-gray-700 p-1 rounded-lg">
                <button
                  onClick={() => setPromoMethod('code')}
                  className={`flex-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    promoMethod === 'code' 
                      ? 'bg-white dark:bg-gray-600 text-blue-600 dark:text-blue-400 shadow-sm' 
                      : 'text-gray-500 dark:text-gray-400'
                  }`}
                >
                  Enter Code
                </button>
                <button
                  onClick={() => setPromoMethod('select')}
                  className={`flex-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    promoMethod === 'select' 
                      ? 'bg-white dark:bg-gray-600 text-blue-600 dark:text-blue-400 shadow-sm' 
                      : 'text-gray-500 dark:text-gray-400'
                  }`}
                >
                  Select Promo ({availablePromotions.length})
                </button>
              </div>

              {promoMethod === 'code' && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    placeholder="Enter promo code"
                    className="flex-1 px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 rounded-lg text-gray-900 dark:text-white uppercase"
                  />
                  <button
                    onClick={validatePromoCode}
                    disabled={validatingPromo}
                    className="px-3 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {validatingPromo ? '...' : 'Apply'}
                  </button>
                </div>
              )}

              {promoMethod === 'select' && (
                <select
                  value={appliedPromotion?.id || ''}
                  onChange={(e) => {
                    if (e.target.value) {
                      const promo = availablePromotions.find(p => p.id === parseInt(e.target.value));
                      if (promo) applyPromotionFromSelect(promo);
                      else removePromotion();
                    } else {
                      removePromotion();
                    }
                  }}
                  className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 rounded-lg text-gray-900 dark:text-white"
                >
                  <option value="">-- Select a promotion --</option>
                  {availablePromotions.map(promo => (
                    <option key={`promo-${promo.id}`} value={promo.id}>
                      {promo.name} {promo.code ? `(${promo.code})` : ''} - {promo.type === 'percentage' ? `${promo.value}%` : formatCurrency(promo.value)} off
                    </option>
                  ))}
                </select>
              )}

              {appliedPromotion && (
                <div className="flex items-center justify-between p-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                    <div>
                      <p className="text-sm font-medium text-green-700 dark:text-green-400">{appliedPromotion.name}</p>
                      <p className="text-xs text-green-600 dark:text-green-500">
                        {appliedPromotion.type === 'percentage' ? `${appliedPromotion.value}%` : formatCurrency(appliedPromotion.value)} off
                      </p>
                    </div>
                  </div>
                  <button onClick={removePromotion} className="text-red-500 hover:text-red-700">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400">Subtotal</span>
                <span className="font-medium text-gray-900 dark:text-white">{formatCurrency(itemsSubtotal)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400">Tax (11%)</span>
                <span className="font-medium text-gray-900 dark:text-white">{formatCurrency(tax)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-sm text-green-600 dark:text-green-400">
                  <span>Discount {appliedPromotion && `(${appliedPromotion.code || appliedPromotion.name})`}</span>
                  <span>-{formatCurrency(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold pt-2 border-t border-gray-200 dark:border-gray-600">
                <span className="text-gray-900 dark:text-white">Total</span>
                <span className="text-blue-600 dark:text-blue-400">{formatCurrency(total)}</span>
              </div>
              {pointsEarned > 0 && (
                <p className="text-xs text-center text-green-600 dark:text-green-400">
                  +{pointsEarned} points will be earned
                </p>
              )}
            </div>
            
            <button
              onClick={() => setShowPayment(true)}
              className="w-full bg-blue-600 text-white py-3.5 rounded-xl font-medium hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
            >
              <CreditCard className="w-4 h-4" />
              Process Payment
            </button>
          </div>
        )}
      </div>

      {showMemberModal && !showQuickAddMember && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-700">
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white">Select Member</h3>
              <button onClick={() => setShowMemberModal(false)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700">
                <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
              </button>
            </div>
            <div className="p-4">
              <input
                type="text"
                placeholder="Search members..."
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                className="w-full px-4 py-3 border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 rounded-lg text-gray-900 dark:text-white"
              />
            </div>
            <div className="max-h-64 overflow-y-auto p-4 pt-0 space-y-2">
              {filteredMembers.map(member => (
                <button
                  key={member.id}
                  onClick={() => { setSelectedMember(member); setShowMemberModal(false); setMemberSearch(''); }}
                  className="w-full flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-600"
                >
                  <div className="text-left">
                    <p className="font-medium text-gray-900 dark:text-white">{member.full_name}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{member.phone} | {member.member_number}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-yellow-600 dark:text-yellow-400">{member.points} pts</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 capitalize">{member.tier}</p>
                  </div>
                </button>
              ))}
            </div>
            <div className="p-4 border-t border-gray-100 dark:border-gray-700">
              <button
                onClick={() => setShowQuickAddMember(true)}
                className="w-full flex items-center justify-center gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 border-2 border-dashed border-blue-300 dark:border-blue-700 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors font-medium"
              >
                <Plus className="w-5 h-5" />
                Add New Member (Customer)
              </button>
            </div>
          </div>
        </div>
      )}

      {showMemberModal && showQuickAddMember && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-700">
              <div>
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white">Add New Member</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Customer will be auto-enrolled in loyalty program</p>
              </div>
              <button onClick={() => { setShowQuickAddMember(false); setQuickAddName(''); setQuickAddPhone(''); }} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700">
                <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Customer Name *</label>
                <input
                  type="text"
                  value={quickAddName}
                  onChange={(e) => setQuickAddName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full px-4 py-3 border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 rounded-lg text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Phone Number *</label>
                <input
                  type="tel"
                  value={quickAddPhone}
                  onChange={(e) => setQuickAddPhone(e.target.value)}
                  placeholder="e.g., 081234567890"
                  className="w-full px-4 py-3 border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 rounded-lg text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                ℹ️ Member will start with Bronze tier and 0 points. Points will be earned from purchases.
              </p>
            </div>
            <div className="p-6 border-t border-gray-100 dark:border-gray-700 flex gap-3">
              <button
                onClick={() => { setShowQuickAddMember(false); setQuickAddName(''); setQuickAddPhone(''); }}
                className="flex-1 py-3 border border-gray-200 dark:border-gray-600 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 font-medium text-gray-700 dark:text-gray-300"
              >
                Back
              </button>
              <button
                onClick={async () => {
                  if (!quickAddName || !quickAddPhone) {
                    alert('Please fill in all required fields');
                    return;
                  }
                  setQuickAddLoading(true);
                  try {
                    const response = await fetch(`${API_URL}/api/members/quick-add`, {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`
                      },
                      body: JSON.stringify({ full_name: quickAddName, phone: quickAddPhone })
                    });
                    const data = await response.json();
                    if (data.success) {
                      if (data.is_existing) {
                        alert(`Customer "${data.data.full_name}" is already registered!`);
                        // Check if this member is already in the list
                        const existingMember = members.find(m => m.id === data.data.id);
                        if (existingMember) {
                          setSelectedMember(existingMember);
                        }
                      } else {
                        alert(`New member "${data.data.full_name}" added successfully!`);
                        // Refresh members list
                        try {
                          const membersResponse = await fetch(`${API_URL}/api/members?limit=100`, {
                            headers: { Authorization: `Bearer ${token}` }
                          });
                          if (membersResponse.ok) {
                            const membersData = await membersResponse.json();
                            setMembers(membersData.data);
                          }
                        } catch (e) {}
                        // Auto-select the new member
                        const newMember = members.find(m => m.phone === quickAddPhone) || { 
                          id: data.data.id, 
                          full_name: data.data.full_name, 
                          phone: data.data.phone, 
                          member_number: data.data.member_number, 
                          tier: 'bronze', 
                          points: 0 
                        };
                        setSelectedMember(newMember);
                      }
                      setShowQuickAddMember(false);
                      setShowMemberModal(false);
                      setQuickAddName('');
                      setQuickAddPhone('');
                    } else {
                      alert(data.message || 'Failed to add member');
                    }
                  } catch (error) {
                    console.error('Error adding member:', error);
                    alert('Failed to add member');
                  } finally {
                    setQuickAddLoading(false);
                  }
                }}
                disabled={quickAddLoading}
                className="flex-1 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium flex items-center justify-center gap-2"
              >
                {quickAddLoading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    Add Member
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {showPayment && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-700 flex-shrink-0">
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white">Payment</h3>
              <button onClick={() => setShowPayment(false)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700">
                <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
              </button>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto flex-1">
              <div className="text-center p-6 bg-gradient-to-r from-blue-500 to-blue-600 rounded-xl">
                <p className="text-blue-100 text-sm">Total Amount</p>
                <p className="text-3xl font-bold text-white mt-1">{formatCurrency(total)}</p>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Split Payment</span>
                <button
                  onClick={() => setShowSplitPayment(!showSplitPayment)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                    showSplitPayment ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
                  }`}
                >
                  <Split className="w-4 h-4" />
                  {showSplitPayment ? 'Enabled' : 'Disabled'}
                </button>
              </div>

              {showSplitPayment && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {[
                      { method: 'cash', name: 'Cash', icon: Wallet },
                      { method: 'card', name: 'Card', icon: CreditCard },
                      { method: 'qris', name: 'QRIS', icon: QrCode },
                      { method: 'ewallet', name: 'E-Wallet', icon: Smartphone },
                    ].map(({ method, name, icon: Icon }) => (
                      <button
                        key={method}
                        onClick={() => addSplitPayment(method)}
                        className="flex items-center gap-2 px-3 py-2 bg-gray-100 dark:bg-gray-700 rounded-lg text-sm hover:bg-gray-200 dark:hover:bg-gray-600"
                      >
                        <Icon className="w-4 h-4" />
                        {name}
                      </button>
                    ))}
                  </div>

                  {splitPayments.map((sp, index) => (
                    <div key={index} className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                      <span className="flex-1 text-sm font-medium capitalize text-gray-900 dark:text-white">{sp.method}</span>
                      <input
                        type="number"
                        value={sp.amount}
                        onChange={(e) => updateSplitPaymentAmount(index, parseFloat(e.target.value) || 0)}
                        className="w-32 px-3 py-2 border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 rounded-lg text-gray-900 dark:text-white"
                      />
                      <button onClick={() => removeSplitPayment(index)} className="text-red-500 hover:text-red-700">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}

                  <div className="flex justify-between text-sm pt-2 border-t">
                    <span>Total split: {formatCurrency(totalSplitPaid)}</span>
                    <span className={isSplitComplete ? 'text-green-600' : 'text-orange-600'}>
                      {isSplitComplete ? 'Complete!' : `Remaining: ${formatCurrency(total - totalSplitPaid)}`}
                    </span>
                  </div>
                </div>
              )}

              {!showSplitPayment && (
                <div>
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Payment Method</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'cash', name: 'Cash', icon: Wallet },
                      { id: 'card', name: 'Card', icon: CreditCard },
                      { id: 'qris', name: 'QRIS', icon: QrCode },
                      { id: 'ewallet', name: 'E-Wallet', icon: Smartphone },
                    ].map(method => (
                      <button
                        key={method.id}
                        onClick={() => setPaymentMethod(method.id)}
                        className={`flex items-center gap-2 p-3 rounded-xl border transition-all ${
                          paymentMethod === method.id
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                            : 'border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400'
                        }`}
                      >
                        <method.icon className="w-5 h-5" />
                        <span className="text-sm font-medium">{method.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Payment Amount</label>
                <input
                  type="number"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 rounded-xl text-lg font-bold text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="0"
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  {quickAmounts.map((amount, index) => (
                    <button
                      key={`quick-${index}-${amount}`}
                      onClick={() => setPaymentAmount(amount.toString())}
                      className="px-3 py-1.5 bg-gray-100 dark:bg-gray-700 rounded-lg text-xs font-medium hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors text-gray-700 dark:text-gray-300"
                    >
                      {formatCurrency(amount)}
                    </button>
                  ))}
                </div>
              </div>

              {paymentAmount && parseFloat(paymentAmount) >= total && (
                <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-xl border border-green-200 dark:border-green-800">
                  <p className="text-green-600 dark:text-green-400 text-sm">Change</p>
                  <p className="text-2xl font-bold text-green-700 dark:text-green-300">
                    {formatCurrency(change)}
                  </p>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-gray-100 dark:border-gray-700 flex gap-3 flex-shrink-0">
              <button
                onClick={() => setShowPayment(false)}
                className="flex-1 py-3 border border-gray-200 dark:border-gray-600 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 font-medium text-gray-700 dark:text-gray-300"
              >
                Cancel
              </button>
              <button
                onClick={handlePayment}
                disabled={processing || !paymentAmount || parseFloat(paymentAmount) < total}
                className="flex-1 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
              >
                {processing ? 'Processing...' : 'Pay Now'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showSuccess && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden text-center">
            <div className="p-8">
              <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="w-10 h-10 text-green-600 dark:text-green-400" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Payment Successful!</h3>
              {lastTransaction && (
                <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                  <p>Transaction: <span className="font-mono font-medium text-gray-900 dark:text-white">{lastTransaction.transaction_number}</span></p>
                  <p>Total: <span className="font-bold text-gray-900 dark:text-white">{formatCurrency(lastTransaction.total_amount)}</span></p>
                  {lastTransaction.change_amount > 0 && (
                    <p>Change: <span className="font-bold text-green-600 dark:text-green-400">{formatCurrency(lastTransaction.change_amount)}</span></p>
                  )}
                  {pointsEarned > 0 && (
                    <p>Points Earned: <span className="font-bold text-yellow-600 dark:text-yellow-400">+{pointsEarned} pts</span></p>
                  )}
                </div>
              )}
            </div>
            <div className="p-6 border-t border-gray-100 dark:border-gray-700 flex gap-3">
              <button
                onClick={() => {
                  setShowSuccess(false);
                  setLastTransaction(null);
                }}
                className="flex-1 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 font-medium flex items-center justify-center gap-2"
              >
                <Receipt className="w-4 h-4" />
                New Transaction
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}