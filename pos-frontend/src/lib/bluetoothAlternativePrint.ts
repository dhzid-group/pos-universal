/**
 * Alternative Print Utilities
 * Provides multiple connection methods for POS printers
 * All print functions now use dynamic templates from the receipt designer
 */

// ============================================
// Method 1: Browser Print (Universal)
// Works with all printers by using browser's native print dialog
// ============================================

export interface TemplateElement {
  id?: string;
  type: 'text' | 'line' | 'spacer' | 'row' | 'total' | 'items-header' | 'items-footer';
  content?: string;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
  italic?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl';
  label?: string;
  value?: string;
  separator?: string;
  marginTop?: number;
  marginBottom?: number;
  labelBold?: boolean;
  valueBold?: boolean;
  borderTop?: boolean;
  borderBottom?: boolean;
  paddingTop?: number;
  paddingBottom?: number;
  labelAlign?: 'left' | 'right';
  valueAlign?: 'left' | 'right';
}

export interface ReceiptDataContext {
  storeName: string;
  address?: string;
  phone?: string;
  transactionNumber: string;
  cashier: string;
  date: string;
  items: Array<{ name: string; qty: number; price: number; total: number; product_name?: string }>;
  subtotal: number;
  discount?: number;
  tax?: number;
  total: number;
  payment: number;
  change: number;
  member_name?: string;
  member_number?: string;
  member_tier?: string;
  payment_method?: string;
  customText?: string;
}

export const browserPrintReceipt = async (
  receipt: ReceiptDataContext & { 
    elements?: TemplateElement[];
    template?: any;
  }
): Promise<boolean> => {
  try {
    // Use dynamic template if available, otherwise fall back to default
    const printContent = receipt.elements && receipt.elements.length > 0
      ? generateReceiptHTMLFromTemplate(receipt.elements, receipt)
      : generateDefaultReceiptHTML(receipt);
    
    // Create print window
    const printWindow = window.open('', '_blank', 'width=400,height=600');
    if (!printWindow) {
      alert('Popup blocked! Please allow popups for this site.');
      return false;
    }

    printWindow.document.write(printContent);
    printWindow.document.close();
    
    // Wait for content to load, then print
    printWindow.onload = () => {
      printWindow.print();
    };
    
    return true;
  } catch (error) {
    console.error('Browser print error:', error);
    return false;
  }
};

/**
 * Generate HTML receipt from dynamic template elements
 * This is the unified template renderer for browser printing
 */
