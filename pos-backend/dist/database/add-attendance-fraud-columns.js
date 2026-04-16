"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = __importDefault(require("../config/database"));
async function addAttendanceFraudColumns() {
    try {
        // Add ip_address column
        try {
            await database_1.default.query(`ALTER TABLE attendance ADD COLUMN ip_address VARCHAR(45) NULL`);
            console.log('✓ Added ip_address column');
        }
        catch (e) {
            if (e.code === 'ER_DUP_FIELDNAME') {
                console.log('  ip_address column already exists');
            }
            else {
                throw e;
            }
        }
        // Add device_info column
        try {
            await database_1.default.query(`ALTER TABLE attendance ADD COLUMN device_info VARCHAR(500) NULL`);
            console.log('✓ Added device_info column');
        }
        catch (e) {
            if (e.code === 'ER_DUP_FIELDNAME') {
                console.log('  device_info column already exists');
            }
            else {
                throw e;
            }
        }
        // Add check_in_method column
        try {
            await database_1.default.query(`ALTER TABLE attendance ADD COLUMN check_in_method VARCHAR(50) NULL`);
            console.log('✓ Added check_in_method column');
        }
        catch (e) {
            if (e.code === 'ER_DUP_FIELDNAME') {
                console.log('  check_in_method column already exists');
            }
            else {
                throw e;
            }
        }
        // Create indexes
        try {
            await database_1.default.query('CREATE INDEX idx_attendance_ip ON attendance(ip_address)');
            console.log('✓ Created index on ip_address');
        }
        catch (e) {
            if (e.code !== 'ER_DUP_KEY') {
                console.log(`  Note: ${e.code} - skipping index`);
            }
        }
        try {
            await database_1.default.query('CREATE INDEX idx_attendance_method ON attendance(check_in_method)');
            console.log('✓ Created index on check_in_method');
        }
        catch (e) {
            if (e.code !== 'ER_DUP_KEY') {
                console.log(`  Note: ${e.code} - skipping index`);
            }
        }
        console.log('\n✓ Attendance fraud prevention columns added successfully!');
        process.exit(0);
    }
    catch (error) {
        console.error('Error adding attendance fraud columns:', error);
        process.exit(1);
    }
}
addAttendanceFraudColumns();
