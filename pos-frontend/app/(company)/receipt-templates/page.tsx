'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { ReceiptText, Plus, Edit, Trash2, Eye, Save, X, Type, AlignLeft, AlignCenter, AlignRight, ArrowUp, ArrowDown, Columns, AlignJustify, Copy, Undo, Redo, ZoomIn, ZoomOut, GripVertical, Bold, Italic, Minus, Maximize2, Download, Upload, FileText, Palette } from 'lucide-react';
import { useAuth } from '@/src/lib/auth-context';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

type ElementType = 'text' | 'line' | 'spacer' | 'row' | 'total' | 'items-header' | 'items' | 'items-footer';

interface TemplateElement {
  id: string;
  type: ElementType;
  content?: string;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
  italic?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl';
  label?: string;
  value?: string;
  labelAlign?: 'left' | 'right';
  valueAlign?: 'left' | 'right';
  labelBold?: boolean;
  valueBold?: boolean;
  separator?: string;
  marginTop?: number;
  marginBottom?: number;
  borderTop?: boolean;
  borderBottom?: boolean;
  productName?: string;
}

interface DesignerTemplate {
  id?: number;
  name: string;
  is_default: boolean;
  paper_width: number;
  elements?: TemplateElement[];
  header_text?: string;
  footer_text?: string;
  show_company_logo?: boolean;
  show_company_name?: boolean;
  show_company_address?: boolean;
  show_cashier?: boolean;
  show_tax_number?: boolean;
  show_transaction_date?: boolean;
  show_thank_you_message?: boolean;
}