const generateReceiptHTMLFromTemplate = (
  elements: TemplateElement[],
  data: ReceiptDataContext
): string => {
  const formatNumber = (amount: number): string => {
    return new Intl.NumberFormat('id-ID').format(amount);
  };

  const formatCurrency = (amount: number): string => {
    return `Rp ${formatNumber(amount)}`;
  };

  const formatDate = (dateStr: string): string => {
    try {
      return new Date(dateStr).toLocaleString('id-ID');
    } catch {
      return dateStr;
    }
  };

  const storeName = data.storeName || '';
  const storeAddress = data.address || '';
  const storePhone = data.phone || '';

  // Replace placeholders in text
  const replacePlaceholders = (text: string): string => {
    if (!text) return '';
    return text
      .replace(/\{\{store_name\}\}/g, storeName)
      .replace(/\{\{store_address\}\}/g, storeAddress)
      .replace(/\{\{store_phone\}\}/g, storePhone)
      .replace(/\{\{transaction_number\}\}/g, data.transactionNumber || '')
      .replace(/\{\{cashier_name\}\}/g, data.cashier || '')
      .replace(/\{\{customer_name\}\}/g, data.items[0]?.name || '-')
      .replace(/\{\{member_name\}\}/g, data.member_name || '-')
      .replace(/\{\{member_number\}\}/g, data.member_number || '-')
      .replace(/\{\{member_tier\}\}/g, data.member_tier || '-')
      .replace(/\{\{date\}\}/g, data.date)
      .replace(/\{\{subtotal\}\}/g, formatCurrency(data.subtotal))
      .replace(/\{\{discount\}\}/g, data.discount ? formatCurrency(data.discount) : '-')
      .replace(/\{\{tax\}\}/g, data.tax ? formatCurrency(data.tax) : '-')
      .replace(/\{\{total\}\}/g, formatCurrency(data.total))
      .replace(/\{\{total_amount\}\}/g, formatCurrency(data.total))
      .replace(/\{\{payment_amount\}\}/g, formatCurrency(data.payment))
      .replace(/\{\{change\}\}/g, formatCurrency(data.change))
      .replace(/\{\{payment_method\}\}/g, data.payment_method || '-')
      // Legacy placeholders
      .replace(/NAMA TOKO/g, storeName)
      .replace(/Jl\. Contoh No\. 123, Jakarta/g, storeAddress)
      .replace(/Telp: 021-12345678/g, storePhone ? `Telp: ${storePhone}` : '');
  };

  // Get font size based on element size
  const getFontSize = (size?: string): string => {
    switch (size) {
      case 'xs': return '8px';
      case 'sm': return '9px';
      case 'md': return '10px';
      case 'lg': return '12px';
      case 'xl': return '14px';
      case 'xxl': return '16px';
      default: return '10px';
    }
  };

  // Get text alignment class
  const getTextAlign = (align?: string): string => {
    switch (align) {
      case 'center': return 'text-align: center;';
      case 'right': return 'text-align: right;';
      default: return 'text-align: left;';
    }
  };

  // Generate HTML for each element
  let itemsHTML = '';

  // Render items if needed
  const renderItems = (): string => {
    let html = '';
    for (const item of data.items) {
      const itemName = item.product_name || item.name || 'Unknown Item';
      const qty = item.qty || 1;
      const price = item.price || 0;
      const total = item.total || (qty * price);
      html += `
        <div class="item-row">
          <div class="item-name">${itemName}</div>
          <div class="item-price"><span>${qty}x ${formatCurrency(price)}</span><span>${formatCurrency(total)}</span></div>
        </div>`;
    }
    return html;
  };

  // Track if items have been rendered
  let itemsRendered = false;

  // Build element HTML
  let elementsHTML = '';

  for (const el of elements) {
    switch (el.type) {
      case 'text': {
        const content = replacePlaceholders(el.content || '');
        const marginTop = el.marginTop ? `${el.marginTop}px` : '0';
        const marginBottom = el.marginBottom ? `${el.marginBottom}px` : '4px';
        elementsHTML += `<p style="
          margin: ${marginTop} 0 ${marginBottom} 0;
          ${getTextAlign(el.align)}
          font-weight: ${el.bold ? 'bold' : 'normal'};
          font-style: ${el.italic ? 'italic' : 'normal'};
          font-size: ${getFontSize(el.size)};
        ">${content}</p>`;
        break;
      }
      case 'line':
        elementsHTML += `<hr style="
          border: none;
          border-top: 1px dashed #666;
          margin: ${el.marginTop || 4}px 0 ${el.marginBottom || 4}px 0;
        " />`;
        break;
      case 'spacer': {
        const height = (el.marginTop || 0) + (el.marginBottom || 0);
        elementsHTML += `<div style="height: ${Math.max(height, 4)}px;"></div>`;
        break;
      }
      case 'row': {
        let label = replacePlaceholders(el.label || '');
        let value = replacePlaceholders(el.value || '');
        
        // Auto-map values for common fields
        const rawLabel = label.toLowerCase().trim();
        if (rawLabel.includes('no') || rawLabel.includes('transaksi') || rawLabel.includes('transaction')) {
          value = data.transactionNumber;
        } else if (rawLabel.includes('tanggal') || rawLabel.includes('date')) {
          value = data.date;
        } else if (rawLabel.includes('kasir') || rawLabel.includes('cashier')) {
          value = data.cashier;
        } else if (rawLabel.includes('pelanggan') || rawLabel.includes('customer')) {
          value = data.items[0]?.name || '-';
        } else if (rawLabel.includes('subtotal')) {
          value = formatCurrency(data.subtotal);
        } else if (rawLabel.includes('pajak') || rawLabel.includes('tax')) {
          value = data.tax ? formatCurrency(data.tax) : '-';
        } else if (rawLabel.includes('diskon') || rawLabel.includes('discount')) {
          value = data.discount ? `-${formatCurrency(data.discount)}` : '-';
        } else if (rawLabel.includes('total') && !rawLabel.includes('bayar') && !rawLabel.includes('kembali')) {
          value = formatCurrency(data.total);
        } else if (rawLabel.includes('bayar') || rawLabel.includes('payment')) {
          value = `${formatCurrency(data.payment)} (${data.payment_method || ''})`;
        } else if (rawLabel.includes('kembali') || rawLabel.includes('change')) {
          value = formatCurrency(data.change);
        }
        
        const separator = el.separator || ' : ';
        const marginTop = el.marginTop ? `${el.marginTop}px` : '0';
        const marginBottom = el.marginBottom ? `${el.marginBottom}px` : '2px';
        
        elementsHTML += `<div class="row-line" style="
          display: flex;
          justify-content: space-between;
          margin: ${marginTop} 0 ${marginBottom} 0;
          font-size: 10px;
        ">
          <span style="font-weight: ${el.labelBold ? 'bold' : 'normal'}; color: #555;">${label}${separator}</span>
          <span style="font-weight: ${el.valueBold ? 'bold' : 'normal'};">${value}</span>
        </div>`;
        break;
      }
      case 'items-header': {
        const label = replacePlaceholders(el.label || 'Item');
        const value = replacePlaceholders(el.value || 'Harga');
        const marginTop = el.marginTop ? `${el.marginTop}px` : '0';
        const marginBottom = el.marginBottom ? `${el.marginBottom}px` : '4px';
        
        elementsHTML += `<div class="items-header" style="
          display: flex;
          justify-content: space-between;
          font-weight: bold;
          font-size: 10px;
          border-bottom: 1px dashed #666;
          padding-bottom: 4px;
          margin: ${marginTop} 0 ${marginBottom} 0;
        ">
          <span>${label}</span>
          <span>${value}</span>
        </div>`;
        
        // Render items after header
        if (data.items.length > 0 && !itemsRendered) {
          elementsHTML += renderItems();
          elementsHTML += `<hr style="
            border: none;
            border-top: 1px dashed #666;
            margin: 4px 0;
          " />`;
          itemsRendered = true;
        }
        break;
      }
      case 'total': {
        const label = replacePlaceholders(el.label || 'TOTAL');
        let value = replacePlaceholders(el.value || '');
        
        if (!value || value === el.value) {
          value = formatCurrency(data.total);
        }
        
        const borderTop = el.borderTop ? 'border-top: 1px solid #333; padding-top: 4px;' : '';
        const borderBottom = el.borderBottom ? 'border-bottom: 1px solid #333; padding-bottom: 4px;' : '';
        const marginTop = el.marginTop ? `${el.marginTop}px` : '4px';
        const marginBottom = el.marginBottom ? `${el.marginBottom}px` : '2px';
        
        elementsHTML += `<div class="total-line" style="
          display: flex;
          justify-content: space-between;
          ${borderTop}
          ${borderBottom}
          margin: ${marginTop} 0 ${marginBottom} 0;
          font-weight: bold;
          font-size: 12px;
        ">
          <span>${label}</span>
          <span>${value}</span>
        </div>`;
        
        // Auto-render payment info after total
        elementsHTML += `<div class="payment-info" style="
          display: flex;
          justify-content: space-between;
          margin: 2px 0;
          font-size: 10px;
        ">
          <span style="color: #555;">Bayar (${data.payment_method || 'Tunai'})</span>
          <span>${formatCurrency(data.payment)}</span>
        </div>`;
        
        elementsHTML += `<div class="change-info" style="
          display: flex;
          justify-content: space-between;
          margin: 2px 0;
          font-size: 10px;
        ">
          <span style="color: #555;">Kembali</span>
          <span>${formatCurrency(data.change)}</span>
        </div>`;
        break;
      }
      case 'items-footer':
        // Additional footer for items (if needed)
        break;
      default:
        break;
    }
  }

  // If items weren't rendered by an items-header element, render them now
  if (!itemsRendered && data.items.length > 0) {
    // Check if there's an items-header in the template - if not, add items automatically
    const hasItemsHeader = elements.some(el => el.type === 'items-header');
    if (!hasItemsHeader) {
      elementsHTML = elementsHTML.replace(
        /(<\/div>\s*$)/,
        `
        <hr style="
          border: none;
          border-top: 1px dashed #666;
          margin: 4px 0;
        " />
        <div class="items-header" style="
          display: flex;
          justify-content: space-between;
          font-weight: bold;
          font-size: 10px;
          margin: 4px 0;
        ">
          <span>Item</span>
          <span>Harga</span>
        </div>
        ${renderItems()}
        <hr style="
          border: none;
          border-top: 1px dashed #666;
          margin: 4px 0;
        " />
        </div>
      `
      );
    }
  }

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Invoice ${data.transactionNumber}</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: 'Courier New', Courier, monospace;
      font-size: 10px;
      padding: 8px;
      max-width: 80mm;
      margin: 0 auto;
      color: #000;
      background: #fff;
    }
    
    .receipt-container {
      width: 100%;
    }
    
    p {
      margin: 0 0 4px 0;
      line-height: 1.4;
    }
    
    hr {
      border: none;
      border-top: 1px dashed #666;
      margin: 4px 0;
    }
    
    .row-line {
      display: flex;
      justify-content: space-between;
      margin: 2px 0;
    }
    
    .item-row {
      margin-bottom: 6px;
    }
    
    .item-name {
      margin-bottom: 2px;
      font-size: 10px;
    }
    
    .item-price {
      display: flex;
      justify-content: space-between;
      font-size: 9px;
      color: #444;
    }
    
    .total-line {
      font-weight: bold;
    }
    
    .payment-info, .change-info {
      display: flex;
      justify-content: space-between;
      font-size: 10px;
    }
    
    @media print {
      @page {
        margin: 0;
        size: 80mm auto;
      }
      
      body {
        padding: 5mm;
      }
      
      .no-print {
        display: none;
      }
    }
  </style>
