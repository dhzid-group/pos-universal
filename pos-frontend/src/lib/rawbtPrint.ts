/**
 * RawBT Print Integration for Mobile PWA
 * Uses RawBT for Android printing
 */

export interface RawBTReceipt {
  storeName: string;
  address?: string;
  phone?: string;
  transactionNumber: string;
  cashier: string;
  date: string;
  items: Array<{ name: string; qty: number; price: number; total: number }>;
  subtotal: number;
  discount?: number;
  tax?: number;
  total: number;
  payment: number;
  change: number;
  customText?: string;
}

export const isAndroid = (): boolean => {
  return /android/i.test(navigator.userAgent);
};

export const isMobileDevice = (): boolean => {
  return /android|iphone|ipad|ipod/i.test(navigator.userAgent);
};

export const isRawBTAvailable = (): boolean => {
  return isAndroid();
};

// escpos-helper.ts

const ESC = '\x1B';
const GS = '\x1D';

export const escpos = {
  // ========================
  // BASIC
  // ========================
  init: () => ESC + '@', // reset printer

  newline: (n: number = 1) => '\n'.repeat(n),

  // ========================
  // ALIGNMENT
  // ========================
  align: {
    left: () => ESC + '\x61\x00',
    center: () => ESC + '\x61\x01',
    right: () => ESC + '\x61\x02',
  },

  // ========================
  // TEXT STYLE
  // ========================
  bold: (on: boolean = true) =>
    ESC + '\x45' + (on ? '\x01' : '\x00'),

  underline: (on: boolean = true) =>
    ESC + '\x2D' + (on ? '\x01' : '\x00'),

  invert: (on: boolean = true) =>
    GS + '\x42' + (on ? '\x01' : '\x00'),

  // ========================
  // FONT SIZE
  // ========================
  size: {
    normal: () => GS + '\x21\x00',
    double: () => GS + '\x21\x11', // width+height 2x
    width2: () => GS + '\x21\x10',
    height2: () => GS + '\x21\x01',
  },

  // ========================
  // FONT TYPE
  // ========================
  font: {
    a: () => ESC + '\x4D\x00',
    b: () => ESC + '\x4D\x01',
  },

  // ========================
  // LINE / SEPARATOR
  // ========================
  line: (char: string = '=', width: number = 32) =>
    char.repeat(width) + '\n',

  // ========================
  // SPACING
  // ========================
  lineSpacing: (n: number = 30) =>
    ESC + '\x33' + String.fromCharCode(n),

  // ========================
  // CUT PAPER
  // ========================
  cut: () => GS + '\x56\x00',

  // ========================
  // OPEN CASH DRAWER
  // ========================
  cashDrawer: () => ESC + '\x70\x00\x19\xFA',

  // ========================
  // UTIL FORMAT
  // ========================
  text: (text: string) => text,

  // ========================
  // COMPLEX BUILDER
  // ========================
  block: (options: {
    text: string;
    align?: 'left' | 'center' | 'right';
    bold?: boolean;
    underline?: boolean;
    invert?: boolean;
    size?: 'normal' | 'double' | 'width2' | 'height2';
  }) => {
    let out = '';

    if (options.align) out += escpos.align[options.align]();
    if (options.bold !== undefined) out += escpos.bold(options.bold);
    if (options.underline !== undefined)
      out += escpos.underline(options.underline);
    if (options.invert !== undefined)
      out += escpos.invert(options.invert);

    if (options.size) out += escpos.size[options.size]();

    out += options.text + '\n';

    // reset style
    out += escpos.bold(false);
    out += escpos.underline(false);
    out += escpos.invert(false);
    out += escpos.size.normal();
    out += escpos.align.left();

    return out;
  },
};

const normalizeAlign = (align?: string): 'left' | 'center' | 'right' => {
  if (align === 'center' || align === 'centre') return 'center';
  if (align === 'right') return 'right';
  return 'left';
};

// const getAlign = (align?: string) => {
//   if (align === 'center' || align === 'centre') return escpos.align.center();
//   if (align === 'right') return escpos.align.right();
//   return escpos.align.left();
// };

const formatNumber = (amount: number): string => {
  return new Intl.NumberFormat('id-ID').format(amount);
};

