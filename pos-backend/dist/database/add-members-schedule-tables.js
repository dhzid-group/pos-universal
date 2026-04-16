"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = __importDefault(require("../config/database"));
async function addTables() {
    try {
        // Create members table
        await database_1.default.query(`
      CREATE TABLE IF NOT EXISTS members (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        member_number VARCHAR(50) UNIQUE NOT NULL,
        full_name VARCHAR(100) NOT NULL,
        phone VARCHAR(20) NOT NULL,
        email VARCHAR(100),
        address TEXT,
        city VARCHAR(100),
        tier ENUM('bronze', 'silver', 'gold', 'platinum') DEFAULT 'bronze',
        points INT DEFAULT 0,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
      )
    `);
        console.log('✓ Created members table');
        // Create vouchers table
        await database_1.default.query(`
      CREATE TABLE IF NOT EXISTS vouchers (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        member_id INT,
        name VARCHAR(100) NOT NULL,
        code VARCHAR(50) NOT NULL,
        discount DECIMAL(10,2) NOT NULL,
        discount_type ENUM('percentage', 'fixed') DEFAULT 'percentage',
        expiry_date DATE,
        used BOOLEAN DEFAULT FALSE,
        used_date DATE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
        FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE SET NULL
      )
    `);
        console.log('✓ Created vouchers table');
        // Create point_history table
        await database_1.default.query(`
      CREATE TABLE IF NOT EXISTS point_history (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        member_id INT NOT NULL,
        type ENUM('earned', 'redeemed', 'expired', 'bonus') NOT NULL,
        points INT NOT NULL,
        description TEXT,
        reference VARCHAR(100),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
        FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
      )
    `);
        console.log('✓ Created point_history table');
        // Create schedule_events table
        await database_1.default.query(`
      CREATE TABLE IF NOT EXISTS schedule_events (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        title VARCHAR(200) NOT NULL,
        type ENUM('reservation', 'delivery', 'pickup', 'event') NOT NULL,
        event_date DATE NOT NULL,
        start_time TIME,
        end_time TIME,
        customer_name VARCHAR(100),
        customer_phone VARCHAR(20),
        customer_email VARCHAR(100),
        location TEXT,
        notes TEXT,
        status ENUM('pending', 'confirmed', 'completed', 'cancelled') DEFAULT 'pending',
        products JSON,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
      )
    `);
        console.log('✓ Created schedule_events table');
        // Create indexes (MySQL doesn't support IF NOT EXISTS for indexes, so we catch errors)
        const indexes = [
            'CREATE INDEX idx_member_company ON members(company_id)',
            'CREATE INDEX idx_member_phone ON members(phone)',
            'CREATE INDEX idx_voucher_company ON vouchers(company_id)',
            'CREATE INDEX idx_voucher_member ON vouchers(member_id)',
            'CREATE INDEX idx_point_history_member ON point_history(member_id)',
            'CREATE INDEX idx_schedule_company ON schedule_events(company_id)',
            'CREATE INDEX idx_schedule_date ON schedule_events(event_date)'
        ];
        for (const idx of indexes) {
            try {
                await database_1.default.query(idx);
            }
            catch (e) {
                if (e.code !== 'ER_DUP_KEY') {
                    // Ignore duplicate key errors, log others
                    console.log(`  Note: ${e.code} - skipping index`);
                }
            }
        }
        console.log('✓ Created indexes');
        console.log('\n✓ All tables created successfully!');
        process.exit(0);
    }
    catch (error) {
        console.error('Error creating tables:', error);
        process.exit(1);
    }
}
addTables();