</head>
<body>
  <div class="no-print" style="text-align: center; margin-bottom: 15px; padding: 10px; background: #e0e0e0; border-radius: 8px;">
    <p><strong>Petunjuk Print:</strong></p>
    <p>1. Pilih printer yang sesuai di dialog print</p>
    <p>2. Untuk printer thermal: pilih ukuran kertas <strong>80mm</strong> atau <strong>58mm</strong></p>
    <p>3. Matikan header/footer di print settings</p>
    <p><br></p>
    <button onclick="window.print()" style="padding: 10px 20px; cursor: pointer; font-size: 14px;">🖨️ Print Sekarang</button>
  </div>

  <div class="receipt-container">
    ${elementsHTML}
  </div>
</body>
</html>`;
};

/**
 * Generate default HTML receipt when no template is available
 */
const generateDefaultReceiptHTML = (receipt: ReceiptDataContext): string => {
  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const itemsHTML = receipt.items.map(item => `
    <div class="item">
      <div class="item-name">${item.name}</div>
      <div class="item-detail">
        <span>${item.qty} x ${formatPrice(item.price)}</span>
        <span>${formatPrice(item.total)}</span>
      </div>
    </div>
  `).join('');

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Invoice ${receipt.transactionNumber}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Courier+Prime&display=swap');
    
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: 'Courier Prime', 'Courier New', monospace;
      font-size: 12px;
      padding: 10px;
      max-width: 80mm;
      margin: 0 auto;
    }
    
    .header {
      text-align: center;
      border-bottom: 1px dashed #000;
      padding-bottom: 10px;
      margin-bottom: 10px;
    }
    
    .store-name {
      font-size: 16px;
      font-weight: bold;
      margin-bottom: 5px;
    }
    
    .address, .phone {
      font-size: 10px;
      color: #666;
    }
    
    .transaction-info {
      margin-bottom: 10px;
      font-size: 11px;
    }
    
    .transaction-info div {
      display: flex;
      justify-content: space-between;
      margin-bottom: 2px;
    }
    
    .divider {
      border-top: 1px dashed #000;
      margin: 10px 0;
    }
    
    .items .item {
      margin-bottom: 8px;
    }
    
    .item-name {
      margin-bottom: 2px;
    }
    
    .item-detail {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
    }
    
    .totals {
      margin-top: 10px;
    }
    
    .totals > div {
      display: flex;
      justify-content: space-between;
      margin-bottom: 3px;
    }
    
    .total-row {
      font-weight: bold;
      font-size: 14px;
      border-top: 1px dashed #000;
      padding-top: 5px;
      margin-top: 5px;
    }
    
    .footer {
      text-align: center;
      margin-top: 15px;
      border-top: 1px dashed #000;
      padding-top: 10px;
    }
    
    .thank-you {
      font-size: 14px;
      font-weight: bold;
    }
    
    @media print {
      @page {
        margin: 0;
        size: 80mm auto;
      }
      
      body {
        padding: 5mm;
      }
      
      .no-print {
        display: none;
      }
    }
  </style>
</head>
<body>
  <div class="no-print" style="text-align: center; margin-bottom: 20px; padding: 10px; background: #e0e0e0; border-radius: 8px;">
    <p><strong>Petunjuk Print:</strong></p>
    <p>1. Pilih printer yang sesuai di dialog print</p>
    <p>2. Untuk printer thermal: pilih ukuran kertas <strong>80mm</strong> atau <strong>58mm</strong></p>
    <p>3. Matikan header/footer di print settings</p>
    <p><br></p>
    <button onclick="window.print()" style="padding: 10px 20px; cursor: pointer;">🖨️ Print Sekarang</button>
  </div>

  <div class="header">
    <div class="store-name">${receipt.storeName}</div>
    ${receipt.address ? `<div class="address">${receipt.address}</div>` : ''}
    ${receipt.phone ? `<div class="phone">${receipt.phone}</div>` : ''}
  </div>

  <div class="transaction-info">
    <div><span>No:</span><span>${receipt.transactionNumber}</span></div>
    <div><span>Kasir:</span><span>${receipt.cashier}</span></div>
    <div><span>Tanggal:</span><span>${receipt.date}</span></div>
  </div>

  <div class="divider"></div>

  <div class="items">
    ${itemsHTML}
  </div>

  <div class="divider"></div>

  <div class="totals">
    <div><span>Subtotal:</span><span>${formatPrice(receipt.subtotal)}</span></div>
    ${receipt.discount && receipt.discount > 0 ? `
    <div><span>Diskon:</span><span>-${formatPrice(receipt.discount)}</span></div>
    ` : ''}
    ${receipt.tax && receipt.tax > 0 ? `
    <div><span>Pajak:</span><span>${formatPrice(receipt.tax)}</span></div>
    ` : ''}
    <div class="total-row"><span>TOTAL:</span><span>${formatPrice(receipt.total)}</span></div>
    <div><span>Bayar:</span><span>${formatPrice(receipt.payment)}</span></div>
    <div><span>Kembali:</span><span>${formatPrice(receipt.change)}</span></div>
  </div>

  <div class="footer">
    <div class="thank-you">Terima Kasih!</div>
  </div>
</body>
</html>`;
};

