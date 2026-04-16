const mysql = require('mysql2/promise');
require('dotenv').config();

const generateId = () => `el_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

const generateElementsFromConfig = (config) => {
  const elements = [];
  
  if (config.show_company_name !== 0) {
    elements.push({ id: generateId(), type: 'text', content: 'NAMA TOKO', align: 'center', bold: true, size: 'lg', marginBottom: 2 });
  }
  if (config.show_company_address !== 0) {
    elements.push({ id: generateId(), type: 'text', content: 'Jl. Contoh No. 123, Jakarta', align: 'center', size: 'xs', marginBottom: 1 });
    elements.push({ id: generateId(), type: 'text', content: 'Telp: 021-12345678', align: 'center', size: 'xs', marginBottom: 4 });
  }
  elements.push({ id: generateId(), type: 'line', marginBottom: 4 });
  
  if (config.header_text) {
    elements.push({ id: generateId(), type: 'text', content: config.header_text, align: 'center', size: 'xs', marginBottom: 4 });
  }
  
  elements.push({ id: generateId(), type: 'row', label: 'No. Transaksi', value: 'TRX-20240101-001', labelAlign: 'left', valueAlign: 'right', separator: ':', marginBottom: 2 });
  
  if (config.show_transaction_date !== 0) {
    elements.push({ id: generateId(), type: 'row', label: 'Tanggal', value: '01/01/2024 14:30', labelAlign: 'left', valueAlign: 'right', separator: ':', marginBottom: 2 });
  }
  
  if (config.show_cashier !== 0) {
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
  
  if (config.show_thank_you_message !== 0) {
    elements.push({ id: generateId(), type: 'text', content: config.footer_text || 'Terima kasih atas kunjungan Anda!', align: 'center', size: 'sm', marginBottom: 2 });
  }
  
  return elements;
};

(async () => {
  const pool = await mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  try {
    const [templates] = await pool.query(
      'SELECT * FROM receipt_templates WHERE elements IS NULL OR elements = "" OR elements = "[]"'
    );

    console.log(`Found ${templates.length} templates that need elements update`);

    for (const template of templates) {
      const elements = generateElementsFromConfig(template);
      const elementsJson = JSON.stringify(elements);
      
      await pool.query(
        'UPDATE receipt_templates SET elements = ? WHERE id = ?',
        [elementsJson, template.id]
      );
      
      console.log(`Updated template "${template.name}" (ID: ${template.id}) with ${elements.length} elements`);
      console.log(`  - show_cashier: ${template.show_cashier}`);
      console.log(`  - Generated cashier element: ${elements.some(e => e.label === 'Kasir') ? 'YES' : 'NO'}`);
    }

    console.log('Done updating templates!');
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await pool.end();
  }
})();