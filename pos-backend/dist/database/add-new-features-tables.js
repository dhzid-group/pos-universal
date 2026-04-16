"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const promise_1 = __importDefault(require("mysql2/promise"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
async function runMigrations() {
    const connection = await promise_1.default.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'universal_pos',
        multipleStatements: true
    });
    try {
        console.log('Running feature tables migration...');
        // Inventory Transfers
        await connection.query(`
      CREATE TABLE IF NOT EXISTS inventory_transfers (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        from_warehouse_id INT NOT NULL,
        to_warehouse_id INT NOT NULL,
        transfer_date DATE NOT NULL,
        notes TEXT,
        status ENUM('pending', 'approved', 'rejected', 'completed') DEFAULT 'pending',
        rejection_reason TEXT,
        created_by INT,
        approved_by INT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        completed_at TIMESTAMP NULL,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
        FOREIGN KEY (from_warehouse_id) REFERENCES warehouses(id) ON DELETE CASCADE,
        FOREIGN KEY (to_warehouse_id) REFERENCES warehouses(id) ON DELETE CASCADE,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL,
        INDEX idx_company (company_id),
        INDEX idx_status (status),
        INDEX idx_transfer_date (transfer_date)
      )
    `);
        await connection.query(`
      CREATE TABLE IF NOT EXISTS inventory_transfer_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        transfer_id INT NOT NULL,
        company_id INT NOT NULL,
        product_id INT NOT NULL,
        quantity INT NOT NULL,
        status ENUM('pending', 'completed', 'cancelled') DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (transfer_id) REFERENCES inventory_transfers(id) ON DELETE CASCADE,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
        INDEX idx_transfer (transfer_id),
        INDEX idx_company_product (company_id, product_id)
      )
    `);
        // Returns
        await connection.query(`
      CREATE TABLE IF NOT EXISTS returns (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        transaction_id INT NOT NULL,
        reason TEXT NOT NULL,
        notes TEXT,
        total_refund_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
        status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
        requested_by INT,
        approved_by INT,
        rejection_reason TEXT,
        refund_method VARCHAR(50) DEFAULT 'original',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        approved_at TIMESTAMP NULL,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
        FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE,
        FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL,
        INDEX idx_company (company_id),
        INDEX idx_status (status),
        INDEX idx_transaction (transaction_id)
      )
    `);
        await connection.query(`
      CREATE TABLE IF NOT EXISTS return_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        return_id INT NOT NULL,
        company_id INT NOT NULL,
        transaction_item_id INT NOT NULL,
        quantity INT NOT NULL,
        refund_amount DECIMAL(15,2) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (return_id) REFERENCES returns(id) ON DELETE CASCADE,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
        FOREIGN KEY (transaction_item_id) REFERENCES transaction_items(id) ON DELETE CASCADE,
        INDEX idx_return (return_id)
      )
    `);
        // Tax Settings
        await connection.query(`
      CREATE TABLE IF NOT EXISTS company_tax_settings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL UNIQUE,
        tax_rate DECIMAL(5,2) NOT NULL DEFAULT 11,
        is_tax_inclusive BOOLEAN DEFAULT FALSE,
        tax_number VARCHAR(50),
        tax_address TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
      )
    `);
        // Receipt Templates
        await connection.query(`
      CREATE TABLE IF NOT EXISTS receipt_templates (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        name VARCHAR(100) NOT NULL,
        header_text TEXT,
        footer_text TEXT,
        show_company_logo BOOLEAN DEFAULT TRUE,
        show_company_name BOOLEAN DEFAULT TRUE,
        show_company_address BOOLEAN DEFAULT TRUE,
        show_cashier BOOLEAN DEFAULT TRUE,
        show_tax_number BOOLEAN DEFAULT FALSE,
        show_transaction_date BOOLEAN DEFAULT TRUE,
        show_thank_you_message BOOLEAN DEFAULT TRUE,
        custom_css TEXT,
        paper_width INT DEFAULT 80,
        is_default BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
        INDEX idx_company (company_id)
      )
    `);
        // Notifications
        await connection.query(`
      CREATE TABLE IF NOT EXISTS company_notifications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        user_id INT,
        type ENUM('low_stock', 'transfer', 'return', 'attendance', 'sales_report', 'daily_summary', 'system') NOT NULL,
        title VARCHAR(200) NOT NULL,
        message TEXT NOT NULL,
        data JSON,
        sender_id INT,
        is_read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        read_at TIMESTAMP NULL,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE SET NULL,
        INDEX idx_company_user (company_id, user_id),
        INDEX idx_unread (company_id, is_read),
        INDEX idx_created_at (created_at)
      )
    `);
        // Notification Preferences
        await connection.query(`
      CREATE TABLE IF NOT EXISTS user_notification_preferences (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        user_id INT NOT NULL,
        notify_low_stock BOOLEAN DEFAULT TRUE,
        notify_transfer BOOLEAN DEFAULT TRUE,
        notify_returns BOOLEAN DEFAULT TRUE,
        notify_attendance BOOLEAN DEFAULT TRUE,
        notify_daily_report BOOLEAN DEFAULT FALSE,
        notify_sales_target BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE KEY unique_user_company (company_id, user_id)
      )
    `);
        // Add split payment support to transactions
        await connection.query(`
      CREATE TABLE IF NOT EXISTS split_payments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        transaction_id INT NOT NULL,
        payment_method VARCHAR(20) NOT NULL,
        amount DECIMAL(15,2) NOT NULL,
        reference_number VARCHAR(100),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
        FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE,
        INDEX idx_transaction (transaction_id)
      )
    `);
        // Add tax_amount column if not exists
        try {
            await connection.query(`ALTER TABLE transactions ADD COLUMN tax_amount DECIMAL(15,2) DEFAULT 0`);
        }
        catch (e) {
            console.log('tax_amount column may already exist');
        }
        console.log('Feature tables migration completed!');
    }
    catch (error) {
        console.error('Migration error:', error);
    }
    finally {
        await connection.end();
    }
}
runMigrations();
