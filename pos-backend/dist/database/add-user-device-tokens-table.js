"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = __importDefault(require("../config/database"));
async function addUserDeviceTokensTable() {
    try {
        await database_1.default.query(`
      CREATE TABLE IF NOT EXISTS user_device_tokens (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        company_id INT NOT NULL,
        device_token TEXT NOT NULL,
        device_type VARCHAR(50) DEFAULT 'web_push',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY unique_user_device (user_id, device_type),
        INDEX idx_company (company_id),
        INDEX idx_user (user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
        console.log('✅ user_device_tokens table created successfully');
    }
    catch (error) {
        console.error('❌ Error creating user_device_tokens table:', error);
    }
    finally {
        await database_1.default.end();
    }
}
addUserDeviceTokensTable();