const alignText = (
  text: string,
  align: 'left' | 'right' | 'center' | 'centre' = 'left',
  width: number = 32
): string => {

  // fungsi untuk split text jadi beberapa baris
  const wrapText = (input: string, maxWidth: number): string[] => {
    const words = input.split(" ");
    const lines: string[] = [];
    let currentLine = "";

    for (const word of words) {
      if ((currentLine + word).length <= maxWidth) {
        currentLine += (currentLine ? " " : "") + word;
      } else {
        if (currentLine) lines.push(currentLine);
        currentLine = word;
      }
    }

    if (currentLine) lines.push(currentLine);
    return lines;
  };

  const lines = wrapText(text, width);

  return lines
    .map(line => {
      const textLen = line.length;

      if (align === 'center' || align === 'centre') {
        const padding = Math.floor((width - textLen) / 2);
        const leftPad = Math.max(0, padding);
        const rightPad = Math.max(0, width - leftPad - textLen);
        return ' '.repeat(leftPad) + line + ' '.repeat(rightPad);
      }

      if (align === 'right') {
        return ' '.repeat(Math.max(0, width - textLen)) + line;
      }

      // left
      return line + ' '.repeat(Math.max(0, width - textLen));
    })
    .join('\n');
};

function formatLine(
  left: string,
  right: string,
  width: number = 32
): string {

  // potong jika terlalu panjang
  if (left.length > width) left = left.slice(0, width);
  if (right.length > width) right = right.slice(0, width);

  const space = width - left.length - right.length;

  if (space < 1) {
    return left + " " + right;
  }

  return left + " ".repeat(space) + right;
}

