'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/src/lib/auth-context';
import {
  Eye, Save, Type, AlignLeft, AlignCenter, AlignRight,
  Plus, Trash2, ArrowUp, ArrowDown, Columns, AlignJustify,
  Copy, Undo, Redo, ZoomIn, ZoomOut, GripVertical, Bold, Italic,
  Minus, Maximize2, Download, Upload, FileText, Settings2
} from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

type ElementType = 'text' | 'line' | 'spacer' | 'row' | 'total' | 'items-header' | 'items-footer' | 'items';

interface TemplateElement {
  id: string;
  type: ElementType;
  // Text properties
  content?: string;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
  italic?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl';
  // Row properties
  label?: string;
  value?: string;
  labelAlign?: 'left' | 'right';
  valueAlign?: 'left' | 'right';
  labelBold?: boolean;
  valueBold?: boolean;
  separator?: string;
  // Items element properties (2-row structure)
  productName?: string;
  productNameAlign?: 'left' | 'center' | 'right';
  productNameBold?: boolean;
  // Styling
  marginTop?: number;
  marginBottom?: number;
  paddingTop?: number;
  paddingBottom?: number;
  borderTop?: boolean;
  borderBottom?: boolean;
  // Dynamic placeholders
  isDynamic?: boolean;
  placeholder?: string;
}

interface ReceiptTemplate {
  id?: number;
  name: string;
  is_default: boolean;
  paper_width: number;
  elements: TemplateElement[];
}

