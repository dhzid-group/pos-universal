"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Migration: Add elements column to receipt_templates table
 * This adds the JSON column needed to store designer elements
 */
const promise_1 = __importDefault(require("mysql2/promise"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
async function runMigration() {
    let connection = null;
    try {
        connection = await promise_1.default.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME || 'universal_pos',
            multipleStatements: true
        });
        console.log('Checking receipt_templates table structure...');
        // Check if elements column exists
        const [columns] = await connection.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = ? 
      AND TABLE_NAME = 'receipt_templates' 
      AND COLUMN_NAME = 'elements'
    `, [process.env.DB_NAME || 'universal_pos']);
        if (columns.length === 0) {
            console.log('Adding elements column to receipt_templates...');
            await connection.query(`
        ALTER TABLE receipt_templates 
        ADD COLUMN elements JSON AFTER is_default
      `);
            console.log('✓ elements column added');
        }
        else {
            console.log('✓ elements column already exists');
        }
        // Check if we need a receipt_template_items table for items footer
        const [tableExists] = await connection.query(`
      SELECT TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = ? 
      AND TABLE_NAME = 'receipt_template_items'
    `, [process.env.DB_NAME || 'universal_pos']);
        if (tableExists.length === 0) {
            console.log('Creating receipt_template_items table...');
            await connection.query(`
        CREATE TABLE IF NOT EXISTS receipt_template_items (
          id INT AUTO_INCREMENT PRIMARY KEY,
          template_id INT NOT NULL,
          company_id INT NOT NULL,
          item_type VARCHAR(50) NOT NULL,
          sort_order INT DEFAULT 0,
          content TEXT,
          config JSON,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (template_id) REFERENCES receipt_templates(id) ON DELETE CASCADE,
          FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
          INDEX idx_template (template_id),
          INDEX idx_company (company_id)
        )
      `);
            console.log('✓ receipt_template_items table created');
        }
        else {
            console.log('✓ receipt_template_items table already exists');
        }
        console.log('Migration completed successfully!');
    }
    catch (error) {
        console.error('Migration error:', error);
    }
    finally {
        if (connection) {
            await connection.end();
        }
    }
}
runMigration();
