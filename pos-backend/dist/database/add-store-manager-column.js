"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = __importDefault(require("../config/database"));
async function addStoreManagerColumn() {
    try {
        // Check if column already exists
        const [columns] = await database_1.default.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = 'universal_pos' 
      AND TABLE_NAME = 'stores' 
      AND COLUMN_NAME = 'manager_id'
    `);
        if (columns.length > 0) {
            console.log('manager_id column already exists in stores table');
            process.exit(0);
        }
        // Add manager_id column to stores table
        await database_1.default.query(`
      ALTER TABLE stores 
      ADD COLUMN manager_id INT NULL AFTER is_active,
      ADD FOREIGN KEY (manager_id) REFERENCES users(id) ON DELETE SET NULL
    `);
        console.log('Successfully added manager_id column to stores table');
        process.exit(0);
    }
    catch (error) {
        console.error('Error adding manager_id column:', error);
        process.exit(1);
    }
}
addStoreManagerColumn();
