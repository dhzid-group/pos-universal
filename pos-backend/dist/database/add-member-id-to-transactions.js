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
        database: process.env.DB_NAME || 'universal_pos'
    });
    try {
        console.log('Running migration: Add member_id to transactions...');
        // Check if column exists
        const [columns] = await connection.query(`SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS 
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'transactions' AND COLUMN_NAME = 'member_id'`, [process.env.DB_NAME || 'universal_pos']);
        if (columns.length > 0) {
            console.log('member_id column already exists in transactions table');
        }
        else {
            // Add member_id column
            await connection.query(`
        ALTER TABLE transactions 
        ADD COLUMN member_id INT NULL,
        ADD CONSTRAINT fk_member FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE SET NULL
      `);
            console.log('Added member_id column to transactions table');
        }
        // Check if points_earned column exists
        const [pointsColumns] = await connection.query(`SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS 
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'transactions' AND COLUMN_NAME = 'points_earned'`, [process.env.DB_NAME || 'universal_pos']);
        if (pointsColumns.length === 0) {
            await connection.query(`
        ALTER TABLE transactions 
        ADD COLUMN points_earned INT DEFAULT 0,
        ADD COLUMN items_count INT DEFAULT 0
      `);
            console.log('Added points_earned and items_count columns to transactions table');
        }
        else {
            console.log('points_earned column already exists');
        }
        console.log('Migration completed successfully!');
    }
    catch (error) {
        console.error('Migration error:', error);
    }
    finally {
        await connection.end();
    }
}
runMigration();