function formatItemLine(
  name: string,
  qty: number,
  price: number,
  width: number = 32
): string {
  const formatNumber = (num: number) => num.toLocaleString("id-ID");

  const left = `${qty}x Rp ${formatNumber(price)}`;
  const right = `Rp ${formatNumber(qty * price)}`;

  // fungsi wrap untuk nama produk
  const wrapText = (text: string, maxWidth: number): string[] => {
    const words = text.split(" ");
    const lines: string[] = [];
    let current = "";

    for (const word of words) {
      if ((current + word).length <= maxWidth) {
        current += (current ? " " : "") + word;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }

    if (current) lines.push(current);
    return lines;
  };

  // 1️⃣ Split nama produk (full width)
  const nameLines = wrapText(name, width);

  // 2️⃣ Baris harga (qty + total)
  const space = width - left.length - right.length;
  const priceLine =
    space > 0
      ? left + " ".repeat(space) + right
      : left + " " + right;

  // 3️⃣ Gabungkan semua
  return [...nameLines, priceLine].join("\n");
}

// Sample item labels that should be replaced with actual items
const SAMPLE_ITEM_LABELS = [
  'nasi goreng', 'es teh manis', 'mie goreng', 'nasi goreng x2', 
  'es teh manis x3', 'mie goreng x1', 'nasi goreng x', 'es teh x',
  'item sample', 'contoh item', 'john doe', 'jane doe'
];

export const generateReceiptText = (
  elements: any[],
  transaction: any,
  storeInfo?: { name: string; address: string; phone: string } | null
): string => {
  if (!elements || elements.length === 0) {
    return generateDefaultReceiptText(transaction, storeInfo);
  }

  let text = escpos.init();
  const storeAddress = storeInfo?.address || '';
  const storePhone = storeInfo?.phone || '';
  const storeName = storeInfo?.name || transaction.store_name || '';
  const items = transaction.items || [];
  const formatAmt = (val: number) => `Rp ${formatNumber(val)}`;

  // Track if we've rendered items
  let itemsRendered = false;

  console.log('=== generateReceiptText Debug ===');
  console.log('elements count:', elements.length);
  console.log('transaction items:', items);
  console.log('elements:', JSON.stringify(elements, null, 2));
  console.log('================================');

  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    
    switch (el.type) {
      case 'text': {
        let content = (el.content || '')
          .replace(/NAMA TOKO/g, storeName.toUpperCase())
          .replace(/Jl\. Contoh No\. 123, Jakarta/g, storeAddress)
          .replace(/Telp: 021-12345678/g, storePhone ? `Telp: ${storePhone}` : '')
          .replace(/{{store_name}}/g, storeName)
          .replace(/{{store_address}}/g, storeAddress)
          .replace(/{{store_phone}}/g, storePhone || '')
          .replace(/{{transaction_number}}/g, transaction.transaction_number || '')
          .replace(/{{cashier_name}}/g, transaction.cashier_name || '')
          .replace(/{{customer_name}}/g, transaction.customer_name || '-')
          .replace(/{{member_name}}/g, transaction.member_name || transaction.customer_name || '-')
          .replace(/{{member_number}}/g, transaction.member_number || '-')
          .replace(/{{member_tier}}/g, transaction.tier || '-')
          .replace(/{{member_points}}/g, formatAmt(transaction.member_points ?? 0))
          .replace(/{{date}}/g, transaction.created_at ? new Date(transaction.created_at).toLocaleString('id-ID') : '')
          .replace(/{{total_amount}}/g, formatAmt(transaction.total_amount || 0));

        // ALIGN
        text += escpos.align[normalizeAlign(el.align)]();

        // BOLD
        if (el.bold === true) {
          text += escpos.bold(true);
        }

        // SIZE (FIX BUG LOGIC)
        if (el.size === 'sm') {
          text += escpos.size.normal();
        } else if (el.size === 'md') {
          text += escpos.size.height2();
        } else if (el.size === 'lg') {
          text += escpos.size.double();
        }

        // PRINT TEXT
        text += content + '\n';

        // RESET MINIMAL (AMAN UNTUK PRINTER)
        text += escpos.bold(false);
        text += escpos.size.normal();
        text += escpos.align.left();
        

        break;
      }
      case 'line':
        text += '================================\n';
        break;
      case 'spacer': {
        const spacerLines = Math.max((el.marginTop || 0) + (el.marginBottom || 0), 1) / 2;
        for (let j = 0; j < spacerLines; j++) {
          text += '\n';
        }
        break;
      }
      case 'row': {
        const rawLabel = (el.label || '').trim().toLowerCase();
        const isSampleItemRow = SAMPLE_ITEM_LABELS.some(sample => rawLabel.includes(sample));
        
        // If this is a sample item row and we haven't rendered items yet, render actual items
        if (isSampleItemRow && !itemsRendered && items.length > 0) {
          console.log('Replacing sample item rows with actual items');
          for (const item of items) {
            const itemName = item.product_name || item.name || 'Unknown Item';
            const qty = item.quantity || 1;
            const unitPrice = item.unit_price || item.price || 0;
            const itemSubtotal = item.subtotal !== undefined ? item.subtotal : unitPrice * qty;
            
            text += alignText(itemName, el.align)  + '\n';
            let left = `${qty}x ${unitPrice}`;
            let right = `${formatAmt(itemSubtotal)}`;
            text += formatLine(left, right, 32)  + '\n';
          }
          itemsRendered = true;
          continue; // Skip to next element
        }
        
        // Skip subsequent sample item rows
        if (isSampleItemRow && itemsRendered) {
          continue;
        }
        
        let label = el.label || '';
        let value = el.value || '';
        
        // Map label keywords to actual transaction data
        if (rawLabel.includes('transaction') || rawLabel.includes('no.') || rawLabel.includes('trx')) {
          value = transaction.transaction_number || '';
        } else if (rawLabel.includes('tanggal') || rawLabel.includes('date') || rawLabel.includes('time')) {
          value = transaction.created_at ? new Date(transaction.created_at).toLocaleString('id-ID') : '';
        } else if (rawLabel.includes('kasir') || rawLabel.includes('cashier')) {
          value = transaction.cashier_name || '';
        } else if (rawLabel.includes('pelanggan') || rawLabel.includes('customer') || rawLabel.includes('member')) {
          value = transaction.customer_name || transaction.member_name || '-';
        } else if (rawLabel.includes('tier') || rawLabel.includes('level')) {
          value = transaction.tier.toUpperCase() || '-';
        } else if (rawLabel.includes('poin') || rawLabel.includes('points')) {
          value = formatNumber(transaction.member_points || 0);
        } else if (rawLabel.includes('subtotal')) {
          value = formatAmt(transaction.subtotal || 0);
        } else if (rawLabel.includes('pajak') || rawLabel.includes('tax')) {
          value = formatAmt(transaction.tax_amount || 0);
        } else if (rawLabel.includes('diskon') || rawLabel.includes('discount') || rawLabel.includes('disc')) {
          value = transaction.discount_amount ? `- ${formatAmt(transaction.discount_amount)}` : '0';
        } else if (rawLabel.includes('total') && !rawLabel.includes('bayar') && !rawLabel.includes('kembali')) {
          value = formatAmt(transaction.total_amount || 0);
        } else if (rawLabel.includes('bayar') || rawLabel.includes('payment')) {
          label = rawLabel.includes('bayar') ? `Bayar (${transaction.payment_method})` : `Payment (${transaction.payment_method})`;
          value = formatAmt(transaction.payment_amount || 0);
        } else if (rawLabel.includes('kembali') || rawLabel.includes('change')) {
          value = formatAmt(transaction.change_amount || 0);
        } else {
          // Replace placeholders in value
          value = value
            .replace(/{{transaction_number}}/g, transaction.transaction_number || '')
            .replace(/{{cashier_name}}/g, transaction.cashier_name || '')
            .replace(/{{customer_name}}/g, transaction.customer_name || '-')
            .replace(/{{member_name}}/g, transaction.member_name || transaction.customer_name || '-')
            .replace(/{{member_number}}/g, transaction.member_number || '-')
            .replace(/{{member_tier}}/g, transaction.tier || '-')
            .replace(/{{member_points}}/g, formatAmt(transaction.member_points || 0))
            .replace(/{{date}}/g, transaction.created_at ? new Date(transaction.created_at).toLocaleString('id-ID') : '')
            .replace(/{{store_name}}/g, storeName)
            .replace(/{{subtotal}}/g, formatAmt(transaction.subtotal || 0))
            .replace(/{{discount}}/g, formatAmt(transaction.discount_amount || 0))
            .replace(/{{tax}}/g, formatAmt(transaction.tax_amount || 0))
            .replace(/{{total}}/g, formatAmt(transaction.total_amount || 0))
            .replace(/{{total_amount}}/g, formatAmt(transaction.total_amount || 0))
            .replace(/{{payment_amount}}/g, formatAmt(transaction.payment_amount || 0) + `(${transaction.payment_method})`)
            .replace(/{{change}}/g, formatAmt(transaction.change_amount || 0));
        }
        
        // Replace placeholders in label
          label = label
            .replace(/{{transaction_number}}/g, transaction.transaction_number || '')
            .replace(/{{cashier_name}}/g, transaction.cashier_name || '')
            .replace(/{{customer_name}}/g, transaction.customer_name || '-')
            .replace(/{{member_name}}/g, transaction.member_name || transaction.customer_name || '-')
            .replace(/{{member_number}}/g, transaction.member_number || '-')
            .replace(/{{member_tier}}/g, transaction.tier || '-')
            .replace(/{{member_points}}/g, transaction.member_points || '-')
            .replace(/{{date}}/g, transaction.created_at ? new Date(transaction.created_at).toLocaleString('id-ID') : '')
            .replace(/{{store_name}}/g, storeName).replace(/{{subtotal}}/g, formatAmt(transaction.subtotal || 0));
        
        label = String(label || '').trim();
        value = String(value || '').trim();
        // const separator = el.separator || ' : ';
        // const labelWithSep = label + separator;
        // const padding = Math.max(0, 32 - labelWithSep.length - value.length);
        text += formatLine(label, value, 32) + '\n';

        break;
      }
      case 'items-header': {
        const headerLabel = el.label || 'Item';
        const headerValue = el.value || 'Harga';
        text += formatLine(headerLabel, headerValue, 32) + '\n\n';
        
        // Render items after header
        // if (items.length > 0 && !itemsRendered) {
        //   for (const receiptItem of items) {
        //     const itemName = (receiptItem.product_name || receiptItem.name || '').substring(0, 24);
        //     const unitPrice = receiptItem.unit_price || receiptItem.price || 0;
        //     const itemSubtotal = receiptItem.subtotal !== undefined ? receiptItem.subtotal : unitPrice * (receiptItem.quantity || 1);
        //     const itemLine = `${itemName} x ${receiptItem.quantity}`;
        //     const itemTotal = `Rp ${formatNumber(itemSubtotal)}`;
        //     text += formatLine(itemLine, itemTotal, 32) + '\n';
        //   }
        //   itemsRendered = true;
        // }
        break;
      }
      case 'items' : {
        if (items.length > 0) {
          for (const receiptItem of items) {
            const itemName = (receiptItem.product_name || receiptItem.name || '').substring(0, 24);
            // const unitPrice = receiptItem.unit_price || receiptItem.price || 0;
            // const itemSubtotal = receiptItem.subtotal !== undefined ? receiptItem.subtotal : unitPrice * (receiptItem.quantity || 1);
            const itemLine = `${itemName}`;
            // const itemQty = `+ ${receiptItem.quantity} x ${formatNumber(receiptItem.unit_price)}`;
            // const itemTotal = `Rp ${formatNumber(itemSubtotal)}`;
            // text += alignText(itemLine, el.align)
            // text += formatLine(itemLine, itemTotal, 32) + '\n';
            text += formatItemLine(itemLine, receiptItem.quantity, receiptItem.unit_price) + '\n';
          }
        }
        break;
      }
      case 'total': {
        const totalLabel = el.label || 'Total';
        
        // Add payment and change info if available
        // if (transaction.discount_amount) {
        //   const paymentLabel = 'Diskon';
        //   const paymentAmount = formatAmt(transaction.discount_amount);
        //   text += formatLine(paymentLabel, paymentAmount, 32) + '\n';
        // }

        // if (transaction.tax_amount) {
        //   const paymentLabel = 'Pajak';
        //   const paymentAmount = formatAmt(transaction.tax_amount);
        //   text += formatLine(paymentLabel, paymentAmount, 32) + '\n';
        // }

        // text += '================================\n';
        if (el.labelBold === true && el.valueBold === true) {
          text += escpos.bold(true);
        }
        
        const totalAmount = formatAmt(transaction.total_amount || 0);
        text += formatLine(totalLabel, totalAmount, 32) + '\n';
        text += escpos.bold(false);

        // if (transaction.payment_amount) {
        //   const paymentLabel = 'Bayar (' + transaction.payment_method + ')';
        //   const paymentAmount = formatAmt(transaction.payment_amount);
        //   text += formatLine(paymentLabel, paymentAmount, 32) + '\n';
        // }
        // if (transaction.change_amount !== undefined) {
        //   const changeLabel = 'Kembali';
        //   const changeAmount = formatAmt(transaction.change_amount);
        //   text += formatLine(changeLabel, changeAmount, 32) + '\n';
        // }

        // text += '================================\n\n';

        

        break;
      }
      default:
        break;
    }
  }

  // text += alignText('*** Terima Kasih ***', 'center');
  text += '\n\n';
  return text;
};

