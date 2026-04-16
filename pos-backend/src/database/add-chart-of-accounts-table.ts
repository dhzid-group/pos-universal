import pool from '../config/database';

export const runMigration = async () => {
  const connection = await pool.getConnection();
  try {
    console.log('Adding chart_of_accounts table...');

    await connection.query(`
      CREATE TABLE IF NOT EXISTS chart_of_accounts (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL,
          account_code VARCHAR(20) NOT NULL,
          account_name VARCHAR(100) NOT NULL,
          account_type ENUM('Asset', 'Liability', 'Equity', 'Revenue', 'Expense', 'Cost of Goods Sold', 'Other Income', 'Other Expense') NOT NULL,
          parent_account_id INT NULL,
          is_active BOOLEAN DEFAULT TRUE,
          opening_balance DECIMAL(15,2) DEFAULT 0,
          opening_balance_type ENUM('debit', 'credit') DEFAULT 'debit',
          created_by INT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
          FOREIGN KEY (parent_account_id) REFERENCES chart_of_accounts(id) ON DELETE SET NULL,
          FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
          UNIQUE KEY unique_account_code (company_id, account_code)
      );
    `);

    // MySQL doesn't support IF NOT EXISTS for indexes, so we use a workaround
    try {
      await connection.query(`
        CREATE INDEX idx_chart_of_accounts_company ON chart_of_accounts(company_id);
      `);
    } catch (error: any) {
      // Ignore error if index already exists
      if (error.code !== 'ER_DUP_KEY_NAME') {
        throw error;
      }
    }

    console.log('chart_of_accounts table added successfully.');
  } catch (error) {
    console.error('Error adding chart_of_accounts table:', error);
    throw error;
  } finally {
    connection.release();
  }
};

// Jika file ini dijalankan secara langsung (misal dari npm script)
if (require.main === module) {
  runMigration()
    .then(() => {
      console.log('Migration completed successfully.');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Migration failed:', error);
      process.exit(1);
    });
}