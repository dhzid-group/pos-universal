import pool from '../config/database';

async function updateSellingPrices() {
  try {
    const [result]: any = await pool.query(
      'UPDATE products SET selling_price = cost_price WHERE selling_price = 0 OR selling_price IS NULL'
    );
    console.log(`Updated ${result.affectedRows} products with selling_price = cost_price`);
    process.exit(0);
  } catch (error) {
    console.error('Error updating selling prices:', error);
    process.exit(1);
  }
}

updateSellingPrices();