export const generateDefaultReceiptText = (
  receipt: RawBTReceipt,
  storeInfo?: { name: string; address: string; phone: string } | null
): string => {
  let text = '';
  const name = storeInfo?.name || receipt.storeName || '';
  text += alignText(name.trim().toUpperCase(), 'center', 32) + '\n';
  if (storeInfo?.address && storeInfo.address.trim()) {
    text += alignText(storeInfo.address.trim(), 'center', 32) + '\n';
  }
  if (storeInfo?.phone && storeInfo.phone.trim()) {
    text += alignText(`Telp: ${storeInfo.phone.trim()}`, 'center', 32) + '\n';
  }
  text += '\n';
  text += formatLine('No', receipt.transactionNumber, 32) + '\n';
  text += formatLine('Kasir', receipt.cashier, 32) + '\n';
  text += formatLine('Tanggal', receipt.date, 32) + '\n';
  text += '================================\n';
  for (const item of receipt.items) {
    const itemName = item.name;
    const qtyPrice = `${item.qty}x Rp ${formatNumber(item.price)}`;
    const totalLine = `Rp ${formatNumber(item.total)}`;
    text += alignText(itemName, 'left', 32) + '\n';
    text += formatLine(qtyPrice, totalLine, 32) + '\n';
  }
  text += '================================\n';
  const subtotal = `Rp ${formatNumber(receipt.subtotal)}`;
  text += formatLine('Subtotal', subtotal, 32) + '\n';
  if (receipt.discount && receipt.discount > 0) {
    const discount = `-Rp ${formatNumber(receipt.discount)}`;
    text += formatLine('Diskon', discount, 32) + '\n';
  }
  if (receipt.tax && receipt.tax > 0) {
    const tax = `Rp ${formatNumber(receipt.tax)}`;
    text += formatLine('Pajak', tax, 32) + '\n';
  }
  text += '--------------------------------\n';
  const total = `Rp ${formatNumber(receipt.total)}`;
  text += formatLine('TOTAL', total, 32) + '\n';
  const payment = `Rp ${formatNumber(receipt.payment)}`;
  text += formatLine('Bayar', payment, 32) + '\n';
  const change = `Rp ${formatNumber(receipt.change)}`;
  text += formatLine('Kembali', change, 32) + '\n';
  text += '\n';
  text += alignText('*** Terima Kasih ***', 'center', 32) + '\n';
  text += '================================\n';
  text += '\n\n\n\n\n';
  return text;
};

