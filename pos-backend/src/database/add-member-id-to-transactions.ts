import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

async function runMigration() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'universal_pos'
  });

  try {
    console.log('Running migration: Add member_id to transactions...');

    // Check if column exists
    const [columns]: any = await connection.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS 
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'transactions' AND COLUMN_NAME = 'member_id'`,
      [process.env.DB_NAME || 'universal_pos']
    );

    if (columns.length > 0) {
      console.log('member_id column already exists in transactions table');
    } else {
      // Add member_id column
      await connection.query(`
        ALTER TABLE transactions 
        ADD COLUMN member_id INT NULL,
        ADD CONSTRAINT fk_member FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE SET NULL
      `);
      console.log('Added member_id column to transactions table');
    }

    // Check if points_earned column exists
    const [pointsColumns]: any = await connection.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS 
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'transactions' AND COLUMN_NAME = 'points_earned'`,
      [process.env.DB_NAME || 'universal_pos']
    );

    if (pointsColumns.length === 0) {
      await connection.query(`
        ALTER TABLE transactions 
        ADD COLUMN points_earned INT DEFAULT 0,
        ADD COLUMN items_count INT DEFAULT 0
      `);
      console.log('Added points_earned and items_count columns to transactions table');
    } else {
      console.log('points_earned column already exists');
    }

    console.log('Migration completed successfully!');
  } catch (error) {
    console.error('Migration error:', error);
  } finally {
    await connection.end();
  }
}

runMigration();