const generateId = () => `el_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

const createDefaultElements = (): TemplateElement[] => [
  { id: generateId(), type: 'text', content: 'TOKO UNIVERSAL POS', align: 'center', bold: true, size: 'xxl', marginBottom: 2 },
  { id: generateId(), type: 'text', content: 'Jl. Contoh No. 123, Jakarta', align: 'center', bold: false, size: 'xs', marginBottom: 1 },
  { id: generateId(), type: 'text', content: 'Telp: 021-12345678', align: 'center', bold: false, size: 'xs', marginBottom: 4 },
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
  { id: generateId(), type: 'text', content: 'Terima kasih atas kunjungan Anda!', align: 'center', bold: false, size: 'sm', marginBottom: 2 },
  { id: generateId(), type: 'text', content: 'Barang yang sudah dibeli tidak dapat ditukar', align: 'center', bold: false, size: 'xs', marginBottom: 2 },
];

const ELEMENT_LABELS: Record<ElementType, string> = {
  text: 'Teks',
  line: 'Garis',
  spacer: 'Jarak',
  row: 'Baris Data',
  total: 'Total',
  'items-header': 'Header Item',
  'items-footer': 'Footer Item',
  items: 'Item',
};

export default function ReceiptDesignerPage() {
  const { token } = useAuth();
  const [templates, setTemplates] = useState<ReceiptTemplate[]>([]);
  const [elements, setElements] = useState<TemplateElement[]>(createDefaultElements);
  const [showPreview, setShowPreview] = useState(false);
  const [templateName, setTemplateName] = useState('Custom Template');
  const [paperWidth, setPaperWidth] = useState(80);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [history, setHistory] = useState<TemplateElement[][]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [showSettings, setShowSettings] = useState(false);
  const [loading, setLoading] = useState(true);
  const receiptRef = useRef<HTMLDivElement>(null);
  const dragItem = useRef<number | null>(null);
  const dragOverItem = useRef<number | null>(null);

  // Load templates on mount
  useEffect(() => {
    if (token) fetchTemplates();
  }, [token]);

  const fetchTemplates = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/receipt-templates`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setTemplates(data.data || []);
      }
    } catch (error) {
      console.error('Error fetching templates:', error);
    } finally {
      setLoading(false);
    }
  };

  // History management for undo/redo
  const pushHistory = useCallback((newElements: TemplateElement[]) => {
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      newHistory.push(JSON.parse(JSON.stringify(newElements)));
      return newHistory.slice(-50); // Keep last 50 states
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

  // Initialize history
  useEffect(() => {
    if (history.length === 0) {
      setHistory([JSON.parse(JSON.stringify(elements))]);
      setHistoryIndex(0);
    }
  }, []);

  // Element operations
  const addElement = useCallback((type: ElementType) => {
    const newElement: TemplateElement = {
      id: generateId(),
      type,
      marginTop: 0,
      marginBottom: type === 'line' ? 4 : type === 'spacer' ? 8 : 2,
      paddingTop: 0,
      paddingBottom: 0,
    };

    switch (type) {
      case 'text':
        Object.assign(newElement, { content: 'Teks Baru', align: 'left', bold: false, size: 'sm' });
        break;
      case 'row':
        Object.assign(newElement, { label: 'Label', value: 'Nilai', labelAlign: 'left', valueAlign: 'right', separator: ':' });
        break;
      case 'total':
        Object.assign(newElement, { label: 'TOTAL', value: '0', labelAlign: 'left', valueAlign: 'right', labelBold: true, valueBold: true });
        break;
      case 'items-header':
        Object.assign(newElement, { label: 'Item', value: 'Harga', labelAlign: 'left', valueAlign: 'right', labelBold: true, valueBold: true });
        break;
      case 'items-footer':
        Object.assign(newElement, { label: 'Keterangan', value: '', labelAlign: 'left', valueAlign: 'right', labelBold: true });
        break;
      case 'items':
        Object.assign(newElement, { 
          productName: 'Nama Produk', 
          productNameBold: false,
          productNameAlign: 'left',
          label: '1 x 50.000', 
          value: '50.000', 
          labelAlign: 'left', 
          valueAlign: 'right', 
          labelBold: false, 
          valueBold: true 
        });
        break;
    }

    const newElements = [...elements, newElement];
    setElements(newElements);
    pushHistory(newElements);
    setSelectedId(newElement.id);
  }, [elements, pushHistory]);

  const updateElement = useCallback((id: string, updates: Partial<TemplateElement>) => {
    const newElements = elements.map(el => el.id === id ? { ...el, ...updates } : el);
    setElements(newElements);
  }, [elements]);

  const commitUpdate = useCallback((id: string, updates: Partial<TemplateElement>) => {
    const newElements = elements.map(el => el.id === id ? { ...el, ...updates } : el);
    setElements(newElements);
    pushHistory(newElements);
  }, [elements, pushHistory]);

  const removeElement = useCallback((id: string) => {
    const newElements = elements.filter(el => el.id !== id);
    setElements(newElements);
    pushHistory(newElements);
    if (selectedId === id) setSelectedId(null);
  }, [elements, selectedId, pushHistory]);

  const duplicateElement = useCallback((id: string) => {
    const index = elements.findIndex(el => el.id === id);
    if (index === -1) return;
    const original = elements[index];
    const copy = { ...original, id: generateId() };
    const newElements = [...elements];
    newElements.splice(index + 1, 0, copy);
    setElements(newElements);
    pushHistory(newElements);
    setSelectedId(copy.id);
  }, [elements, pushHistory]);

  const moveElement = useCallback((id: string, direction: 'up' | 'down') => {
    const index = elements.findIndex(el => el.id === id);
    if (index === -1) return;
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === elements.length - 1) return;

    const newElements = [...elements];
    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    [newElements[index], newElements[swapIndex]] = [newElements[swapIndex], newElements[index]];
    setElements(newElements);
    pushHistory(newElements);
  }, [elements, pushHistory]);

  // Drag and drop
  const handleDragStart = (index: number) => {
    dragItem.current = index;
  };

  const handleDragEnter = (index: number) => {
    dragOverItem.current = index;
  };

  const handleDragEnd = () => {
    if (dragItem.current === null || dragOverItem.current === null) return;
    if (dragItem.current === dragOverItem.current) return;

    const newElements = [...elements];
    const draggedItem = newElements.splice(dragItem.current, 1)[0];
    newElements.splice(dragOverItem.current, 0, draggedItem);
    setElements(newElements);
    pushHistory(newElements);
    dragItem.current = null;
    dragOverItem.current = null;
  };

  // Template operations
  const handleSave = async () => {
    if (!token) return;
    setSaving(true);
    try {
      const response = await fetch(`${API_URL}/api/receipt-templates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: templateName, paper_width: paperWidth, elements, is_default: false })
      });
      if (response.ok) {
        fetchTemplates();
        alert('Template berhasil disimpan!');
      }
    } catch (error) {
      console.error('Error saving template:', error);
    } finally {
      setSaving(false);
    }
  };

  const loadTemplate = async (template: any) => {
    try {
      const response = await fetch(`${API_URL}/api/receipt-templates/${template.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setTemplateName(data.data.name);
        setPaperWidth(data.data.paper_width || 80);
        setElements(data.data.elements || createDefaultElements());
        setSelectedId(null);
      }
    } catch (error) {
      console.error('Error loading template:', error);
    }
  };

  const resetTemplate = () => {
    setElements(createDefaultElements());
    setTemplateName('Custom Template');
    setPaperWidth(80);
    setSelectedId(null);
  };

  // Export as JSON
  const exportTemplate = () => {
    const data = JSON.stringify({ name: templateName, paper_width: paperWidth, elements }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${templateName.replace(/\s+/g, '-').toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Import from JSON
  const importTemplate = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        if (data.elements) {
          setElements(data.elements);
          setTemplateName(data.name || 'Imported Template');
          setPaperWidth(data.paper_width || 80);
        }
      } catch (error) {
        alert('File tidak valid');
      }
    };
    reader.readAsText(file);
  };

  const selectedElement = elements.find(el => el.id === selectedId);

  // Size classes
  const sizeClasses: Record<string, string> = {
    xs: 'text-[9px] leading-tight',
    sm: 'text-[10px] leading-tight',
    md: 'text-xs leading-normal',
    lg: 'text-sm leading-normal',
    xl: 'text-base leading-normal',
    xxl: 'text-lg leading-tight',
  };

  // Render element
  const renderElement = (element: TemplateElement, preview: boolean) => {
    const marginStyle = { marginTop: `${element.marginTop || 0}px`, marginBottom: `${element.marginBottom || 0}px` };
    const paddingStyle = { paddingTop: `${element.paddingTop || 0}px`, paddingBottom: `${element.paddingBottom || 0}px` };
    const borderStyle: React.CSSProperties = {
      ...marginStyle,
      ...paddingStyle,
    };
    if (element.borderTop) borderStyle.borderTop = '1px dashed #666';
    if (element.borderBottom) borderStyle.borderBottom = '1px dashed #666';

    switch (element.type) {
      case 'text':
        return (
          <div style={marginStyle} className={`${sizeClasses[element.size || 'sm']} ${element.align === 'center' ? 'text-center' : element.align === 'right' ? 'text-right' : 'text-left'} ${element.bold ? 'font-bold' : ''} ${element.italic ? 'italic' : ''}`}>
            {preview ? element.content : (
              <input
                type="text"
                value={element.content || ''}
                onChange={(e) => updateElement(element.id, { content: e.target.value })}
                onBlur={(e) => commitUpdate(element.id, { content: e.target.value })}
                className="w-full bg-transparent border-b border-dashed border-gray-300 focus:border-blue-500 outline-none text-inherit"
                placeholder="Ketik teks..."
              />
            )}
          </div>
        );

      case 'line':
        return <hr style={marginStyle} className="border-t border-dashed border-gray-500" />;

      case 'spacer':
        return <div style={{ height: `${(element.marginTop || 0) + (element.marginBottom || 0) || 8}px` }} />;

      case 'row':
        return (
          <div style={marginStyle} className="flex items-baseline text-[10px]">
            <span className={`${element.labelAlign === 'right' ? 'text-right' : ''} ${element.labelBold ? 'font-bold' : ''} flex-1`}>
              {preview ? element.label : (
                <input
                  type="text"
                  value={element.label || ''}
                  onChange={(e) => updateElement(element.id, { label: e.target.value })}
                  onBlur={(e) => commitUpdate(element.id, { label: e.target.value })}
                  className="w-full bg-transparent border-b border-dashed border-gray-300 focus:border-blue-500 outline-none"
                  placeholder="Label"
                />
              )}
            </span>
            {element.separator && <span className="px-1 flex-shrink-0">{element.separator}</span>}
            <span className={`${element.valueAlign === 'right' ? 'text-right' : ''} ${element.valueBold ? 'font-bold' : ''} flex-1`}>
              {preview ? element.value : (
                <input
                  type="text"
                  value={element.value || ''}
                  onChange={(e) => updateElement(element.id, { value: e.target.value })}
                  onBlur={(e) => commitUpdate(element.id, { value: e.target.value })}
                  className="w-full bg-transparent border-b border-dashed border-gray-300 focus:border-blue-500 outline-none text-right"
                  placeholder="Nilai"
                />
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

      case 'items-footer':
        return (
          <div style={marginStyle} className="flex items-baseline text-[10px] border-t border-dashed border-gray-400 pt-1">
            <span className={`${element.labelAlign === 'right' ? 'text-right' : ''} ${element.labelBold ? 'font-bold' : ''} flex-1`}>
              {preview ? element.label : (
                <input
                  type="text"
                  value={element.label || ''}
                  onChange={(e) => updateElement(element.id, { label: e.target.value })}
                  onBlur={(e) => commitUpdate(element.id, { label: e.target.value })}
                  className="w-full bg-transparent border-b border-dashed border-gray-300 focus:border-blue-500 outline-none"
                  placeholder="Keterangan"
                />
              )}
            </span>
            {element.separator && <span className="px-1 flex-shrink-0">{element.separator}</span>}
            <span className={`${element.valueAlign === 'right' ? 'text-right' : ''} ${element.valueBold ? 'font-bold' : ''} flex-1`}>
              {preview ? element.value : (
                <input
                  type="text"
                  value={element.value || ''}
                  onChange={(e) => updateElement(element.id, { value: e.target.value })}
                  onBlur={(e) => commitUpdate(element.id, { value: e.target.value })}
                  className="w-full bg-transparent border-b border-dashed border-gray-300 focus:border-blue-500 outline-none text-right"
                  placeholder="Nilai"
                />
              )}
            </span>
          </div>
        );

      case 'items':
        return (
          <div style={marginStyle} className="border-b border-gray-300 pb-1">
            {/* Row 1: Nama produk */}
            <div className={`text-[10px] ${element.productNameBold ? 'font-bold' : ''} ${element.productNameAlign === 'center' ? 'text-center' : element.productNameAlign === 'right' ? 'text-right' : 'text-left'}`}>
              {preview ? element.productName : (
                <input
                  type="text"
                  value={element.productName || ''}
                  onChange={(e) => updateElement(element.id, { productName: e.target.value })}
                  onBlur={(e) => commitUpdate(element.id, { productName: e.target.value })}
                  className="w-full bg-transparent border-b border-dashed border-gray-300 focus:border-blue-500 outline-none"
                  placeholder="Nama Produk"
                />
              )}
            </div>
            {/* Row 2: qty x price ... subtotal */}
            <div className="flex items-baseline text-[10px] mt-0.5">
              <span className={`${element.labelAlign === 'right' ? 'text-right' : ''} ${element.labelBold ? 'font-bold' : ''} flex-1`}>
                {preview ? element.label : (
                  <input
                    type="text"
                    value={element.label || ''}
                    onChange={(e) => updateElement(element.id, { label: e.target.value })}
                    onBlur={(e) => commitUpdate(element.id, { label: e.target.value })}
                    className="w-full bg-transparent border-b border-dashed border-gray-300 focus:border-blue-500 outline-none"
                    placeholder="qty x price"
                  />
                )}
              </span>
              {element.separator && <span className="px-1 flex-shrink-0">{element.separator}</span>}
              <span className={`${element.valueAlign === 'right' ? 'text-right' : ''} ${element.valueBold ? 'font-bold' : ''} flex-1`}>
                {preview ? element.value : (
                  <input
                    type="text"
                    value={element.value || ''}
                    onChange={(e) => updateElement(element.id, { value: e.target.value })}
                    onBlur={(e) => commitUpdate(element.id, { value: e.target.value })}
                    className="w-full bg-transparent border-b border-dashed border-gray-300 focus:border-blue-500 outline-none text-right"
                    placeholder="subtotal"
                  />
                )}
              </span>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Desain Template Nota</h1>
          <p className="text-gray-500 dark:text-gray-400">Editor visual untuk membuat nota yang profesional</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Undo/Redo */}
          <button onClick={undo} disabled={historyIndex <= 0} className="p-2 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 disabled:opacity-30" title="Undo">
            <Undo className="w-4 h-4" />
          </button>
          <button onClick={redo} disabled={historyIndex >= history.length - 1} className="p-2 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 disabled:opacity-30" title="Redo">
            <Redo className="w-4 h-4" />
          </button>
          <div className="w-px h-6 bg-gray-300 dark:bg-gray-600" />
          {/* Zoom */}
          <button onClick={() => setZoom(z => Math.max(50, z - 10))} className="p-2 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600" title="Zoom Out">
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs text-gray-500 w-10 text-center">{zoom}%</span>
          <button onClick={() => setZoom(z => Math.min(150, z + 10))} className="p-2 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600" title="Zoom In">
            <ZoomIn className="w-4 h-4" />
          </button>
          <div className="w-px h-6 bg-gray-300 dark:bg-gray-600" />
          {/* Import/Export */}
          <label className="p-2 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 cursor-pointer" title="Import">
            <Upload className="w-4 h-4" />
            <input type="file" accept=".json" onChange={importTemplate} className="hidden" />
          </label>
          <button onClick={exportTemplate} className="p-2 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600" title="Export">
            <Download className="w-4 h-4" />
          </button>
          <div className="w-px h-6 bg-gray-300 dark:bg-gray-600" />
          {/* Preview */}
          <button onClick={() => setShowPreview(!showPreview)} className={`flex items-center gap-2 px-4 py-2 rounded-lg ${showPreview ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600'}`}>
            <Eye className="w-4 h-4" />
            <span className="hidden sm:inline">{showPreview ? 'Edit' : 'Preview'}</span>
          </button>
          {/* Save */}
          <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
            <Save className="w-4 h-4" />
            <span className="hidden sm:inline">{saving ? '...' : 'Simpan'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left Panel - Tools */}
        <div className="xl:col-span-3 space-y-4">
          {/* Templates */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-medium text-gray-900 dark:text-white text-sm">Template</h3>
              <button onClick={resetTemplate} className="text-xs text-blue-600 hover:text-blue-700">Reset</button>
            </div>
            <div className="space-y-1 max-h-32 overflow-y-auto mb-3">
              {templates.map(t => (
                <button key={t.id} onClick={() => loadTemplate(t)} className="w-full text-left px-3 py-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 text-sm truncate">
                  {t.name} {t.is_default && <span className="text-xs text-blue-600">(Default)</span>}
                </button>
              ))}
              {templates.length === 0 && <p className="text-xs text-gray-500 py-2">Belum ada template</p>}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                className="flex-1 px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700"
                placeholder="Nama template"
              />
              <select
                value={paperWidth}
                onChange={(e) => setPaperWidth(Number(e.target.value))}
                className="px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700"
              >
                <option value={58}>58mm</option>
                <option value={80}>80mm</option>
              </select>
            </div>
          </div>

          {/* Add Elements */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
            <h3 className="font-medium text-gray-900 dark:text-white text-sm mb-3">Tambah Elemen</h3>
            <div className="grid grid-cols-2 gap-2">
              {(['text', 'row', 'total', 'items-header', 'items', 'items-footer', 'line', 'spacer'] as ElementType[]).map(type => (
                <button
                  key={type}
                  onClick={() => addElement(type)}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 text-sm transition-colors"
                >
                  {type === 'text' && <Type className="w-4 h-4" />}
                  {type === 'row' && <Columns className="w-4 h-4" />}
                  {type === 'total' && <AlignJustify className="w-4 h-4" />}
                  {(type === 'items-header' || type === 'items' || type === 'items-footer') && <FileText className="w-4 h-4" />}
                  {type === 'line' && <Minus className="w-4 h-4" />}
                  {type === 'spacer' && <Maximize2 className="w-4 h-4" />}
                  {ELEMENT_LABELS[type]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Center - Receipt Preview */}
        <div className="xl:col-span-6">
          <div className="bg-gray-100 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
            <div className="flex justify-center overflow-auto">
              <div
                ref={receiptRef}
                className={`bg-white text-black ${paperWidth === 58 ? 'w-[220px]' : 'w-[300px]'} p-3 shadow-lg`}
                style={{ fontFamily: '"Courier New", Courier, monospace', transform: `scale(${zoom / 100})`, transformOrigin: 'top center' }}
              >
                {elements.map((element, index) => (
                  <div
                    key={element.id}
                    draggable={!showPreview}
                    onDragStart={() => handleDragStart(index)}
                    onDragEnter={() => handleDragEnter(index)}
                    onDragEnd={handleDragEnd}
                    onClick={() => !showPreview && setSelectedId(element.id)}
                    className={`relative group cursor-pointer transition-all ${
                      selectedId === element.id && !showPreview ? 'ring-2 ring-blue-500 ring-offset-1 bg-blue-50/20' : 'hover:bg-gray-50/50'
                    }`}
                  >
                    {/* Drag handle & controls */}
                    {!showPreview && (
                      <div className="absolute -left-8 top-1/2 -translate-y-1/2 hidden group-hover:flex flex-col items-center gap-0.5">
                        <GripVertical className="w-3 h-3 text-gray-400" />
                      </div>
                    )}
                    {!showPreview && (
                      <div className="absolute -right-16 top-0 hidden group-hover:flex flex-col gap-0.5 z-10">
                        <button onClick={(e) => { e.stopPropagation(); moveElement(element.id, 'up'); }} className="p-1 hover:bg-gray-200 rounded" title="Naik">
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); moveElement(element.id, 'down'); }} className="p-1 hover:bg-gray-200 rounded" title="Turun">
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); duplicateElement(element.id); }} className="p-1 hover:bg-gray-200 rounded" title="Duplikat">
                          <Copy className="w-3 h-3" />
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); removeElement(element.id); }} className="p-1 hover:bg-red-100 rounded text-red-500" title="Hapus">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                    {renderElement(element, showPreview)}
                  </div>
                ))}
              </div>
            </div>
            <p className="text-xs text-gray-400 mt-4 text-center">
              {showPreview ? 'Mode Preview' : 'Klik elemen untuk edit • Drag untuk mengubah urutan • Hover untuk aksi'}
            </p>
          </div>
        </div>

        {/* Right Panel - Properties */}
        <div className="xl:col-span-3">
          {selectedElement ? (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium text-gray-900 dark:text-white text-sm">Properti</h3>
                <span className="text-xs px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-full capitalize">{selectedElement.type === 'items' ? 'Item' : selectedElement.type === 'items-footer' ? 'Footer Item' : selectedElement.type === 'items-header' ? 'Header Item' : selectedElement.type}</span>
              </div>

              {/* Text properties */}
              {selectedElement.type === 'text' && (
                <>
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Konten</label>
                    <input type="text" value={selectedElement.content || ''} onChange={(e) => updateElement(selectedElement.id, { content: e.target.value })} onBlur={(e) => commitUpdate(selectedElement.id, { content: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700" />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Ukuran</label>
                    <select value={selectedElement.size || 'sm'} onChange={(e) => commitUpdate(selectedElement.id, { size: e.target.value as TemplateElement['size'] })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700">
                      <option value="xs">9px - Sangat Kecil</option>
                      <option value="sm">10px - Kecil</option>
                      <option value="md">12px - Sedang</option>
                      <option value="lg">14px - Besar</option>
                      <option value="xl">16px - Sangat Besar</option>
                      <option value="xxl">18px - Extra Besar</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Align</label>
                    <div className="flex gap-1">
                      {[
                        { value: 'left', icon: AlignLeft },
                        { value: 'center', icon: AlignCenter },
                        { value: 'right', icon: AlignRight }
                      ].map(({ value, icon: Icon }) => (
                        <button key={value} onClick={() => commitUpdate(selectedElement.id, { align: value as 'left' | 'center' | 'right' })} className={`flex-1 p-2 rounded-lg ${selectedElement.align === value ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}>
                          <Icon className="w-4 h-4 mx-auto" />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => commitUpdate(selectedElement.id, { bold: !selectedElement.bold })} className={`flex-1 flex items-center justify-center gap-1 p-2 rounded-lg text-sm ${selectedElement.bold ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}>
                      <Bold className="w-4 h-4" /> B
                    </button>
                    <button onClick={() => commitUpdate(selectedElement.id, { italic: !selectedElement.italic })} className={`flex-1 flex items-center justify-center gap-1 p-2 rounded-lg text-sm ${selectedElement.italic ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}>
                      <Italic className="w-4 h-4" /> I
                    </button>
                  </div>
                </>
              )}

              {/* Items-header properties */}
              {selectedElement.type === 'items-header' && (
                <>
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Label (Kiri)</label>
                    <input type="text" value={selectedElement.label || ''} onChange={(e) => updateElement(selectedElement.id, { label: e.target.value })} onBlur={(e) => commitUpdate(selectedElement.id, { label: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700" />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Nilai (Kanan)</label>
                    <input type="text" value={selectedElement.value || ''} onChange={(e) => updateElement(selectedElement.id, { value: e.target.value })} onBlur={(e) => commitUpdate(selectedElement.id, { value: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700" />
                  </div>
                </>
              )}

              {/* Items element properties (2-row structure) */}
              {selectedElement.type === 'items' && (
                <>
                  <div className="pb-2 border-b border-gray-200 dark:border-gray-700">
                    <h4 className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">Baris 1 - Nama Produk</h4>
                    <div>
                      <label className="text-xs text-gray-500 mb-1 block">Nama Produk</label>
                      <input type="text" value={selectedElement.productName || ''} onChange={(e) => updateElement(selectedElement.id, { productName: e.target.value })} onBlur={(e) => commitUpdate(selectedElement.id, { productName: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700" />
                    </div>
                    <div className="mt-2">
                      <label className="text-xs text-gray-500 mb-1 block">Align Nama Produk</label>
                      <div className="flex gap-1">
                        {[
                          { value: 'left', icon: AlignLeft },
                          { value: 'center', icon: AlignCenter },
                          { value: 'right', icon: AlignRight }
                        ].map(({ value, icon: Icon }) => (
                          <button key={value} onClick={() => commitUpdate(selectedElement.id, { productNameAlign: value as 'left' | 'center' | 'right' })} className={`flex-1 p-2 rounded-lg ${selectedElement.productNameAlign === value ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}>
                            <Icon className="w-4 h-4 mx-auto" />
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="mt-2">
                      <button onClick={() => commitUpdate(selectedElement.id, { productNameBold: !selectedElement.productNameBold })} className={`w-full flex items-center justify-center gap-1 p-2 rounded-lg text-sm ${selectedElement.productNameBold ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}>
                        <Bold className="w-4 h-4" /> Nama Produk Bold
                      </button>
                    </div>
                  </div>
                  <div className="pt-2">
                    <h4 className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">Baris 2 - Qty x Price / Subtotal</h4>
                    <div>
                      <label className="text-xs text-gray-500 mb-1 block">Qty x Price</label>
                      <input type="text" value={selectedElement.label || ''} onChange={(e) => updateElement(selectedElement.id, { label: e.target.value })} onBlur={(e) => commitUpdate(selectedElement.id, { label: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700" placeholder="1 x 50.000" />
                    </div>
                    <div className="mt-2">
                      <label className="text-xs text-gray-500 mb-1 block">Subtotal</label>
                      <input type="text" value={selectedElement.value || ''} onChange={(e) => updateElement(selectedElement.id, { value: e.target.value })} onBlur={(e) => commitUpdate(selectedElement.id, { value: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700" />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 mb-1 block">Pemisah</label>
                      <input type="text" value={selectedElement.separator || ''} onChange={(e) => commitUpdate(selectedElement.id, { separator: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700" placeholder=": atau - (opsional)" />
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-2">
                      <div>
                        <label className="text-xs text-gray-500 mb-1 block">Align Qty x Price</label>
                        <select value={selectedElement.labelAlign || 'left'} onChange={(e) => commitUpdate(selectedElement.id, { labelAlign: e.target.value as 'left' | 'right' })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700">
                          <option value="left">Kiri</option>
                          <option value="right">Kanan</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-xs text-gray-500 mb-1 block">Align Subtotal</label>
                        <select value={selectedElement.valueAlign || 'right'} onChange={(e) => commitUpdate(selectedElement.id, { valueAlign: e.target.value as 'left' | 'right' })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700">
                          <option value="left">Kiri</option>
                          <option value="right">Kanan</option>
                        </select>
                      </div>
                    </div>
                    <div className="flex gap-2 mt-2">
                      <button onClick={() => commitUpdate(selectedElement.id, { labelBold: !selectedElement.labelBold })} className={`flex-1 p-2 rounded-lg text-xs ${selectedElement.labelBold ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}>
                        Qty x Price Bold
                      </button>
                      <button onClick={() => commitUpdate(selectedElement.id, { valueBold: !selectedElement.valueBold })} className={`flex-1 p-2 rounded-lg text-xs ${selectedElement.valueBold ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}>
                        Subtotal Bold
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* Items-footer properties */}
              {selectedElement.type === 'items-footer' && (
                <>
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Label</label>
                    <input type="text" value={selectedElement.label || ''} onChange={(e) => updateElement(selectedElement.id, { label: e.target.value })} onBlur={(e) => commitUpdate(selectedElement.id, { label: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700" placeholder="Keterangan" />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Nilai</label>
                    <input type="text" value={selectedElement.value || ''} onChange={(e) => updateElement(selectedElement.id, { value: e.target.value })} onBlur={(e) => commitUpdate(selectedElement.id, { value: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700" placeholder="Nilai" />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Pemisah</label>
                    <input type="text" value={selectedElement.separator || ''} onChange={(e) => commitUpdate(selectedElement.id, { separator: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700" placeholder=": atau -" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs text-gray-500 mb-1 block">Align Label</label>
                      <select value={selectedElement.labelAlign || 'left'} onChange={(e) => commitUpdate(selectedElement.id, { labelAlign: e.target.value as 'left' | 'right' })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700">
                        <option value="left">Kiri</option>
                        <option value="right">Kanan</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 mb-1 block">Align Nilai</label>
                      <select value={selectedElement.valueAlign || 'right'} onChange={(e) => commitUpdate(selectedElement.id, { valueAlign: e.target.value as 'left' | 'right' })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700">
                        <option value="left">Kiri</option>
                        <option value="right">Kanan</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => commitUpdate(selectedElement.id, { labelBold: !selectedElement.labelBold })} className={`flex-1 p-2 rounded-lg text-xs ${selectedElement.labelBold ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}>
                      Label Bold
                    </button>
                    <button onClick={() => commitUpdate(selectedElement.id, { valueBold: !selectedElement.valueBold })} className={`flex-1 p-2 rounded-lg text-xs ${selectedElement.valueBold ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}>
                      Nilai Bold
                    </button>
                  </div>
                </>
              )}

              {/* Row/Total properties */}
              {(selectedElement.type === 'row' || selectedElement.type === 'total') && (
                <>
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Label</label>
                    <input type="text" value={selectedElement.label || ''} onChange={(e) => updateElement(selectedElement.id, { label: e.target.value })} onBlur={(e) => commitUpdate(selectedElement.id, { label: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700" />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Nilai</label>
                    <input type="text" value={selectedElement.value || ''} onChange={(e) => updateElement(selectedElement.id, { value: e.target.value })} onBlur={(e) => commitUpdate(selectedElement.id, { value: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700" />
                  </div>
                  {selectedElement.type === 'row' && (
                    <div>
                      <label className="text-xs text-gray-500 mb-1 block">Pemisah</label>
                      <input type="text" value={selectedElement.separator || ''} onChange={(e) => commitUpdate(selectedElement.id, { separator: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700" placeholder=": atau -" />
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs text-gray-500 mb-1 block">Align Label</label>
                      <select value={selectedElement.labelAlign || 'left'} onChange={(e) => commitUpdate(selectedElement.id, { labelAlign: e.target.value as 'left' | 'right' })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700">
                        <option value="left">Kiri</option>
                        <option value="right">Kanan</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 mb-1 block">Align Nilai</label>
                      <select value={selectedElement.valueAlign || 'right'} onChange={(e) => commitUpdate(selectedElement.id, { valueAlign: e.target.value as 'left' | 'right' })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700">
                        <option value="left">Kiri</option>
                        <option value="right">Kanan</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => commitUpdate(selectedElement.id, { labelBold: !selectedElement.labelBold })} className={`flex-1 p-2 rounded-lg text-xs ${selectedElement.labelBold ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}>
                      Label Bold
                    </button>
                    <button onClick={() => commitUpdate(selectedElement.id, { valueBold: !selectedElement.valueBold })} className={`flex-1 p-2 rounded-lg text-xs ${selectedElement.valueBold ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}>
                      Nilai Bold
                    </button>
                  </div>
                </>
              )}

              {/* Spacing */}
              <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                <h4 className="text-xs text-gray-500 mb-2">Spacing (px)</h4>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-gray-500">Margin Top</label>
                    <input type="number" value={selectedElement.marginTop || 0} onChange={(e) => commitUpdate(selectedElement.id, { marginTop: Number(e.target.value) })} className="w-full px-2 py-1.5 text-sm border rounded bg-white dark:bg-gray-700" min={0} />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Margin Bottom</label>
                    <input type="number" value={selectedElement.marginBottom || 0} onChange={(e) => commitUpdate(selectedElement.id, { marginBottom: Number(e.target.value) })} className="w-full px-2 py-1.5 text-sm border rounded bg-white dark:bg-gray-700" min={0} />
                  </div>
                </div>
              </div>

              {/* Borders */}
              <div className="flex gap-2">
                <button onClick={() => commitUpdate(selectedElement.id, { borderTop: !selectedElement.borderTop })} className={`flex-1 p-2 rounded-lg text-xs ${selectedElement.borderTop ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}>
                  Border Atas
                </button>
                <button onClick={() => commitUpdate(selectedElement.id, { borderBottom: !selectedElement.borderBottom })} className={`flex-1 p-2 rounded-lg text-xs ${selectedElement.borderBottom ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-gray-700'}`}>
                  Border Bawah
                </button>
              </div>

              {/* Delete */}
              <button onClick={() => removeElement(selectedElement.id)} className="w-full flex items-center justify-center gap-2 p-2 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 hover:bg-red-100 dark:hover:bg-red-900/30 text-sm">
                <Trash2 className="w-4 h-4" /> Hapus Elemen
              </button>
            </div>
          ) : (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 text-center">
              <p className="text-sm text-gray-500">Klik elemen pada nota untuk mengedit properti</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}