/**
 * Opens a URL using Android Intent via iframe (works better than window.location.href on some browsers)
 */
const openViaIntentIframe = (url: string): void => {
  try {
    // Try iframe method first (more reliable on Android Chrome)
    const iframe = document.createElement('iframe');
    iframe.style.display = 'none';
    iframe.style.position = 'absolute';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.src = url;
    document.body.appendChild(iframe);
    setTimeout(() => {
      if (document.body.contains(iframe)) {
        document.body.removeChild(iframe);
      }
    }, 3000);
    console.log('RawBT Intent triggered via iframe');
  } catch (e) {
    console.warn('iframe method failed, falling back to window.location', e);
    window.location.href = url;
  }
};

/**
 * Print via RawBT - generates text and calls printViaRawBTDirect (direct URL scheme)
 */
export const printViaRawBT = async (receipt: RawBTReceipt, elements?: any, transaction?: any, storeInfo?: { name: string; address: string; phone: string }): Promise<boolean> => {
  try {
    let text = receipt.customText;
    if (!text && elements && elements.length > 0) {
      text = generateReceiptText(elements, transaction, storeInfo);
    }
    if (!text) {
      text = generateDefaultReceiptText(receipt, storeInfo ?? undefined);
    }
    if (!text || text.length === 0) {
      console.error('No receipt text generated');
      return false;
    }
    console.log('=== Receipt Text for RawBT ===');
    console.log('Text length:', text.length);
    console.log('==============================');
    // Use direct URL scheme (most reliable for printing)
    return await printViaRawBTDirect(text);
  } catch (error) {
    console.error('RawBT print error:', error);
    return false;
  }
};

