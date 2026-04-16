import pool from '../config/database';

(async () => {
  try {
    const [rows]: any = await pool.query('SHOW TABLES LIKE "settings"');
    console.log('Settings table exists:', rows.length > 0);
    
    if (rows.length > 0) {
      const [cols]: any = await pool.query('DESCRIBE settings');
      console.log('Columns:', cols.map((c: any) => c.Field));
      
      // Check plan_features
      const [pfRows]: any = await pool.query('SHOW TABLES LIKE "plan_features"');
      console.log('plan_features table exists:', pfRows.length > 0);
      
      if (pfRows.length > 0) {
        const [pfData]: any = await pool.query('SELECT * FROM plan_features LIMIT 5');
        console.log('Sample plan_features:', pfData);
      }
      
      // Check company_subscriptions
      const [csRows]: any = await pool.query('SELECT * FROM company_subscriptions LIMIT 5');
      console.log('Sample company_subscriptions:', csRows);
    }
    
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
})();