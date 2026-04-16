"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = __importDefault(require("../config/database"));
async function addAttendanceTable() {
    try {
        // Create attendance table
        await database_1.default.query(`
      CREATE TABLE IF NOT EXISTS attendance (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        user_id INT NOT NULL,
        store_id INT,
        date DATE NOT NULL,
        check_in TIME,
        check_out TIME,
        status ENUM('present', 'late', 'absent', 'leave', 'sick') DEFAULT 'present',
        location VARCHAR(255),
        latitude DECIMAL(10, 8),
        longitude DECIMAL(11, 8),
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE SET NULL,
        UNIQUE KEY unique_user_date (user_id, date)
      )
    `);
        console.log('✓ Created attendance table');
        // Create indexes
        const indexes = [
            'CREATE INDEX idx_attendance_company ON attendance(company_id)',
            'CREATE INDEX idx_attendance_date ON attendance(date)',
            'CREATE INDEX idx_attendance_user ON attendance(user_id)',
            'CREATE INDEX idx_attendance_status ON attendance(status)'
        ];
        for (const idx of indexes) {
            try {
                await database_1.default.query(idx);
            }
            catch (e) {
                if (e.code !== 'ER_DUP_KEY') {
                    console.log(`  Note: ${e.code} - skipping index`);
                }
            }
        }
        console.log('✓ Created indexes');
        console.log('\n✓ Attendance table created successfully!');
        process.exit(0);
    }
    catch (error) {
        console.error('Error creating attendance table:', error);
        process.exit(1);
    }
}
addAttendanceTable();
