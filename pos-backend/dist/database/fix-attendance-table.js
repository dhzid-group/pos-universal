"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = __importDefault(require("../config/database"));
async function fixAttendanceTable() {
    try {
        console.log('Checking attendance table structure...\n');
        // Get current columns
        const [columns] = await database_1.default.query('SHOW COLUMNS FROM attendance');
        const columnNames = columns.map((c) => c.Field);
        console.log('Current columns:', columnNames.join(', '));
        // Add missing columns
        const columnsToAdd = [
            { name: 'check_in', sql: 'ALTER TABLE attendance ADD COLUMN check_in TIME NULL AFTER date' },
            { name: 'check_out', sql: 'ALTER TABLE attendance ADD COLUMN check_out TIME NULL AFTER check_in' },
            { name: 'status', sql: "ALTER TABLE attendance ADD COLUMN status ENUM('present', 'late', 'absent', 'leave', 'sick') DEFAULT 'present' AFTER check_out" },
            { name: 'location', sql: 'ALTER TABLE attendance ADD COLUMN location VARCHAR(255) NULL AFTER status' },
            { name: 'latitude', sql: 'ALTER TABLE attendance ADD COLUMN latitude DECIMAL(10, 8) NULL AFTER location' },
            { name: 'longitude', sql: 'ALTER TABLE attendance ADD COLUMN longitude DECIMAL(11, 8) NULL AFTER latitude' },
            { name: 'ip_address', sql: 'ALTER TABLE attendance ADD COLUMN ip_address VARCHAR(45) NULL AFTER longitude' },
            { name: 'device_info', sql: 'ALTER TABLE attendance ADD COLUMN device_info VARCHAR(500) NULL AFTER ip_address' },
            { name: 'check_in_method', sql: 'ALTER TABLE attendance ADD COLUMN check_in_method VARCHAR(50) NULL AFTER device_info' },
            { name: 'notes', sql: 'ALTER TABLE attendance ADD COLUMN notes TEXT NULL AFTER check_in_method' },
        ];
        for (const col of columnsToAdd) {
            if (!columnNames.includes(col.name)) {
                try {
                    await database_1.default.query(col.sql);
                    console.log(`✓ Added column: ${col.name}`);
                }
                catch (e) {
                    console.log(`  Error adding ${col.name}: ${e.message}`);
                }
            }
            else {
                console.log(`  Column ${col.name} already exists`);
            }
        }
        // Verify final structure
        const [finalColumns] = await database_1.default.query('SHOW COLUMNS FROM attendance');
        console.log('\n✓ Final attendance table columns:');
        finalColumns.forEach((c) => {
            console.log(`  - ${c.Field} (${c.Type}) ${c.Null === 'YES' ? 'NULL' : 'NOT NULL'}`);
        });
        process.exit(0);
    }
    catch (error) {
        console.error('Error fixing attendance table:', error);
        process.exit(1);
    }
}
fixAttendanceTable();
