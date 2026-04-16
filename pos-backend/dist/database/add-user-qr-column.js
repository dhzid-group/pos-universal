"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = __importDefault(require("../config/database"));
async function addUserQrColumn() {
    try {
        // Add qr_code column to users table
        try {
            await database_1.default.query(`ALTER TABLE users ADD COLUMN qr_code VARCHAR(500) NULL`);
            console.log('✓ Added qr_code column');
        }
        catch (e) {
            if (e.code === 'ER_DUP_FIELDNAME') {
                console.log('  qr_code column already exists');
            }
            else {
                throw e;
            }
        }
        try {
            await database_1.default.query(`ALTER TABLE users ADD COLUMN qr_expires_at TIMESTAMP NULL`);
            console.log('✓ Added qr_expires_at column');
        }
        catch (e) {
            if (e.code === 'ER_DUP_FIELDNAME') {
                console.log('  qr_expires_at column already exists');
            }
            else {
                throw e;
            }
        }
        console.log('✓ Added qr_code and qr_expires_at columns to users table');
        // Create index
        try {
            await database_1.default.query('CREATE INDEX idx_users_qr_code ON users(qr_code)');
            console.log('✓ Created index on qr_code');
        }
        catch (e) {
            if (e.code !== 'ER_DUP_KEY') {
                console.log(`  Note: ${e.code} - skipping index`);
            }
        }
        console.log('\n✓ User QR columns added successfully!');
        process.exit(0);
    }
    catch (error) {
        console.error('Error adding user QR columns:', error);
        process.exit(1);
    }
}
addUserQrColumn();