/**
 * Print via RawBT - Direct URL scheme method (most reliable)
 * Format: rawbt:<encoded_text>
 */
export const printViaRawBTDirect = async (text?: string): Promise<boolean> => {
  try {
    if (!text || text.length === 0) {
      console.error('No text to print');
      return false;
    }

    console.log('=== RawBT Direct Print Debug ===');
    console.log('Using RawBT Direct URL scheme method');
    console.log('Text length:', text.length);
    console.log('==================================');

    // Encode text for RawBT URL scheme
    const encodedText = encodeURIComponent(text);
    const rawbtUrl = `rawbt:${encodedText}`;
    
    console.log('RawBT URL length:', rawbtUrl.length);
    console.log('Opening RawBT URL...');
    
    // Try iframe method first
    try {
      const iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.style.position = 'absolute';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.src = rawbtUrl;
      document.body.appendChild(iframe);
      console.log('RawBT triggered via iframe');
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 3000);
      return true;
    } catch (iframeError) {
      console.warn('iframe method failed, trying window.location', iframeError);
    }

    // Fallback to window.location.href
    console.log('Falling back to window.location.href');
    window.location.href = rawbtUrl;
    return true;
  } catch (error) {
    console.error('RawBT Direct print error:', error);
    return false;
  }
};

/**
 * Print via RawBT using Android Intent (fallback method)
 */
