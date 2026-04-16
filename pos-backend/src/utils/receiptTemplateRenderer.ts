/**
 * Receipt Template Renderer
 * Renders dynamic receipt templates from JSON elements into printable text
 * for RawBT and other thermal printer integrations
 */

// Element types supported in the receipt designer
export interface TemplateElement {
  id: string;
  type: 'text' | 'line' | 'spacer' | 'row' | 'total' | 'items-header' | 'items-footer';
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
  paddingTop?: number;
  paddingBottom?: number;
  borderTop?: boolean;
  borderBottom?: boolean;
  isDynamic?: boolean;
  placeholder?: string;
}

// Receipt data context for rendering
export interface ReceiptContext {
  company: {
    name: string;
    email?: string;
    phone?: string;
    address?: string;
    tax_number?: string;
    logo_url?: string;
  };
  store: {
    name: string;
    address?: string;
    phone?: string;
    email?: string;
  };
  transaction: {
    transaction_number: string;
    created_at: string | Date | Date;
    cashier_name?: string;
    customer_name?: string;
    subtotal: number;
    discount_amount?: number;
    tax_amount?: number;
    total_amount: number;
    payment_method: string;
    payment_amount: number;
    change_amount: number;
    status: string;
    notes?: string;
  };
  items: Array<{
    product_name?: string;
    name?: string;
    sku?: string;
    quantity: number;
    unit_price: number;
    price?: number;
    discount_amount?: number;
    subtotal?: number;
  }>;
  template: {
    name?: string;
    header_text?: string;
    footer_text?: string;
    paper_width?: number;
  };
}

// Paper width configurations
const PAPER_WIDTH_CONFIG: Record<number, { chars: number; maxChars: number }> = {
  58: { chars: 32, maxChars: 32 },
  80: { chars: 48, maxChars: 48 },
};

/**
 * Format number with Indonesian locale
 */
const formatNumber = (amount: number): string => {
  return new Intl.NumberFormat('id-ID').format(amount);
};

/**
 * Format currency (Rp)
 */
const formatCurrency = (amount: number): string => {
  return `Rp ${formatNumber(amount)}`;
};

/**
 * Pad text with alignment
 */
const padText = (text: string, width: number, align: 'left' | 'center' | 'right' = 'left'): string => {
  const textLen = text.length;
  const padding = Math.max(0, width - textLen);
  
  if (align === 'center') {
    const leftPad = Math.floor(padding / 2);
    const rightPad = padding - leftPad;
    return ' '.repeat(leftPad) + text + ' '.repeat(rightPad);
  } else if (align === 'right') {
    return ' '.repeat(padding) + text;
  }
  return text;
};

/**
 * Get line width based on paper width
 */
const getLineWidth = (paperWidth: number): number => {
  return PAPER_WIDTH_CONFIG[paperWidth]?.chars || 32;
};

/**
 * Generate separator line
 */
const generateSeparator = (paperWidth: number, char: string = '-'): string => {
  return char.repeat(getLineWidth(paperWidth));
};

/**
 * Generate double separator line
 */
const generateDoubleSeparator = (paperWidth: number): string => {
  return '='.repeat(getLineWidth(paperWidth));
};

/**
 * Replace placeholders in text with actual values
 */