const generateId = () => `el_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

const createDefaultElements = (): TemplateElement[] => [
  { id: generateId(), type: 'text', content: 'TOKO UNIVERSAL POS', align: 'center', bold: true, size: 'xxl', marginBottom: 2 },
  { id: generateId(), type: 'text', content: 'Jl. Contoh No. 123, Jakarta', align: 'center', size: 'xs', marginBottom: 1 },
  { id: generateId(), type: 'text', content: 'Telp: 021-12345678', align: 'center', size: 'xs', marginBottom: 4 },
  { id: generateId(), type: 'line', marginBottom: 4 },
  { id: generateId(), type: 'row', label: 'No. Transaksi', value: 'TRX-20240101-001', labelAlign: 'left', valueAlign: 'right', separator: ':', marginBottom: 2 },
  { id: generateId(), type: 'row', label: 'Tanggal', value: '01/01/2024 14:30', labelAlign: 'left', valueAlign: 'right', separator: ':', marginBottom: 2 },
  { id: generateId(), type: 'row', label: 'Kasir', value: 'John Doe', labelAlign: 'left', valueAlign: 'right', separator: ':', marginBottom: 4 },
  { id: generateId(), type: 'line', marginBottom: 4 },
  { id: generateId(), type: 'items-header', label: 'Item', value: 'Harga', marginBottom: 2 },
  { id: generateId(), type: 'row', label: 'Nasi Goreng x2', value: '30.000', labelAlign: 'left', valueAlign: 'right', marginBottom: 1 },
  { id: generateId(), type: 'row', label: 'Es Teh Manis x3', value: '15.000', labelAlign: 'left', valueAlign: 'right', marginBottom: 1 },
  { id: generateId(), type: 'row', label: 'Mie Goreng x1', value: '25.000', labelAlign: 'left', valueAlign: 'right', marginBottom: 4 },
  { id: generateId(), type: 'line', marginBottom: 4 },
  { id: generateId(), type: 'row', label: 'Subtotal', value: '70.000', labelAlign: 'left', valueAlign: 'right', valueBold: true, marginBottom: 2 },
  { id: generateId(), type: 'row', label: 'Pajak (11%)', value: '7.700', labelAlign: 'left', valueAlign: 'right', marginBottom: 2 },
  { id: generateId(), type: 'row', label: 'Diskon', value: '-5.000', labelAlign: 'left', valueAlign: 'right', marginBottom: 4 },
  { id: generateId(), type: 'total', label: 'TOTAL', value: '72.700', labelAlign: 'left', valueAlign: 'right', borderTop: true, borderBottom: true, marginTop: 4, marginBottom: 4 },
  { id: generateId(), type: 'row', label: 'Bayar (Tunai)', value: '100.000', labelAlign: 'left', valueAlign: 'right', marginBottom: 2 },
  { id: generateId(), type: 'row', label: 'Kembalian', value: '27.300', labelAlign: 'left', valueAlign: 'right', valueBold: true, marginBottom: 4 },
  { id: generateId(), type: 'spacer', marginTop: 8, marginBottom: 8 },
  { id: generateId(), type: 'text', content: 'Terima kasih atas kunjungan Anda!', align: 'center', size: 'sm', marginBottom: 2 },
];

const ELEMENT_LABELS: Record<ElementType, string> = {
  text: 'Teks', line: 'Garis', spacer: 'Jarak', row: 'Baris Data', total: 'Total', 'items-header': 'Header Item', 'items': 'Item', 'items-footer': 'Footer Item',
};

const sizeClasses: Record<string, string> = {
  xs: 'text-[9px] leading-tight', sm: 'text-[10px] leading-tight', md: 'text-xs leading-normal',
  lg: 'text-sm leading-normal', xl: 'text-base leading-normal', xxl: 'text-lg leading-tight',
};

// Generate elements from legacy template configuration
const generateElementsFromLegacyConfig = (config: {
  show_company_name?: boolean;
  show_company_address?: boolean;
  show_cashier?: boolean;
  show_tax_number?: boolean;
  show_transaction_date?: boolean;
  show_thank_you_message?: boolean;
  header_text?: string;
  footer_text?: string;
}): TemplateElement[] => {
  const elements: TemplateElement[] = [];
  if (config.show_company_name !== false) {
    elements.push({ id: generateId(), type: 'text', content: 'NAMA TOKO', align: 'center', bold: true, size: 'lg', marginBottom: 2 });
  }
  if (config.show_company_address !== false) {
    elements.push({ id: generateId(), type: 'text', content: 'Jl. Contoh No. 123, Jakarta', align: 'center', size: 'xs', marginBottom: 1 });
    elements.push({ id: generateId(), type: 'text', content: 'Telp: 021-12345678', align: 'center', size: 'xs', marginBottom: 4 });
  }
  elements.push({ id: generateId(), type: 'line', marginBottom: 4 });
  if (config.header_text) {
    elements.push({ id: generateId(), type: 'text', content: config.header_text, align: 'center', size: 'xs', marginBottom: 4 });
  }
  elements.push({ id: generateId(), type: 'row', label: 'No. Transaksi', value: 'TRX-20240101-001', labelAlign: 'left', valueAlign: 'right', separator: ':', marginBottom: 2 });
  if (config.show_transaction_date !== false) {
    elements.push({ id: generateId(), type: 'row', label: 'Tanggal', value: '01/01/2024 14:30', labelAlign: 'left', valueAlign: 'right', separator: ':', marginBottom: 2 });
  }
  if (config.show_cashier !== false) {
    elements.push({ id: generateId(), type: 'row', label: 'Kasir', value: 'John Doe', labelAlign: 'left', valueAlign: 'right', separator: ':', marginBottom: 4 });
  } else {
    elements.push({ id: generateId(), type: 'line', marginBottom: 4 });
  }
  if (config.show_tax_number) {
    elements.push({ id: generateId(), type: 'row', label: 'NPWP', value: '12.345.678.9-012.345', labelAlign: 'left', valueAlign: 'right', separator: ':', marginBottom: 2 });
  }
  elements.push({ id: generateId(), type: 'line', marginBottom: 4 });
  elements.push({ id: generateId(), type: 'items-header', label: 'Item', value: 'Harga', marginBottom: 2 });
  elements.push({ id: generateId(), type: 'row', label: 'Nasi Goreng x2', value: '30.000', labelAlign: 'left', valueAlign: 'right', marginBottom: 1 });
  elements.push({ id: generateId(), type: 'row', label: 'Es Teh Manis x3', value: '15.000', labelAlign: 'left', valueAlign: 'right', marginBottom: 4 });
  elements.push({ id: generateId(), type: 'line', marginBottom: 4 });
  elements.push({ id: generateId(), type: 'row', label: 'Subtotal', value: '45.000', labelAlign: 'left', valueAlign: 'right', valueBold: true, marginBottom: 2 });
  elements.push({ id: generateId(), type: 'total', label: 'TOTAL', value: '45.000', labelAlign: 'left', valueAlign: 'right', borderTop: true, borderBottom: true, marginTop: 4, marginBottom: 4 });
  elements.push({ id: generateId(), type: 'spacer', marginTop: 8, marginBottom: 8 });
  if (config.show_thank_you_message !== false) {
    elements.push({ id: generateId(), type: 'text', content: config.footer_text || 'Terima kasih atas kunjungan Anda!', align: 'center', size: 'sm', marginBottom: 2 });
  }
  return elements;
};

// Normalize element to ensure consistent structure
const normalizeElement = (el: any): TemplateElement => ({
  id: el.id || generateId(),
  type: el.type || 'text',
  content: el.content || '',
  align: el.align || 'left',
  bold: !!el.bold,
  italic: !!el.italic,
  size: el.size || 'sm',
  label: el.label || '',
  value: el.value || '',
  labelAlign: el.labelAlign || 'left',
  valueAlign: el.valueAlign || 'right',
  labelBold: !!el.labelBold,
  valueBold: !!el.valueBold,
  separator: el.separator || '',
  marginTop: el.marginTop || 0,
  marginBottom: el.marginBottom || 2,
  borderTop: !!el.borderTop,
  borderBottom: !!el.borderBottom,
  productName: el.productName || '',
});

export default function ReceiptTemplatesPage() {
  const { token } = useAuth();
  const [templates, setTemplates] = useState<DesignerTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'list' | 'designer'>('list');
  const [elements, setElements] = useState<TemplateElement[]>(createDefaultElements);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [templateName, setTemplateName] = useState('Custom Template');
  const [paperWidth, setPaperWidth] = useState(80);
  const [zoom, setZoom] = useState(100);
  const [history, setHistory] = useState<TemplateElement[][]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [legacyForm, setLegacyForm] = useState({
    name: '', header_text: '', footer_text: 'Terima kasih atas kunjungan Anda!',
    show_company_logo: true, show_company_name: true, show_company_address: true,
    show_cashier: true, show_tax_number: false, show_transaction_date: true,
    show_thank_you_message: true, paper_width: 80, is_default: false
  });
  const [showLegacyEditor, setShowLegacyEditor] = useState(false);

  const dragItem = useRef<number | null>(null);
  const dragOverItem = useRef<number | null>(null);
  const receiptRef = useRef<HTMLDivElement>(null);

  useEffect(() => { if (token) fetchTemplates(); }, [token]);

  const fetchTemplates = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/receipt-templates`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      const data = await res.json();
      if (data.data && data.data.length > 0) {
        console.log('First template elements:', data.data[0].elements ? data.data[0].elements.length : 'NULL/EMPTY');
      }
      if (data.success) setTemplates(data.data || []);
    } catch (error) { console.error('Fetch templates error:', error); }
    finally { setLoading(false); }
  };

  const pushHistory = useCallback((newElements: TemplateElement[]) => {
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      newHistory.push(JSON.parse(JSON.stringify(newElements)));
      return newHistory.slice(-50);
    });
    setHistoryIndex(prev => Math.min(prev + 1, 49));
  }, [historyIndex]);

  const undo = useCallback(() => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      setElements(JSON.parse(JSON.stringify(history[newIndex])));
    }
  }, [history, historyIndex]);

  const redo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      setElements(JSON.parse(JSON.stringify(history[newIndex])));
    }
  }, [history, historyIndex]);

  useEffect(() => {
    if (history.length === 0 && elements.length > 0) {
      setHistory([JSON.parse(JSON.stringify(elements))]);
      setHistoryIndex(0);
    }
  }, []);

  const addElement = useCallback((type: ElementType) => {
    const newElement: TemplateElement = { id: generateId(), type, marginTop: 0, marginBottom: type === 'line' ? 4 : type === 'spacer' ? 8 : 2 };
    switch (type) {
      case 'text': Object.assign(newElement, { content: 'Teks Baru', align: 'left', bold: false, size: 'sm' }); break;
      case 'row': Object.assign(newElement, { label: 'Label', value: 'Nilai', labelAlign: 'left', valueAlign: 'right', separator: ':' }); break;
      case 'total': Object.assign(newElement, { label: 'TOTAL', value: '0', labelAlign: 'left', valueAlign: 'right', labelBold: true, valueBold: true }); break;
      case 'items-header': Object.assign(newElement, { label: 'Item', value: 'Harga', labelAlign: 'left', valueAlign: 'right', labelBold: true, valueBold: true }); break;
      case 'items': Object.assign(newElement, { productName: 'Nama Produk', label: '1 x 50.000', value: '50.000', labelAlign: 'left', valueAlign: 'right', valueBold: true }); break;
      case 'items-footer': Object.assign(newElement, { label: 'Keterangan', value: '', labelAlign: 'left', valueAlign: 'right', labelBold: true }); break;
    }
    const newElements = [...elements, newElement];
    setElements(newElements); pushHistory(newElements); setSelectedId(newElement.id);
  }, [elements, pushHistory]);

  const updateElement = useCallback((id: string, updates: Partial<TemplateElement>) => {
    setElements(prev => prev.map(el => el.id === id ? { ...el, ...updates } : el));
  }, []);

  const commitUpdate = useCallback((id: string, updates: Partial<TemplateElement>) => {
    const newElements = elements.map(el => el.id === id ? { ...el, ...updates } : el);
    setElements(newElements); pushHistory(newElements);
  }, [elements, pushHistory]);

  const removeElement = useCallback((id: string) => {
    const newElements = elements.filter(el => el.id !== id);
    setElements(newElements); pushHistory(newElements);
    if (selectedId === id) setSelectedId(null);
  }, [elements, selectedId, pushHistory]);

  const duplicateElement = useCallback((id: string) => {
    const index = elements.findIndex(el => el.id === id);
    if (index === -1) return;
    const copy = { ...elements[index], id: generateId() };
    const newElements = [...elements]; newElements.splice(index + 1, 0, copy);
    setElements(newElements); pushHistory(newElements); setSelectedId(copy.id);
  }, [elements, pushHistory]);

  const moveElement = useCallback((id: string, direction: 'up' | 'down') => {
    const index = elements.findIndex(el => el.id === id);
    if (index === -1) return;
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === elements.length - 1) return;
    const newElements = [...elements];
    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    [newElements[index], newElements[swapIndex]] = [newElements[swapIndex], newElements[index]];
    setElements(newElements); pushHistory(newElements);
  }, [elements, pushHistory]);

  const handleDragStart = (index: number) => { dragItem.current = index; };
  const handleDragEnter = (index: number) => { dragOverItem.current = index; };
  const handleDragEnd = () => {
    if (dragItem.current === null || dragOverItem.current === null || dragItem.current === dragOverItem.current) return;
    const newElements = [...elements];
    const draggedItem = newElements.splice(dragItem.current, 1)[0];
    newElements.splice(dragOverItem.current, 0, draggedItem);
    setElements(newElements); pushHistory(newElements);
    dragItem.current = null; dragOverItem.current = null;
  };

  const renderElement = (element: TemplateElement, preview: boolean) => {
    const marginStyle = { marginTop: `${element.marginTop || 0}px`, marginBottom: `${element.marginBottom || 0}px` };
    const borderStyle: React.CSSProperties = { ...marginStyle };
    if (element.borderTop) borderStyle.borderTop = '1px dashed #666';
    if (element.borderBottom) borderStyle.borderBottom = '1px dashed #666';

    switch (element.type) {
      case 'text':
        return (
          <div style={marginStyle} className={`${sizeClasses[element.size || 'sm']} ${element.align === 'center' ? 'text-center' : element.align === 'right' ? 'text-right' : 'text-left'} ${element.bold ? 'font-bold' : ''} ${element.italic ? 'italic' : ''}`}>
            {preview ? element.content : (
              <input type="text" value={element.content || ''} onChange={(e) => updateElement(element.id, { content: e.target.value })} onBlur={(e) => commitUpdate(element.id, { content: e.target.value })} className="w-full bg-transparent border-b border-dashed border-gray-300 focus:border-blue-500 outline-none text-inherit" placeholder="Ketik teks..." />
            )}
          </div>
        );
      case 'line': return <hr style={marginStyle} className="border-t border-dashed border-gray-500" />;
      case 'spacer': return <div style={{ height: `${(element.marginTop || 0) + (element.marginBottom || 0) || 8}px` }} />;
      case 'row':
        return (
          <div style={marginStyle} className="flex items-baseline text-[10px]">
            <span className={`${element.labelAlign === 'right' ? 'text-right' : ''} ${element.labelBold ? 'font-bold' : ''} flex-1`}>
              {preview ? element.label : (
                <input type="text" value={element.label || ''} onChange={(e) => updateElement(element.id, { label: e.target.value })} onBlur={(e) => commitUpdate(element.id, { label: e.target.value })} className="w-full bg-transparent border-b border-dashed border-gray-300 focus:border-blue-500 outline-none" placeholder="Label" />
              )}
            </span>
            {element.separator && <span className="px-1 flex-shrink-0">{element.separator}</span>}
            <span className={`${element.valueAlign === 'right' ? 'text-right' : ''} ${element.valueBold ? 'font-bold' : ''} flex-1`}>
              {preview ? element.value : (
                <input type="text" value={element.value || ''} onChange={(e) => updateElement(element.id, { value: e.target.value })} onBlur={(e) => commitUpdate(element.id, { value: e.target.value })} className="w-full bg-transparent border-b border-dashed border-gray-300 focus:border-blue-500 outline-none text-right" placeholder="Nilai" />
              )}
            </span>
          </div>
        );
      case 'total':
        return (
          <div style={borderStyle} className="flex items-center text-sm font-bold">
            <span className={`flex-1 ${element.labelAlign === 'right' ? 'text-right' : ''}`}>{element.label}</span>
            <span className={`flex-1 ${element.valueAlign === 'right' ? 'text-right' : ''}`}>{element.value}</span>
          </div>
        );
      case 'items-header':
        return (
          <div style={marginStyle} className="flex items-baseline text-[10px] font-bold border-b border-gray-500 pb-1">
            <span className="flex-1">{element.label}</span>
            <span className="flex-1 text-right">{element.value}</span>
          </div>
        );
      case 'items':
        return (
          <div style={marginStyle} className="border-b border-gray-300 pb-1">
            <div className={`text-[10px] ${element.bold ? 'font-bold' : ''}`}>
              {preview ? element.productName : (
                <input type="text" value={element.productName || ''} onChange={(e) => updateElement(element.id, { productName: e.target.value })} onBlur={(e) => commitUpdate(element.id, { productName: e.target.value })} className="w-full bg-transparent border-b border-dashed border-gray-300 focus:border-blue-500 outline-none" placeholder="Nama Produk" />
              )}
            </div>
            <div className="flex items-baseline text-[10px] mt-0.5">
              <span className="flex-1">{preview ? element.label : (
                <input type="text" value={element.label || ''} onChange={(e) => updateElement(element.id, { label: e.target.value })} onBlur={(e) => commitUpdate(element.id, { label: e.target.value })} className="w-full bg-transparent border-b border-dashed border-gray-300 focus:border-blue-500 outline-none" placeholder="qty x price" />
              )}</span>
              <span className="flex-1 text-right font-bold">{preview ? element.value : (
                <input type="text" value={element.value || ''} onChange={(e) => updateElement(element.id, { value: e.target.value })} onBlur={(e) => commitUpdate(element.id, { value: e.target.value })} className="w-full bg-transparent border-b border-dashed border-gray-300 focus:border-blue-500 outline-none text-right" placeholder="subtotal" />
              )}</span>
            </div>
          </div>
        );
      case 'items-footer':
        return (
          <div style={marginStyle} className="flex items-baseline text-[10px] border-t border-dashed border-gray-400 pt-1">
            <span className={`flex-1 ${element.labelBold ? 'font-bold' : ''}`}>
              {preview ? element.label : (
                <input type="text" value={element.label || ''} onChange={(e) => updateElement(element.id, { label: e.target.value })} onBlur={(e) => commitUpdate(element.id, { label: e.target.value })} className="w-full bg-transparent border-b border-dashed border-gray-300 focus:border-blue-500 outline-none" placeholder="Keterangan" />
              )}
            </span>
            {element.separator && <span className="px-1 flex-shrink-0">{element.separator}</span>}
            <span className={`flex-1 text-right ${element.valueBold ? 'font-bold' : ''}`}>
              {preview ? element.value : (
                <input type="text" value={element.value || ''} onChange={(e) => updateElement(element.id, { value: e.target.value })} onBlur={(e) => commitUpdate(element.id, { value: e.target.value })} className="w-full bg-transparent border-b border-dashed border-gray-300 focus:border-blue-500 outline-none text-right" placeholder="Nilai" />
              )}
            </span>
          </div>
        );
      default: return null;
    }
  };

  const selectedElement = elements.find(el => el.id === selectedId);

  // Save designer template - with clean serialization
  const handleSaveDesigner = async () => {
    if (!token) return;
    setSaving(true);
    try {
      // Clean elements - only include defined properties
      const cleanElements = elements.map(el => {
        const clean: Record<string, any> = { id: el.id, type: el.type };
        if (el.content !== undefined && el.content !== '') clean.content = el.content;
        if (el.align) clean.align = el.align;
        if (el.bold) clean.bold = el.bold;
        if (el.italic) clean.italic = el.italic;
        if (el.size) clean.size = el.size;
        if (el.label !== undefined && el.label !== '') clean.label = el.label;
        if (el.value !== undefined && el.value !== '') clean.value = el.value;
        if (el.labelAlign) clean.labelAlign = el.labelAlign;
        if (el.valueAlign) clean.valueAlign = el.valueAlign;
        if (el.labelBold) clean.labelBold = el.labelBold;
        if (el.valueBold) clean.valueBold = el.valueBold;
        if (el.separator) clean.separator = el.separator;
        if (el.marginTop) clean.marginTop = el.marginTop;
        if (el.marginBottom) clean.marginBottom = el.marginBottom;
        if (el.borderTop) clean.borderTop = el.borderTop;
        if (el.borderBottom) clean.borderBottom = el.borderBottom;
        if (el.productName !== undefined && el.productName !== '') clean.productName = el.productName;
        return clean;
      });

      const body = {
        name: templateName, paper_width: paperWidth, elements: cleanElements, is_default: false,
        header_text: '', footer_text: elements.find(e => e.type === 'text' && e.content?.includes('Terima kasih'))?.content || 'Terima kasih atas kunjungan Anda!',
        show_company_logo: true, show_company_name: true, show_company_address: true,
        show_cashier: true, show_tax_number: false, show_transaction_date: true, show_thank_you_message: true,
      };

      const url = editingId ? `${API_URL}/api/receipt-templates/${editingId}` : `${API_URL}/api/receipt-templates`;
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body)
      });

      if (res.ok) {
        fetchTemplates(); setActiveTab('list');
        setElements(createDefaultElements()); setTemplateName('Custom Template'); setEditingId(null);
        alert('Template berhasil disimpan!');
      } else {
        const err = await res.json();
        alert('Gagal menyimpan: ' + (err.message || 'Unknown error'));
      }
    } catch (error: any) {
      console.error('Save error:', error);
      alert('Gagal menyimpan: ' + (error.message || 'Unknown error'));
    } finally { setSaving(false); }
  };

  // Load template into designer - with proper normalization
  const openInDesigner = async (template: DesignerTemplate) => {
    setEditingId(template.id || null);
    setTemplateName(template.name);
    setPaperWidth(template.paper_width || 80);

    if (template.elements && template.elements.length > 0) {
      // Normalize loaded elements
      const normalized = template.elements.map(normalizeElement);
      setElements(normalized);
    } else {
      // Generate elements from legacy configuration
      const generated = generateElementsFromLegacyConfig({
        show_company_name: template.show_company_name,
        show_company_address: template.show_company_address,
        show_cashier: template.show_cashier,
        show_tax_number: template.show_tax_number,
        show_transaction_date: template.show_transaction_date,
        show_thank_you_message: template.show_thank_you_message,
        header_text: template.header_text,
        footer_text: template.footer_text,
      });
      setElements(generated);
    }
    setHistory([]); setHistoryIndex(-1); setSelectedId(null); setActiveTab('designer');
  };

  const resetDesigner = () => {
    setElements(createDefaultElements()); setTemplateName('Custom Template'); setPaperWidth(80);
    setEditingId(null); setSelectedId(null); setHistory([]); setHistoryIndex(-1);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Hapus template ini?')) return;
    try {
      await fetch(`${API_URL}/api/receipt-templates/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      fetchTemplates();
    } catch (error) { console.error('Delete error:', error); }
  };

  const handleLegacySave = async () => {
    try {
      const generatedElements = generateElementsFromLegacyConfig(legacyForm);
      const url = editingId ? `${API_URL}/api/receipt-templates/${editingId}` : `${API_URL}/api/receipt-templates`;
      const method = editingId ? 'PUT' : 'POST';
      const body = { ...legacyForm, elements: generatedElements };

      const res = await fetch(url, {
        method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body)
      });
      const data = await res.json();

      if (data.success) {
        setShowLegacyEditor(false); setEditingId(null);
        setLegacyForm({ name: '', header_text: '', footer_text: 'Terima kasih atas kunjungan Anda!', show_company_logo: true, show_company_name: true, show_company_address: true, show_cashier: true, show_tax_number: false, show_transaction_date: true, show_thank_you_message: true, paper_width: 80, is_default: false });
        fetchTemplates();
      } else {
        console.error('Save failed:', data);
      }
    } catch (error) { console.error('Save error:', error); }
  };

  const handleLegacyEdit = (template: DesignerTemplate) => {
    setEditingId(template.id || null);
    setLegacyForm({
      name: template.name, header_text: template.header_text || '', footer_text: template.footer_text || '',
      show_company_logo: template.show_company_logo ?? true, show_company_name: template.show_company_name ?? true,
      show_company_address: template.show_company_address ?? true, show_cashier: template.show_cashier ?? true,
      show_tax_number: template.show_tax_number ?? false, show_transaction_date: template.show_transaction_date ?? true,
      show_thank_you_message: template.show_thank_you_message ?? true, paper_width: template.paper_width || 80, is_default: template.is_default
    });
    setShowLegacyEditor(true);
  };

  const exportTemplate = () => {
    const data = JSON.stringify({ name: templateName, paper_width: paperWidth, elements }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url;
    a.download = `${templateName.replace(/\s+/g, '-').toLowerCase()}.json`; a.click();
    URL.revokeObjectURL(url);
  };

  const importTemplate = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        if (data.elements) {
          const normalized = data.elements.map(normalizeElement);
          setElements(normalized); setTemplateName(data.name || 'Imported'); setPaperWidth(data.paper_width || 80);
        }
      } catch { alert('File tidak valid'); }
    };
    reader.readAsText(file);
  };

  if (loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-gray-900 dark:text-white">Template Nota</h1><p className="text-gray-500 dark:text-gray-400 mt-1">Kelola desain dan format nota penjualan</p></div>
        <div className="flex gap-2">
          <button onClick={() => { resetDesigner(); setActiveTab('designer'); }} className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 text-sm font-medium"><Palette className="w-4 h-4" /> Designer Visual</button>
          <button onClick={() => { setEditingId(null); setShowLegacyEditor(true); setLegacyForm({ name: '', header_text: '', footer_text: 'Terima kasih atas kunjungan Anda!', show_company_logo: true, show_company_name: true, show_company_address: true, show_cashier: true, show_tax_number: false, show_transaction_date: true, show_thank_you_message: true, paper_width: 80, is_default: false }); }} className="flex items-center gap-2 px-4 py-2.5 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-xl hover:bg-gray-200 dark:hover:bg-gray-600 text-sm font-medium"><Plus className="w-4 h-4" /> Template Simpel</button>
        </div>
      </div>

      {activeTab === 'designer' ? (
        <div className="space-y-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-3 flex items-center gap-2 flex-wrap">
            <button onClick={() => setActiveTab('list')} className="px-3 py-1.5 text-sm bg-gray-100 dark:bg-gray-700 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600">← Kembali</button>
            <div className="w-px h-6 bg-gray-300 dark:bg-gray-600" />
            <button onClick={undo} disabled={historyIndex <= 0} className="p-1.5 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 disabled:opacity-30"><Undo className="w-4 h-4" /></button>
            <button onClick={redo} disabled={historyIndex >= history.length - 1} className="p-1.5 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 disabled:opacity-30"><Redo className="w-4 h-4" /></button>
            <div className="w-px h-6 bg-gray-300 dark:bg-gray-600" />
            <button onClick={() => setZoom(z => Math.max(50, z - 10))} className="p-1.5 rounded-lg bg-gray-100 dark:bg-gray-700"><ZoomOut className="w-4 h-4" /></button>
            <span className="text-xs text-gray-500 w-10 text-center">{zoom}%</span>
            <button onClick={() => setZoom(z => Math.min(150, z + 10))} className="p-1.5 rounded-lg bg-gray-100 dark:bg-gray-700"><ZoomIn className="w-4 h-4" /></button>
            <div className="w-px h-6 bg-gray-300 dark:bg-gray-600" />
            <label className="p-1.5 rounded-lg bg-gray-100 dark:bg-gray-700 cursor-pointer"><Upload className="w-4 h-4" /><input type="file" accept=".json" onChange={importTemplate} className="hidden" /></label>
            <button onClick={exportTemplate} className="p-1.5 rounded-lg bg-gray-100 dark:bg-gray-700"><Download className="w-4 h-4" /></button>
            <div className="w-px h-6 bg-gray-300 dark:bg-gray-600" />
            <button onClick={() => setShowPreview(!showPreview)} className={`px-3 py-1.5 rounded-lg text-sm ${showPreview ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-gray-700'}`}><Eye className="w-4 h-4 inline mr-1" /> {showPreview ? 'Edit' : 'Preview'}</button>
            <button onClick={handleSaveDesigner} disabled={saving} className="ml-auto flex items-center gap-2 px-4 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 text-sm"><Save className="w-4 h-4" /> {saving ? '...' : 'Simpan'}</button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="xl:col-span-3 space-y-3">
              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-3">
                <div className="flex gap-2 mb-3">
                  <input type="text" value={templateName} onChange={(e) => setTemplateName(e.target.value)} className="flex-1 px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700" placeholder="Nama template" />
                  <select value={paperWidth} onChange={(e) => setPaperWidth(Number(e.target.value))} className="px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700"><option value={58}>58mm</option><option value={80}>80mm</option></select>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['text', 'row', 'total', 'items-header', 'items', 'items-footer', 'line', 'spacer'] as ElementType[]).map(type => (
                    <button key={type} onClick={() => addElement(type)} className="flex items-center gap-1.5 px-2 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 text-xs">
                      {type === 'text' && <Type className="w-3.5 h-3.5" />}{type === 'row' && <Columns className="w-3.5 h-3.5" />}{type === 'total' && <AlignJustify className="w-3.5 h-3.5" />}{(type === 'items-header' || type === 'items' || type === 'items-footer') && <FileText className="w-3.5 h-3.5" />}{type === 'line' && <Minus className="w-3.5 h-3.5" />}{type === 'spacer' && <Maximize2 className="w-3.5 h-3.5" />}
                      {ELEMENT_LABELS[type]}
                    </button>
                  ))}
                </div>
              </div>

              {selectedElement && (
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-3 space-y-2">
                  <div className="flex items-center justify-between"><h4 className="text-xs font-medium text-gray-900 dark:text-white">Properti</h4><span className="text-[10px] px-1.5 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-full capitalize">{selectedElement.type === 'items' ? 'Item' : selectedElement.type === 'items-footer' ? 'Footer Item' : selectedElement.type}</span></div>
                  {selectedElement.type === 'text' && (
                    <>
                      <input type="text" value={selectedElement.content || ''} onChange={(e) => updateElement(selectedElement.id, { content: e.target.value })} onBlur={(e) => commitUpdate(selectedElement.id, { content: e.target.value })} className="w-full px-2 py-1.5 text-xs border rounded bg-white dark:bg-gray-700" placeholder="Konten" />
                      <select value={selectedElement.size || 'sm'} onChange={(e) => commitUpdate(selectedElement.id, { size: e.target.value as TemplateElement['size'] })} className="w-full px-2 py-1.5 text-xs border rounded bg-white dark:bg-gray-700"><option value="xs">9px</option><option value="sm">10px</option><option value="md">12px</option><option value="lg">14px</option><option value="xl">16px</option><option value="xxl">18px</option></select>
                      <div className="flex gap-1">
                        {[{ value: 'left', icon: AlignLeft }, { value: 'center', icon: AlignCenter }, { value: 'right', icon: AlignRight }].map(({ value, icon: Icon }) => (
                          <button key={value} onClick={() => commitUpdate(selectedElement.id, { align: value as 'left' | 'center' | 'right' })} className={`flex-1 p-1.5 rounded ${selectedElement.align === value ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}><Icon className="w-3.5 h-3.5 mx-auto" /></button>
                        ))}
                      </div>
                      <div className="flex gap-1">
                        <button onClick={() => commitUpdate(selectedElement.id, { bold: !selectedElement.bold })} className={`flex-1 p-1.5 rounded text-xs ${selectedElement.bold ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}><Bold className="w-3.5 h-3.5 mx-auto" /></button>
                        <button onClick={() => commitUpdate(selectedElement.id, { italic: !selectedElement.italic })} className={`flex-1 p-1.5 rounded text-xs ${selectedElement.italic ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}><Italic className="w-3.5 h-3.5 mx-auto" /></button>
                      </div>
                    </>
                  )}
                  {selectedElement.type === 'items' && (
                    <>
                      <input type="text" value={selectedElement.productName || ''} onChange={(e) => updateElement(selectedElement.id, { productName: e.target.value })} onBlur={(e) => commitUpdate(selectedElement.id, { productName: e.target.value })} className="w-full px-2 py-1.5 text-xs border rounded bg-white dark:bg-gray-700" placeholder="Nama Produk" />
                      <input type="text" value={selectedElement.label || ''} onChange={(e) => updateElement(selectedElement.id, { label: e.target.value })} onBlur={(e) => commitUpdate(selectedElement.id, { label: e.target.value })} className="w-full px-2 py-1.5 text-xs border rounded bg-white dark:bg-gray-700" placeholder="qty x price" />
                      <input type="text" value={selectedElement.value || ''} onChange={(e) => updateElement(selectedElement.id, { value: e.target.value })} onBlur={(e) => commitUpdate(selectedElement.id, { value: e.target.value })} className="w-full px-2 py-1.5 text-xs border rounded bg-white dark:bg-gray-700" placeholder="subtotal" />
                      <div className="flex gap-1">
                        <button onClick={() => commitUpdate(selectedElement.id, { valueBold: !selectedElement.valueBold })} className={`flex-1 p-1.5 rounded text-[10px] ${selectedElement.valueBold ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}>Subtotal Bold</button>
                      </div>
                    </>
                  )}
                  {selectedElement.type === 'items-footer' && (
                    <>
                      <input type="text" value={selectedElement.label || ''} onChange={(e) => updateElement(selectedElement.id, { label: e.target.value })} onBlur={(e) => commitUpdate(selectedElement.id, { label: e.target.value })} className="w-full px-2 py-1.5 text-xs border rounded bg-white dark:bg-gray-700" placeholder="Keterangan" />
                      <input type="text" value={selectedElement.value || ''} onChange={(e) => updateElement(selectedElement.id, { value: e.target.value })} onBlur={(e) => commitUpdate(selectedElement.id, { value: e.target.value })} className="w-full px-2 py-1.5 text-xs border rounded bg-white dark:bg-gray-700" placeholder="Nilai" />
                      <div className="flex gap-1">
                        <button onClick={() => commitUpdate(selectedElement.id, { labelBold: !selectedElement.labelBold })} className={`flex-1 p-1.5 rounded text-[10px] ${selectedElement.labelBold ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}>Label Bold</button>
                        <button onClick={() => commitUpdate(selectedElement.id, { valueBold: !selectedElement.valueBold })} className={`flex-1 p-1.5 rounded text-[10px] ${selectedElement.valueBold ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}>Nilai Bold</button>
                      </div>
                    </>
                  )}
                  {(selectedElement.type === 'row' || selectedElement.type === 'total' || selectedElement.type === 'items-header') && (
                    <>
                      <input type="text" value={selectedElement.label || ''} onChange={(e) => updateElement(selectedElement.id, { label: e.target.value })} onBlur={(e) => commitUpdate(selectedElement.id, { label: e.target.value })} className="w-full px-2 py-1.5 text-xs border rounded bg-white dark:bg-gray-700" placeholder="Label" />
                      <input type="text" value={selectedElement.value || ''} onChange={(e) => updateElement(selectedElement.id, { value: e.target.value })} onBlur={(e) => commitUpdate(selectedElement.id, { value: e.target.value })} className="w-full px-2 py-1.5 text-xs border rounded bg-white dark:bg-gray-700" placeholder="Nilai" />
                      {selectedElement.type === 'row' && <input type="text" value={selectedElement.separator || ''} onChange={(e) => commitUpdate(selectedElement.id, { separator: e.target.value })} className="w-full px-2 py-1.5 text-xs border rounded bg-white dark:bg-gray-700" placeholder="Pemisah" />}
                      <div className="grid grid-cols-2 gap-1">
                        <select value={selectedElement.labelAlign || 'left'} onChange={(e) => commitUpdate(selectedElement.id, { labelAlign: e.target.value as 'left' | 'right' })} className="px-2 py-1.5 text-xs border rounded bg-white dark:bg-gray-700"><option value="left">Label Kiri</option><option value="right">Label Kanan</option></select>
                        <select value={selectedElement.valueAlign || 'right'} onChange={(e) => commitUpdate(selectedElement.id, { valueAlign: e.target.value as 'left' | 'right' })} className="px-2 py-1.5 text-xs border rounded bg-white dark:bg-gray-700"><option value="left">Nilai Kiri</option><option value="right">Nilai Kanan</option></select>
                      </div>
                      <div className="flex gap-1">
                        <button onClick={() => commitUpdate(selectedElement.id, { labelBold: !selectedElement.labelBold })} className={`flex-1 p-1.5 rounded text-[10px] ${selectedElement.labelBold ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}>Label Bold</button>
                        <button onClick={() => commitUpdate(selectedElement.id, { valueBold: !selectedElement.valueBold })} className={`flex-1 p-1.5 rounded text-[10px] ${selectedElement.valueBold ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}>Nilai Bold</button>
                      </div>
                    </>
                  )}
                  <div className="grid grid-cols-2 gap-1">
                    <div><label className="text-[10px] text-gray-500">Margin Top</label><input type="number" value={selectedElement.marginTop || 0} onChange={(e) => commitUpdate(selectedElement.id, { marginTop: Number(e.target.value) })} className="w-full px-2 py-1 text-xs border rounded bg-white dark:bg-gray-700" min={0} /></div>
                    <div><label className="text-[10px] text-gray-500">Margin Bottom</label><input type="number" value={selectedElement.marginBottom || 0} onChange={(e) => commitUpdate(selectedElement.id, { marginBottom: Number(e.target.value) })} className="w-full px-2 py-1 text-xs border rounded bg-white dark:bg-gray-700" min={0} /></div>
                  </div>
                  <button onClick={() => removeElement(selectedElement.id)} className="w-full flex items-center justify-center gap-1 p-1.5 rounded bg-red-50 dark:bg-red-900/20 text-red-600 hover:bg-red-100 dark:hover:bg-red-900/30 text-xs"><Trash2 className="w-3.5 h-3.5" /> Hapus</button>
                </div>
              )}
            </div>

            <div className="xl:col-span-6">
              <div className="bg-gray-100 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
                <div className="flex justify-center overflow-auto">
                  <div ref={receiptRef} className={`bg-white text-black ${paperWidth === 58 ? 'w-[220px]' : 'w-[300px]'} p-3 shadow-lg`} style={{ fontFamily: '"Courier New", Courier, monospace', transform: `scale(${zoom / 100})`, transformOrigin: 'top center' }}>
                    {elements.map((element, index) => (
                      <div key={element.id} draggable={!showPreview} onDragStart={() => handleDragStart(index)} onDragEnter={() => handleDragEnter(index)} onDragEnd={handleDragEnd} onClick={() => !showPreview && setSelectedId(element.id)} className={`relative group cursor-pointer transition-all ${selectedId === element.id && !showPreview ? 'ring-2 ring-blue-500 ring-offset-1 bg-blue-50/20' : 'hover:bg-gray-50/50'}`}>
                        {!showPreview && (
                          <div className="absolute -left-10 top-0 flex flex-col gap-0.5 py-1">
                            <button onClick={(e) => { e.stopPropagation(); moveElement(element.id, 'up'); }} className="p-1 bg-white dark:bg-gray-700 shadow-sm rounded hover:bg-gray-100 dark:hover:bg-gray-600 border border-gray-200 dark:border-gray-600"><ArrowUp className="w-3 h-3" /></button>
                            <button onClick={(e) => { e.stopPropagation(); moveElement(element.id, 'down'); }} className="p-1 bg-white dark:bg-gray-700 shadow-sm rounded hover:bg-gray-100 dark:hover:bg-gray-600 border border-gray-200 dark:border-gray-600"><ArrowDown className="w-3 h-3" /></button>
                            <button onClick={(e) => { e.stopPropagation(); duplicateElement(element.id); }} className="p-1 bg-white dark:bg-gray-700 shadow-sm rounded hover:bg-gray-100 dark:hover:bg-gray-600 border border-gray-200 dark:border-gray-600"><Copy className="w-3 h-3" /></button>
                            <button onClick={(e) => { e.stopPropagation(); removeElement(element.id); }} className="p-1 bg-white dark:bg-gray-700 shadow-sm rounded hover:bg-red-50 dark:hover:bg-red-900/30 text-red-500 border border-gray-200 dark:border-gray-600"><Trash2 className="w-3 h-3" /></button>
                          </div>
                        )}
                        {renderElement(element, showPreview)}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="xl:col-span-3">
              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-3">
                <h4 className="text-xs font-medium text-gray-900 dark:text-white mb-2">Daftar Elemen ({elements.length})</h4>
                <div className="space-y-1 max-h-[500px] overflow-y-auto">
                  {elements.map((el, i) => (
                    <div key={el.id} onClick={() => setSelectedId(el.id)} className={`flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer text-xs ${selectedId === el.id ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600' : 'hover:bg-gray-50 dark:hover:bg-gray-700'}`}>
                      <GripVertical className="w-3 h-3 text-gray-400 shrink-0" />
                      <span className="truncate flex-1">{el.type === 'text' ? el.content : el.type === 'items' ? el.productName : el.type === 'row' ? `${el.label} → ${el.value}` : el.type === 'items-footer' ? `Footer: ${el.label}` : el.type}</span>
                      <span className="text-[10px] text-gray-400">#{i + 1}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.length === 0 ? (
            <div className="col-span-full bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 text-center py-12">
              <ReceiptText className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
              <p className="text-gray-500 dark:text-gray-400">Belum ada template nota</p>
              <button onClick={() => { resetDesigner(); setActiveTab('designer'); }} className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm">Buat Template Pertama</button>
            </div>
          ) : templates.map((template) => (
            <div key={template.id} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
              <div className="p-4 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between">
                <div><h3 className="font-medium">{template.name}</h3>{template.is_default && <span className="text-xs bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded-full">Default</span>}</div>
              </div>
              <div className="p-4 bg-gray-50 dark:bg-gray-700">
                <div className="bg-white dark:bg-gray-800 rounded-lg p-3 text-xs font-mono space-y-1">
                  {(template.elements && template.elements.length > 0) ? (
                    <>
                      {template.elements.slice(0, 10).map((el: TemplateElement, idx: number) => {
                        if (el.type === 'text') {
                          return <p key={idx} className={`${el.align === 'center' ? 'text-center' : el.align === 'right' ? 'text-right' : 'text-left'} ${el.bold ? 'font-bold' : ''}`}>{el.content}</p>;
                        }
                        if (el.type === 'line') {
                          return <hr key={idx} className="border-t border-dashed border-gray-300" />;
                        }
                        if (el.type === 'row') {
                          return (
                            <div key={idx} className="flex justify-between">
                              <span>{el.label}</span>
                              <span>{el.value}</span>
                            </div>
                          );
                        }
                        if (el.type === 'total') {
                          return (
                            <div key={idx} className="flex justify-between font-bold border-t border-dashed border-gray-300 pt-1">
                              <span>{el.label}</span>
                              <span>{el.value}</span>
                            </div>
                          );
                        }
                        if (el.type === 'items-header') {
                          return (
                            <div key={idx} className="flex justify-between font-bold border-b border-gray-500 pb-1">
                              <span>{el.label}</span>
                              <span>{el.value}</span>
                            </div>
                          );
                        }
                        if (el.type === 'items') {
                          return (
                            <div key={idx} className="border-b border-gray-300 pb-1">
                              <div className={el.bold ? 'font-bold' : ''}>{el.productName}</div>
                              <div className="flex justify-between">
                                <span>{el.label}</span>
                                <span className="font-bold">{el.value}</span>
                              </div>
                            </div>
                          );
                        }
                        if (el.type === 'items-footer') {
                          return (
                            <div key={idx} className="flex justify-between border-t border-dashed border-gray-300 pt-1">
                              <span className={el.labelBold ? 'font-bold' : ''}>{el.label}</span>
                              <span className={el.valueBold ? 'font-bold' : ''}>{el.value}</span>
                            </div>
                          );
                        }
                        if (el.type === 'spacer') {
                          return <div key={idx} className="h-2" />;
                        }
                        return null;
                      })}
                      {template.elements.length > 10 && <p className="text-center text-gray-400 italic">...dan {template.elements.length - 10} elemen lainnya</p>}
                    </>
                  ) : (
                    <>
                      <div className="text-center border-b border-dashed border-gray-300 pb-2 mb-2">
                        {template.show_company_name !== false && <p className="font-bold">NAMA TOKO</p>}
                        {template.show_company_address !== false && <p className="text-gray-500">Alamat Toko</p>}
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between"><span>Item 1</span><span>Rp 50.000</span></div>
                        <div className="flex justify-between"><span>Item 2</span><span>Rp 75.000</span></div>
                        <div className="border-t border-dashed border-gray-300 pt-1 mt-1"><div className="flex justify-between font-bold"><span>Total</span><span>Rp 125.000</span></div></div>
                      </div>
                      {template.show_thank_you_message !== false && <p className="text-center mt-2 text-gray-500">{template.footer_text || 'Terima kasih!'}</p>}
                    </>
                  )}
                </div>
                <div className="flex gap-2 mt-3">
                  <button onClick={() => openInDesigner(template)} className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-xs"><Palette className="w-3 h-3" /> Designer</button>
                  <button onClick={() => handleLegacyEdit(template)} className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-600 rounded-lg"><Edit className="w-4 h-4 text-blue-500" /></button>
                  <button onClick={() => handleDelete(template.id!)} className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-600 rounded-lg"><Trash2 className="w-4 h-4 text-red-500" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showLegacyEditor && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between">
              <h2 className="text-xl font-bold">{editingId ? 'Edit Template' : 'Template Baru'}</h2>
              <button onClick={() => setShowLegacyEditor(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div><label className="block text-sm font-medium mb-2">Nama Template</label><input type="text" value={legacyForm.name} onChange={(e) => setLegacyForm({ ...legacyForm, name: e.target.value })} className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl" placeholder="Template Default" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-sm font-medium mb-2">Header Text</label><textarea value={legacyForm.header_text} onChange={(e) => setLegacyForm({ ...legacyForm, header_text: e.target.value })} className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl" rows={2} /></div>
                <div><label className="block text-sm font-medium mb-2">Footer Text</label><textarea value={legacyForm.footer_text} onChange={(e) => setLegacyForm({ ...legacyForm, footer_text: e.target.value })} className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl" rows={2} /></div>
              </div>
              <div><label className="block text-sm font-medium mb-2">Lebar Kertas (mm)</label><select value={legacyForm.paper_width} onChange={(e) => setLegacyForm({ ...legacyForm, paper_width: parseInt(e.target.value) })} className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl"><option value={58}>58mm (Mini)</option><option value={80}>80mm (Standard)</option></select></div>
              <div className="space-y-3">
                <label className="block text-sm font-medium">Tampilkan di Nota</label>
                {[{ key: 'show_company_logo', label: 'Logo Perusahaan' }, { key: 'show_company_name', label: 'Nama Perusahaan' }, { key: 'show_company_address', label: 'Alamat Perusahaan' }, { key: 'show_cashier', label: 'Nama Kasir' }, { key: 'show_tax_number', label: 'NPWP / Tax Number' }, { key: 'show_transaction_date', label: 'Tanggal Transaksi' }, { key: 'show_thank_you_message', label: 'Pesan Terima Kasih' }].map(option => (
                  <label key={option.key} className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={legacyForm[option.key as keyof typeof legacyForm] as boolean} onChange={(e) => setLegacyForm({ ...legacyForm, [option.key]: e.target.checked })} className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500" /><span className="text-sm">{option.label}</span></label>
                ))}
              </div>
            </div>
            <div className="p-6 border-t border-gray-100 dark:border-gray-700 flex justify-end gap-3">
              <button onClick={() => setShowLegacyEditor(false)} className="px-4 py-2.5 border border-gray-200 dark:border-gray-600 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700">Batal</button>
              <button onClick={handleLegacySave} className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700"><Save className="w-4 h-4" /> Simpan</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}