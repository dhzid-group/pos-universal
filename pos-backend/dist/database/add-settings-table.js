"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = __importDefault(require("../config/database"));
async function addSettingsTable() {
    try {
        // Create settings table
        await database_1.default.query(`
      CREATE TABLE IF NOT EXISTS settings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        setting_key VARCHAR(100) NOT NULL,
        setting_value TEXT,
        setting_type ENUM('string', 'number', 'boolean', 'json') DEFAULT 'string',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
        UNIQUE KEY unique_company_key (company_id, setting_key)
      )
    `);
        console.log('✓ Created settings table');
        // Create indexes
        try {
            await database_1.default.query('CREATE INDEX idx_settings_company ON settings(company_id)');
            await database_1.default.query('CREATE INDEX idx_settings_key ON settings(setting_key)');
            console.log('✓ Created indexes');
        }
        catch (e) {
            if (e.code !== 'ER_DUP_KEY') {
                console.log('  Note: Index creation skipped');
            }
        }
        console.log('\n✓ Settings table created successfully!');
        process.exit(0);
    }
    catch (error) {
        console.error('Error creating settings table:', error);
        process.exit(1);
    }
}
addSettingsTable();