const replacePlaceholders = (text: string, context: ReceiptContext): string => {
  if (!text) return '';
  
  const { company, store, transaction } = context;
  
  // Company placeholders
  text = text
    .replace(/\{\{company_name\}\}/g, company.name || '')
    .replace(/\{\{company_address\}\}/g, company.address || '')
    .replace(/\{\{company_phone\}\}/g, company.phone || '')
    .replace(/\{\{company_email\}\}/g, company.email || '')
    .replace(/\{\{company_tax_number\}\}/g, company.tax_number || '');
  
  // Store placeholders
  text = text
    .replace(/\{\{store_name\}\}/g, store.name || '')
    .replace(/\{\{store_address\}\}/g, store.address || '')
    .replace(/\{\{store_phone\}\}/g, store.phone || '')
    .replace(/\{\{store_email\}\}/g, store.email || '');
  
  // Transaction placeholders
  text = text
    .replace(/\{\{transaction_number\}\}/g, transaction.transaction_number || '')
    .replace(/\{\{cashier_name\}\}/g, transaction.cashier_name || '')
    .replace(/\{\{customer_name\}\}/g, transaction.customer_name || '-')
    .replace(/\{\{date\}\}/g, formatDate(transaction.created_at))
    .replace(/\{\{datetime\}\}/g, formatDateTime(transaction.created_at));
  
  // Financial placeholders
  text = text
    .replace(/\{\{subtotal\}\}/g, formatCurrency(transaction.subtotal))
    .replace(/\{\{discount\}\}/g, formatCurrency(transaction.discount_amount || 0))
    .replace(/\{\{tax\}\}/g, formatCurrency(transaction.tax_amount || 0))
    .replace(/\{\{total\}\}/g, formatCurrency(transaction.total_amount))
    .replace(/\{\{payment_amount\}\}/g, formatCurrency(transaction.payment_amount))
    .replace(/\{\{change\}\}/g, formatCurrency(transaction.change_amount))
    .replace(/\{\{payment_method\}\}/g, formatPaymentMethod(transaction.payment_method));
  
  // Legacy placeholders (backward compatibility) - sample strings from Receipt Designer
  text = text
    .replace(/NAMA TOKO/g, store.name || company.name)
    .replace(/Jl\. Contoh No\. 123, Jakarta/g, store.address || company.address || '')
    .replace(/Telp: 021-12345678/g, store.phone || company.phone ? `Telp: ${store.phone || company.phone}` : '')
    // Row sample data - these get replaced with actual values
    .replace(/^TRX-20240101-001$/g, transaction.transaction_number || '')
    .replace(/^01\/01\/2024 14:30$/g, formatDateTime(transaction.created_at))
    .replace(/^John Doe$/g, transaction.cashier_name || '')
    .replace(/^70\.000$/g, formatNumber(transaction.subtotal || 0))
    .replace(/^7\.700$/g, formatNumber(transaction.tax_amount || 0))
    .replace(/^72\.700$/g, formatNumber(transaction.total_amount || 0))
    .replace(/^100\.000$/g, formatNumber(transaction.payment_amount || 0))
    .replace(/^27\.300$/g, formatNumber(transaction.change_amount || 0))
    .replace(/^-5\.000$/g, formatNumber(transaction.discount_amount || 0))
    // Row labels - translate English to Indonesian
    .replace(/^No\. Transaksi$/g, 'No')
    .replace(/^Tanggal$/g, 'Date')
    .replace(/^Kasir$/g, 'Cashier');
  
  return text;
};

/**
 * Format date to Indonesian locale
 */
const formatDate = (date: string | Date): string => {
  if (!date) return '';
  try {
    const d = typeof date === 'string' ? new Date(date) : date;
    return d.toLocaleDateString('id-ID', { 
      day: '2-digit', 
      month: '2-digit', 
      year: 'numeric' 
    } as Intl.DateTimeFormatOptions);
  } catch {
    return '';
  }
};

/**
 * Format datetime to Indonesian locale
 */
