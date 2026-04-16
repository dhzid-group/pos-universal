"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = __importDefault(require("../config/database"));
async function addCheckOutColumn() {
    try {
        // Add check_out column
        try {
            await database_1.default.query(`ALTER TABLE attendance ADD COLUMN check_out TIME NULL AFTER check_in`);
            console.log('✓ Added check_out column');
        }
        catch (e) {
            if (e.code === 'ER_DUP_FIELDNAME') {
                console.log('  check_out column already exists');
            }
            else {
                throw e;
            }
        }
        console.log('\n✓ check_out column added successfully!');
        process.exit(0);
    }
    catch (error) {
        console.error('Error adding check_out column:', error);
        process.exit(1);
    }
}
addCheckOutColumn();
