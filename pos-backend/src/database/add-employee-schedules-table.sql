-- ============================================
-- MIGRATION: Add employee_schedules table
-- ============================================

CREATE TABLE IF NOT EXISTS employee_schedules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    user_id INT NOT NULL,
    day_of_week ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday') NOT NULL,
    shift_start TIME NOT NULL,
    shift_end TIME NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_schedule (company_id, user_id, day_of_week)
);

-- Create indexes for better query performance
CREATE INDEX idx_employee_schedules_company ON employee_schedules(company_id);
CREATE INDEX idx_employee_schedules_user ON employee_schedules(user_id);
CREATE INDEX idx_employee_schedules_day ON employee_schedules(day_of_week);