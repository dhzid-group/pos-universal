"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const promise_1 = __importDefault(require("mysql2/promise"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
async function runMigration() {
    const connection = await promise_1.default.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'universal_pos',
    });
    try {
        console.log('Running company_feature_overrides migration...');
        await connection.query(`
      CREATE TABLE IF NOT EXISTS company_feature_overrides (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        feature_id VARCHAR(50) NOT NULL,
        enabled BOOLEAN DEFAULT FALSE,
        override_by INT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY unique_company_feature (company_id, feature_id),
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
        FOREIGN KEY (override_by) REFERENCES users(id) ON DELETE SET NULL
      )
    `);
        console.log('company_feature_overrides table created successfully!');
    }
    catch (error) {
        console.error('Migration error:', error);
    }
    finally {
        await connection.end();
    }
}
runMigration();