export const printViaRawBTIntent = async (text?: string, forceDirect?: boolean): Promise<boolean> => {
  try {
    if (!text || text.length === 0) {
      console.error('No text to print for Intent');
      return false;
    }

    console.log('=== RawBT Intent Debug ===');
    console.log('Using RawBT Intent method');
    console.log('Text length:', text.length);
    console.log('forceDirect:', forceDirect);
    console.log('=========================');

    const encodedText = encodeURIComponent(text);
    
    // Use Android Intent URL format for RawBT
    // This format tells Android to send the text to RawBT for printing
    const intentUrl = `intent:#Intent;action=android.intent.action.SEND;type=text/plain;S.android.intent.extra.TEXT=${encodedText};component=ru.a402d.rawbt/.RawBTActivity;end`;
    
    console.log('Intent URL length:', intentUrl.length);
    
    if (forceDirect) {
      window.location.href = intentUrl;
    } else {
      openViaIntentIframe(intentUrl);
    }
    return true;
  } catch (error) {
    console.error('RawBT Intent error:', error);
    return false;
  }
};

/**
 * Print via RawBT HTTP server method - now properly generates text from template
 */
export const printViaRawBTHTTP = async (receipt: RawBTReceipt, elements?: any, transaction?: any, storeInfo?: { name: string; address: string; phone: string }, port: number = 8080): Promise<boolean> => {
  try {
    // Generate text with priority: customText > generated from template > default
    let text = receipt.customText;
    if (!text && elements && elements.length > 0) {
      text = generateReceiptText(elements, transaction, storeInfo);
    }
    if (!text) {
      text = generateDefaultReceiptText(receipt);
    }

    await fetch(`http://localhost:${port}/`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      body: text,
      mode: 'no-cors',
    });
    return true;
  } catch (error) {
    console.warn('RawBT HTTP print not available:', error);
    return false;
  }
};


export interface SmartPrintOptions {
  forceRawBT?: boolean;
  onRawBTFail?: () => void;
  browserPrintFallback?: (receipt: RawBTReceipt) => Promise<boolean>;
  elements?: any[];
  transaction?: any;
  storeInfo?: { name: string; address: string; phone: string } | null;
}

/**
 * Smart Print Receipt - Automatically chooses print method based on device
 * 
 * @param receipt - Receipt data object
 * @param options - Smart print options including elements, transaction, storeInfo for template rendering
 * @returns Promise<boolean> - Success status
 */
export const smartPrintReceipt = async (
  receipt: RawBTReceipt, 
  options?: SmartPrintOptions
): Promise<boolean> => {
  const isMobile = isMobileDevice();
  const isRawBT = isRawBTAvailable();
  
  // Extract template data from options
  const elements = options?.elements;
  const transaction = options?.transaction;
  const storeInfo = options?.storeInfo;
  
  if (options?.forceRawBT || (isMobile && isRawBT)) {
    console.log('Attempting RawBT print...');
    console.log('Has customText:', !!receipt.customText);
    console.log('CustomText length:', receipt.customText?.length || 0);
    console.log('Has template elements:', !!elements, elements?.length || 0);
    
    // 1. Try Direct URL scheme method first (most reliable for printing)
    let result = await printViaRawBT(receipt, elements || [], transaction, storeInfo ?? undefined);
    if (result) return true;
    
    // 2. Fallback to Direct method with generated text
    const directText = receipt.customText || generateReceiptText(elements || [], transaction, storeInfo ?? undefined) || generateDefaultReceiptText(receipt, storeInfo ?? undefined);
    result = await printViaRawBTDirect(directText);
    if (result) return true;
    
    // 3. Fallback to Intent method
    result = await printViaRawBTIntent(directText, true);
    if (result) return true;
    
    // 4. Fallback to HTTP method
    result = await printViaRawBTHTTP(receipt, elements || [], transaction, storeInfo ?? undefined);
    if (result) return true;
    
    console.warn('All RawBT methods failed');
    
    if (options?.onRawBTFail) {
      options.onRawBTFail();
    }
    
    if (options?.browserPrintFallback) {
      console.log('Falling back to browser print');
      return options.browserPrintFallback(receipt);
    }
    
    return false;
  }
  
  // Not Android or RawBT not available - use browser print fallback
  if (options?.browserPrintFallback) {
    console.log('Using browser print fallback (non-Android device)');
    return options.browserPrintFallback(receipt);
  }
  
  console.log('No print method available for this device');
  return false;
};

export default {
  isRawBTAvailable,
  isAndroid,
  isMobileDevice,
  printViaRawBT,
  printViaRawBTDirect,
  printViaRawBTIntent,
  printViaRawBTHTTP,
  smartPrintReceipt,
  generateDefaultReceiptText,
  generateReceiptText,
};