// ============================================
// Method 2: WebUSB (for printers that support USB)
// Some thermal printers support WebUSB as an alternative
// ============================================

export const isWebUSBAvailable = (): boolean => {
  return 'usb' in navigator;
};

export const connectWebUSBPrinter = async (): Promise<any | null> => {
  try {
    if (!isWebUSBAvailable()) {
      alert('WebUSB not supported in this browser. Try Chrome.');
      return null;
    }

    const device = await (navigator as any).usb.requestDevice({
      filters: [{ classCode: 7 }] // Printer class
    });

    await device.open();
    await device.selectConfiguration(1);
    await device.claimInterface(0);

    console.log('WebUSB printer connected:', device.productName);
    return device;
  } catch (error) {
    console.error('WebUSB connection error:', error);
    return null;
  }
};

export const printViaWebUSB = async (text: string): Promise<boolean> => {
  const devices = await (navigator as any).usb.getDevices();
  if (devices.length === 0) {
    alert('No WebUSB printer connected. Please connect first.');
    return false;
  }

  const device = devices[0];
  const encoder = new TextEncoder();
  const data = encoder.encode(text);

  try {
    await device.transferOut(1, data);
    return true;
  } catch (error) {
    console.error('WebUSB print error:', error);
    return false;
  }
};

export default {
  browserPrintReceipt,
  generateReceiptHTMLFromTemplate,
  generateDefaultReceiptHTML,
  isWebUSBAvailable,
  connectWebUSBPrinter,
  printViaWebUSB
};