const formatDateTime = (date: string | Date): string => {
  if (!date) return '';
  try {
    const d = typeof date === 'string' ? new Date(date) : date;
    return d.toLocaleString('id-ID', { 
      day: '2-digit', 
      month: '2-digit', 
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '';
  }
};

/**
 * Format payment method to display text
 */
const formatPaymentMethod = (method: string): string => {
  const methods: Record<string, string> = {
    cash: 'Tunai',
    card: 'Kartu',
    qris: 'QRIS',
    ewallet: 'E-Wallet',
  };
  return methods[method] || method || '';
};

/**
 * Calculate item row width allocation
 */
const getItemColumns = (paperWidth: number): { nameWidth: number; priceWidth: number; totalWidth: number } => {
  const lineWidth = getLineWidth(paperWidth);
  
  if (paperWidth === 58) {
    return { nameWidth: 18, priceWidth: 14, totalWidth: lineWidth };
  }
  return { nameWidth: 28, priceWidth: 20, totalWidth: lineWidth };
};

/**
 * Render text element
 */
const renderTextElement = (element: TemplateElement, context: ReceiptContext, paperWidth: number): string[] => {
  const lines: string[] = [];
  const content = replacePlaceholders(element.content || '', context);
  
  if (!content.trim()) return lines;
  
  const align = element.align || 'left';
  const lineWidth = getLineWidth(paperWidth);
  
  // Apply alignment
  const centeredContent = padText(content, lineWidth, align as 'left' | 'center' | 'right');
  lines.push(centeredContent);
  
  return lines;
};

/**
 * Render row element (label : value format)
 * Intelligently maps labels to actual transaction data
 * Detects and replaces hardcoded sample values with actual transaction data
 */
const renderRowElement = (element: TemplateElement, context: ReceiptContext, paperWidth: number): string[] => {
  const lines: string[] = [];
  const lineWidth = getLineWidth(paperWidth);
  
  const rawLabel = (element.label || '').trim().toLowerCase();
  const rawValue = (element.value || '').trim();
  
  // Map label keywords to actual transaction data
  let resolvedValue = '';
  const { transaction } = context;
  
  // Check keywords in order of priority
  if (rawLabel.includes('transaction') || rawLabel.includes('no.')) {
    resolvedValue = transaction.transaction_number || '';
  } else if (rawLabel.includes('tanggal') || rawLabel.includes('date') || rawLabel.includes('time')) {
    resolvedValue = formatDateTime(transaction.created_at);
  } else if (rawLabel.includes('kasir') || rawLabel.includes('cashier')) {
    resolvedValue = transaction.cashier_name || '';
  } else if (rawLabel.includes('pelanggan') || rawLabel.includes('customer')) {
    resolvedValue = transaction.customer_name || '-';
  } else if (rawLabel.includes('subtotal')) {
    resolvedValue = formatCurrency(transaction.subtotal);
  } else if (rawLabel.includes('pajak') || rawLabel.includes('tax')) {
    resolvedValue = formatCurrency(transaction.tax_amount || 0);
  } else if (rawLabel.includes('diskon') || rawLabel.includes('discount')) {
    resolvedValue = transaction.discount_amount ? `-${formatCurrency(transaction.discount_amount)}` : '-';
  } else if (rawLabel.includes('total') && !rawLabel.includes('bayar') && !rawLabel.includes('kembali')) {
    resolvedValue = formatCurrency(transaction.total_amount);
  } else if (rawLabel.includes('bayar') || rawLabel.includes('payment')) {
    resolvedValue = formatCurrency(transaction.payment_amount);
  } else if (rawLabel.includes('kembali') || rawLabel.includes('change')) {
    resolvedValue = formatCurrency(transaction.change_amount);
  } else if (rawLabel.includes('method')) {
    resolvedValue = formatPaymentMethod(transaction.payment_method);
  }
  
  // If no keyword match, check if value is a hardcoded sample and replace with actual data
  let value = resolvedValue;
  if (!value) {
    // Check for common sample values and replace them
    const sampleValueMap: Record<string, string> = {
      'TRX-20240101-001': transaction.transaction_number || '',
      '01/01/2024 14:30': formatDateTime(transaction.created_at),
      'John Doe': transaction.cashier_name || '',
      '70.000': formatNumber(transaction.subtotal || 0),
      '7.700': formatNumber(transaction.tax_amount || 0),
      '72.700': formatNumber(transaction.total_amount || 0),
      '100.000': formatNumber(transaction.payment_amount || 0),
      '27.300': formatNumber(transaction.change_amount || 0),
      '-5.000': formatNumber(transaction.discount_amount || 0),
      '30.000': formatNumber(transaction.subtotal || 0),
      '15.000': formatNumber(transaction.tax_amount || 0),
    };
    
    // Sample item rows - these should be skipped entirely
    const sampleItemLabels = [
      'nasi goreng', 'es teh manis', 'mie goreng', 'nasi goreng x2', 
      'es teh manis x3', 'mie goreng x1', 'nasi goreng x', 'es teh x',
      'item sample', 'contoh item'
    ];
    
    // Skip sample item rows entirely
    if (sampleItemLabels.some(sample => rawLabel.includes(sample))) {
      return []; // Skip this row
    }
    
    value = sampleValueMap[rawValue] !== undefined 
      ? sampleValueMap[rawValue]
      : replacePlaceholders(rawValue, context);
  }
  
  // Use the original label with placeholder replacement
  const label = replacePlaceholders(element.label || '', context);
  
  if (!label && !value) return lines;
  
  const separator = element.separator || ' : ';
  const labelAlign = element.labelAlign || 'left';
  const valueAlign = element.valueAlign || 'right';
  
  // Calculate available space for label and value
  const availableWidth = lineWidth - separator.length;
  const labelSpace = Math.floor(availableWidth / 2);
  const valueSpace = availableWidth - labelSpace;
  
  // Build the row
  let labelPart: string;
  let valuePart: string;
  
  if (labelAlign === 'right') {
    labelPart = padText(label, labelSpace, 'right');
  } else {
    labelPart = padText(label, labelSpace, 'left');
  }
  
  if (valueAlign === 'right') {
    valuePart = padText(value, valueSpace, 'right');
  } else {
    valuePart = padText(value, valueSpace, 'left');
  }
  
  // Apply emphasis (bold represented with asterisks in some printers)
  if (element.valueBold) {
    valuePart = `**${valuePart}**`;
  }
  if (element.labelBold) {
    labelPart = `**${labelPart}**`;
  }
  
  lines.push(labelPart + separator + valuePart);
  
  return lines;
};

/**
 * Render total element (bold row)
 */
const renderTotalElement = (element: TemplateElement, context: ReceiptContext, paperWidth: number): string[] => {
  const lines: string[] = [];
  const lineWidth = getLineWidth(paperWidth);
  
  let label = replacePlaceholders(element.label || '', context);
  let value = replacePlaceholders(element.value || '', context);
  
  if (!label && !value) return lines;
  
  const separator = ' : ';
  const maxLabelWidth = Math.floor((lineWidth - separator.length) * 0.6);
  const maxValueWidth = lineWidth - maxLabelWidth - separator.length;
  
  // Truncate if needed
  if (label.length > maxLabelWidth) {
    label = label.substring(0, maxLabelWidth - 3) + '...';
  }
  if (value.length > maxValueWidth) {
    value = value.substring(0, maxValueWidth - 3) + '...';
  }
  
  const labelPart = padText(label, maxLabelWidth, element.labelAlign as 'left' | 'right' || 'left');
  const valuePart = padText(value, maxValueWidth, 'right');
  
  lines.push(labelPart + separator + valuePart);
  
  return lines;
};

/**
 * Render items header
 */
const renderItemsHeader = (element: TemplateElement, context: ReceiptContext, paperWidth: number): string[] => {
  const lines: string[] = [];
  const { nameWidth, priceWidth } = getItemColumns(paperWidth);
  
  const label = element.label || 'Item';
  const value = element.value || 'Harga';
  
  const labelPart = padText(label, nameWidth, 'left');
  const valuePart = padText(value, priceWidth, 'right');
  
  lines.push(labelPart + valuePart);
  
  return lines;
};

/**
 * Render transaction items
 */
const renderItems = (context: ReceiptContext, paperWidth: number): string[] => {
  const lines: string[] = [];
  const { nameWidth, priceWidth, totalWidth } = getItemColumns(paperWidth);
  
  for (const item of context.items) {
    const itemName = item.product_name || item.name || 'Unknown Item';
    const quantity = item.quantity || 1;
    const unitPrice = item.unit_price || item.price || 0;
    const itemSubtotal = item.subtotal !== undefined ? item.subtotal : unitPrice * quantity;
    
    // Format: Name + Qty + Price per unit
    const displayName = `${itemName}`.padEnd(Math.min(nameWidth, itemName.length + 5));
    const qtyPrice = `${quantity}x ${formatCurrency(unitPrice)}`.padStart(priceWidth);
    lines.push(displayName + qtyPrice);
    
    // Show item subtotal on indented line
    const subtotalLine = `  ${formatCurrency(itemSubtotal)}`;
    lines.push(padText(subtotalLine.trimLeft(), totalWidth, 'right'));
  }
  
  return lines;
};

/**
 * Render spacer element
 */
const renderSpacer = (element: TemplateElement): string[] => {
  const height = (element.marginTop || 0) + (element.marginBottom || 0);
  const lines: string[] = [];
  for (let i = 0; i < Math.max(1, height); i++) {
    lines.push('');
  }
  return lines;
};

/**
 * Main render function - converts template elements to printable text
 */
export const renderTemplate = (
  elements: TemplateElement[],
  context: ReceiptContext,
  paperWidth: number = 80
): string => {
  if (!elements || elements.length === 0) {
    return renderDefaultTemplate(context, paperWidth);
  }
  
  let output = '';
  
  for (const element of elements) {
    let lines: string[] = [];
    
    switch (element.type) {
      case 'text':
        lines = renderTextElement(element, context, paperWidth);
        break;
        
      case 'line':
        lines = [generateDoubleSeparator(paperWidth)];
        break;
        
      case 'spacer':
        lines = renderSpacer(element);
        break;
        
      case 'row':
        lines = renderRowElement(element, context, paperWidth);
        break;
        
      case 'total':
        // Render separator above total if borderTop is true
        if (element.borderTop) {
          lines.push(generateSeparator(paperWidth));
        }
        lines.push(...renderTotalElement(element, context, paperWidth));
        // Render separator below total if borderBottom is true
        if (element.borderBottom) {
          lines.push(generateSeparator(paperWidth));
        }
        break;
        
      case 'items-header':
        lines = renderItemsHeader(element, context, paperWidth);
        break;
        
      default:
        // Unknown element type, skip
        break;
    }
    
    // Add rendered lines to output
    if (lines.length > 0) {
      output += lines.join('\n') + '\n';
    }
  }
  
  // Check if items-header was rendered and items need to be rendered separately
  // The items-header type in template should be followed by renderItems() before totals
  
  return output;
};

/**
 * Render full receipt with items auto-injected after items-header
 */
export const renderFullReceipt = (
  elements: TemplateElement[],
  context: ReceiptContext,
  paperWidth: number = 80
): string => {
  if (!elements || elements.length === 0) {
    return renderDefaultTemplate(context, paperWidth);
  }
  
  let output = '';
  let itemsRendered = false;
  
  for (const element of elements) {
    let lines: string[] = [];
    
    switch (element.type) {
      case 'text':
        lines = renderTextElement(element, context, paperWidth);
        break;
        
      case 'line':
        lines = [generateDoubleSeparator(paperWidth)];
        break;
        
      case 'spacer':
        lines = renderSpacer(element);
        break;
        
      case 'row':
        lines = renderRowElement(element, context, paperWidth);
        break;
        
      case 'total':
        // Check if this is the grand total - inject payment info after
        if (element.label?.toUpperCase().includes('TOTAL')) {
          // Render separator above total if borderTop
          if (element.borderTop) {
            lines.push(generateSeparator(paperWidth));
          }
          lines.push(...renderTotalElement(element, context, paperWidth));
          if (element.borderBottom) {
            lines.push(generateSeparator(paperWidth));
          }
          
          // Auto-render payment info after total
          lines.push(...renderPaymentInfo(context, paperWidth));
        } else {
          lines = renderTotalElement(element, context, paperWidth);
        }
        break;
        
      case 'items-header':
        lines = renderItemsHeader(element, context, paperWidth);
        // Auto-render items after the header
        if (!itemsRendered && context.items.length > 0) {
          lines.push(...renderItems(context, paperWidth));
          itemsRendered = true;
        }
        break;
        
      default:
        break;
    }
    
    if (lines.length > 0) {
      output += lines.join('\n') + '\n';
    }
  }
  
  // Footer - add thank you message if in elements
  output += '\n';
  
  // Add custom footer from template
  if (context.template?.footer_text) {
    const footerMsg = padText(
      replacePlaceholders(context.template.footer_text, context),
      getLineWidth(paperWidth),
      'center'
    );
    output += footerMsg + '\n';
  } else {
    const thankYou = padText('*** Terima Kasih ***', getLineWidth(paperWidth), 'center');
    output += thankYou + '\n';
  }
  
  // Add trailing newlines for paper feed
  output += '\n\n\n\n\n';
  
  return output;
};

/**
 * Render payment information section
 */
const renderPaymentInfo = (context: ReceiptContext, paperWidth: number): string[] => {
  const lines: string[] = [];
  const { transaction } = context;
  const lineWidth = getLineWidth(paperWidth);
  
  if (transaction.payment_amount > 0) {
    const paymentMethod = formatPaymentMethod(transaction.payment_method);
    const paymentLabel = `Bayar (${paymentMethod})`;
    const paymentValue = formatCurrency(transaction.payment_amount);
    
    const maxLabelWidth = Math.floor(lineWidth * 0.6);
    const maxPaymentWidth = lineWidth - maxLabelWidth;
    
    const labelPart = padText(paymentLabel, maxLabelWidth, 'left');
    const paymentPart = padText(paymentValue, maxPaymentWidth, 'right');
    
    lines.push(labelPart + paymentPart);
  }
  
  if (transaction.change_amount > 0) {
    const changeLabel = 'Kembalian';
    const changeValue = formatCurrency(transaction.change_amount);
    
    const maxLabelWidth = Math.floor(lineWidth * 0.6);
    const maxChangeWidth = lineWidth - maxLabelWidth;
    
    const labelPart = padText(changeLabel, maxLabelWidth, 'left');
    const changePart = padText(changeValue, maxChangeWidth, 'right');
    
    lines.push(labelPart + changePart);
  }
  
  return lines;
};

/**
 * Render default template when no custom template exists
 */
export const renderDefaultTemplate = (context: ReceiptContext, paperWidth: number = 80): string => {
  const { company, store, transaction, items } = context;
  let output = '';
  
  // Header
  const storeName = store.name || company.name;
  output += padText(storeName, getLineWidth(paperWidth), 'center') + '\n';
  
  if (store.address || company.address) {
    output += padText(store.address || company.address || '', getLineWidth(paperWidth), 'center') + '\n';
  }
  if (store.phone || company.phone) {
    output += padText(`Telp: ${store.phone || company.phone}`, getLineWidth(paperWidth), 'center') + '\n';
  }
  
  output += '\n';
  output += generateDoubleSeparator(paperWidth) + '\n';
  
  // Transaction info
  output += padText(`No. Transaksi: ${transaction.transaction_number}`, getLineWidth(paperWidth), 'left') + '\n';
  output += padText(`Tanggal: ${formatDateTime(transaction.created_at)}`, getLineWidth(paperWidth), 'left') + '\n';
  if (transaction.cashier_name) {
    output += padText(`Kasir: ${transaction.cashier_name}`, getLineWidth(paperWidth), 'left') + '\n';
  }
  
  output += generateDoubleSeparator(paperWidth) + '\n';
  
  // Items
  const { nameWidth, priceWidth } = getItemColumns(paperWidth);
  output += padText('Item', nameWidth, 'left') + padText('Harga', priceWidth, 'right') + '\n';
  output += generateSeparator(paperWidth) + '\n';
  
  for (const item of items) {
    const itemName = (item.product_name || item.name || 'Unknown').substring(0, nameWidth - 1).padEnd(nameWidth);
    const qtyPrice = `${item.quantity}x ${formatCurrency(item.unit_price || item.price || 0)}`.padStart(priceWidth);
    output += itemName + qtyPrice + '\n';
    const itemTotal = `  ${formatCurrency(item.subtotal || (item.quantity * (item.unit_price || item.price || 0)))}`;
    output += padText(itemTotal.trimLeft(), getLineWidth(paperWidth), 'right') + '\n';
  }
  
  output += generateDoubleSeparator(paperWidth) + '\n';
  
  // Totals
  output += padText('Subtotal', getLineWidth(paperWidth) - 15, 'left') + padText(formatCurrency(transaction.subtotal), 15, 'right') + '\n';
  
  if (transaction.discount_amount && transaction.discount_amount > 0) {
    output += padText('Diskon', getLineWidth(paperWidth) - 15, 'left') + padText(`-${formatCurrency(transaction.discount_amount)}`, 15, 'right') + '\n';
  }
  
  if (transaction.tax_amount && transaction.tax_amount > 0) {
    output += padText('Pajak', getLineWidth(paperWidth) - 15, 'left') + padText(formatCurrency(transaction.tax_amount), 15, 'right') + '\n';
  }
  
  output += generateSeparator(paperWidth) + '\n';
  output += padText('TOTAL', getLineWidth(paperWidth) - 15, 'left') + padText(formatCurrency(transaction.total_amount), 15, 'right') + '\n';
  
  // Payment
  output += '\n';
  output += padText(`Bayar (${formatPaymentMethod(transaction.payment_method)})`, getLineWidth(paperWidth) - 15, 'left') + padText(formatCurrency(transaction.payment_amount), 15, 'right') + '\n';
  output += padText('Kembalian', getLineWidth(paperWidth) - 15, 'left') + padText(formatCurrency(transaction.change_amount), 15, 'right') + '\n';
  
  // Footer
  output += '\n';
  output += padText('*** Terima Kasih ***', getLineWidth(paperWidth), 'center') + '\n';
  output += '\n\n\n\n\n';
  
  return output;
};

/**
 * Get template for company and render receipt
 */
export const renderReceiptForTransaction = async (
  companyId: number,
  transactionId: number
): Promise<{ success: boolean; receiptText: string; paperWidth: number; error?: string }> => {
  try {
    const pool = (await import('../config/database')).default;
    
    // Get transaction data
    const [transactions]: any = await pool.query(
      `SELECT t.*, s.name as store_name, s.address as store_address, s.phone as store_phone,
              u.full_name as cashier_name
       FROM transactions t
       JOIN stores s ON t.store_id = s.id
       LEFT JOIN users u ON t.cashier_id = u.id
       WHERE t.id = ? AND t.company_id = ?`,
      [transactionId, companyId]
    );
    
    if (transactions.length === 0) {
      return { success: false, receiptText: '', paperWidth: 80, error: 'Transaction not found' };
    }
    
    const transaction = transactions[0];
    
    // Get items
    const [items]: any = await pool.query(
      `SELECT ti.*, p.name as product_name, p.sku
       FROM transaction_items ti
       JOIN products p ON ti.product_id = p.id
       WHERE ti.transaction_id = ?`,
      [transactionId]
    );
    
    // Get company
    const [companies]: any = await pool.query(
      `SELECT * FROM companies WHERE id = ?`,
      [companyId]
    );
    
    // Get template
    const [templates]: any = await pool.query(
      `SELECT * FROM receipt_templates WHERE company_id = ? AND is_default = TRUE LIMIT 1`,
      [companyId]
    );
    
    const company = companies[0];
    const template = templates.length > 0 ? templates[0] : null;
    
    // Parse template elements
    let elements: TemplateElement[] = [];
    if (template?.elements) {
      try {
        elements = typeof template.elements === 'string' 
          ? JSON.parse(template.elements) 
          : template.elements;
      } catch (e) {
        console.error('Error parsing template elements:', e);
      }
    }
    
    const paperWidth = template?.paper_width || 80;
    
    // Build context
    const context: ReceiptContext = {
      company: {
        name: company.name,
        email: company.email,
        phone: company.phone,
        address: company.address,
        tax_number: company.tax_number,
        logo_url: company.logo_url,
      },
      store: {
        name: transaction.store_name,
        address: transaction.store_address,
        phone: transaction.store_phone,
        email: undefined,
      },
      transaction: {
        transaction_number: transaction.transaction_number,
        created_at: transaction.created_at,
        cashier_name: transaction.cashier_name,
        customer_name: undefined,
        subtotal: parseFloat(transaction.subtotal) || 0,
        discount_amount: parseFloat(transaction.discount_amount) || 0,
        tax_amount: parseFloat(transaction.tax_amount) || 0,
        total_amount: parseFloat(transaction.total_amount) || 0,
        payment_method: transaction.payment_method,
        payment_amount: parseFloat(transaction.payment_amount) || 0,
        change_amount: parseFloat(transaction.change_amount) || 0,
        status: transaction.status,
        notes: transaction.notes,
      },
      items: items.map((item: any) => ({
        product_name: item.product_name,
        name: item.product_name,
        sku: item.sku,
        quantity: parseFloat(item.quantity) || 0,
        unit_price: parseFloat(item.unit_price) || 0,
        price: parseFloat(item.unit_price) || 0,
        discount_amount: parseFloat(item.discount_amount) || 0,
        subtotal: parseFloat(item.subtotal) || 0,
      })),
      template: {
        name: template?.name || 'Default',
        header_text: template?.header_text || '',
        footer_text: template?.footer_text || 'Terima kasih atas kunjungan Anda!',
        paper_width: paperWidth,
      },
    };
    
    const receiptText = renderFullReceipt(elements, context, paperWidth);
    
    return { success: true, receiptText, paperWidth };
  } catch (error: any) {
    console.error('Error rendering receipt:', error);
    return { success: false, receiptText: '', paperWidth: 80, error: error.message };
  }
};

export default {
  renderTemplate,
  renderFullReceipt,
  renderDefaultTemplate,
  renderReceiptForTransaction,
  formatNumber,
  formatCurrency,
};