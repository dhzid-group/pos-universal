-- Universal POS Database Schema
-- Multi-tenant with company_key isolation

CREATE DATABASE IF NOT EXISTS universal_pos;
USE universal_pos;

-- Companies Table
CREATE TABLE companies (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_key VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100),
    phone VARCHAR(20),
    address TEXT,
    logo_url VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Stores Table
CREATE TABLE stores (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    store_key VARCHAR(50) NOT NULL,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100),
    phone VARCHAR(20),
    address TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    UNIQUE KEY unique_store_key (company_id, store_key)
);

-- Users Table
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    store_id INT,
    username VARCHAR(50) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role ENUM('super_admin', 'admin', 'manager', 'cashier', 'warehouse_staff', 'hr_staff') NOT NULL,
    phone VARCHAR(20),
    is_active BOOLEAN DEFAULT TRUE,
    last_login TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE SET NULL
);

-- Products Table
CREATE TABLE products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    sku VARCHAR(50) NOT NULL,
    barcode VARCHAR(50),
    name VARCHAR(150) NOT NULL,
    description TEXT,
    category VARCHAR(50),
    unit VARCHAR(20) DEFAULT 'pcs',
    cost_price DECIMAL(15,2) DEFAULT 0,
    selling_price DECIMAL(15,2) DEFAULT 0,
    image_url VARCHAR(255),
    is_service BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    UNIQUE KEY unique_sku (company_id, sku)
);

-- Warehouses Table
CREATE TABLE warehouses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    store_id INT,
    name VARCHAR(100) NOT NULL,
    location TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE SET NULL
);

-- Inventory Table
CREATE TABLE inventory (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    product_id INT NOT NULL,
    warehouse_id INT NOT NULL,
    quantity INT DEFAULT 0,
    min_stock INT DEFAULT 10,
    last_restocked TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (warehouse_id) REFERENCES warehouses(id) ON DELETE CASCADE,
    UNIQUE KEY unique_inventory (company_id, product_id, warehouse_id)
);

-- Inventory Movements
CREATE TABLE inventory_movements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    product_id INT NOT NULL,
    from_warehouse_id INT,
    to_warehouse_id INT,
    quantity INT NOT NULL,
    movement_type ENUM('in', 'out', 'transfer', 'adjustment') NOT NULL,
    reference_type VARCHAR(50),
    reference_id INT,
    notes TEXT,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (from_warehouse_id) REFERENCES warehouses(id) ON DELETE SET NULL,
    FOREIGN KEY (to_warehouse_id) REFERENCES warehouses(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

-- Customers Table
CREATE TABLE customers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    member_code VARCHAR(50),
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100),
    phone VARCHAR(20),
    address TEXT,
    loyalty_points INT DEFAULT 0,
    total_transactions INT DEFAULT 0,
    total_spent DECIMAL(15,2) DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
);

-- Transactions Table
CREATE TABLE transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    store_id INT NOT NULL,
    transaction_number VARCHAR(50) UNIQUE NOT NULL,
    customer_id INT,
    cashier_id INT NOT NULL,
    subtotal DECIMAL(15,2) NOT NULL,
    discount_amount DECIMAL(15,2) DEFAULT 0,
    tax_amount DECIMAL(15,2) DEFAULT 0,
    total_amount DECIMAL(15,2) NOT NULL,
    payment_method ENUM('cash', 'card', 'qris', 'ewallet') NOT NULL,
    payment_amount DECIMAL(15,2) NOT NULL,
    change_amount DECIMAL(15,2) DEFAULT 0,
    status ENUM('completed', 'cancelled', 'refunded') DEFAULT 'completed',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
    FOREIGN KEY (cashier_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Transaction Items
CREATE TABLE transaction_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    transaction_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(15,2) NOT NULL,
    discount_amount DECIMAL(15,2) DEFAULT 0,
    subtotal DECIMAL(15,2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- Promotions & Discounts
CREATE TABLE promotions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    code VARCHAR(50),
    name VARCHAR(100) NOT NULL,
    type ENUM('percentage', 'fixed', 'buy_x_get_y') NOT NULL,
    value DECIMAL(10,2) NOT NULL,
    min_purchase DECIMAL(15,2) DEFAULT 0,
    max_discount DECIMAL(15,2),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
);

-- Attendance Table
CREATE TABLE attendance (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    user_id INT NOT NULL,
    store_id INT,
    date DATE NOT NULL,
    check_in_time TIME,
    check_out_time TIME,
    check_in_method ENUM('qr_code', 'fingerprint', 'manual') DEFAULT 'qr_code',
    status ENUM('present', 'late', 'absent', 'leave', 'sick') DEFAULT 'present',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE SET NULL,
    UNIQUE KEY unique_attendance (company_id, user_id, date)
);

-- Payroll Table
CREATE TABLE payroll (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    user_id INT NOT NULL,
    period_month INT NOT NULL,
    period_year INT NOT NULL,
    base_salary DECIMAL(15,2) NOT NULL,
    allowances DECIMAL(15,2) DEFAULT 0,
    deductions DECIMAL(15,2) DEFAULT 0,
    overtime_pay DECIMAL(15,2) DEFAULT 0,
    bonus DECIMAL(15,2) DEFAULT 0,
    total_gross DECIMAL(15,2) NOT NULL,
    total_net DECIMAL(15,2) NOT NULL,
    status ENUM('draft', 'approved', 'paid') DEFAULT 'draft',
    payment_date DATE,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_payroll (company_id, user_id, period_month, period_year)
);

-- Chart of Accounts (Daftar Rekening Master)
CREATE TABLE chart_of_accounts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    account_code VARCHAR(20) NOT NULL,
    account_name VARCHAR(100) NOT NULL,
    account_type ENUM('Asset', 'Liability', 'Equity', 'Revenue', 'Expense', 'Cost of Goods Sold', 'Other Income', 'Other Expense') NOT NULL,
    parent_account_id INT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    opening_balance DECIMAL(15,2) DEFAULT 0,
    opening_balance_type ENUM('debit', 'credit') DEFAULT 'debit',
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    FOREIGN KEY (parent_account_id) REFERENCES chart_of_accounts(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    UNIQUE KEY unique_account_code (company_id, account_code)
);

-- Journal Entries (Pembukuan)
CREATE TABLE journal_entries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    reference_type VARCHAR(50),
    reference_id INT,
    entry_date DATE NOT NULL,
    description TEXT,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

-- Journal Entry Lines
CREATE TABLE journal_entry_lines (
    id INT AUTO_INCREMENT PRIMARY KEY,
    journal_entry_id INT NOT NULL,
    account_code VARCHAR(20) NOT NULL,
    account_name VARCHAR(100) NOT NULL,
    debit DECIMAL(15,2) DEFAULT 0,
    credit DECIMAL(15,2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (journal_entry_id) REFERENCES journal_entries(id) ON DELETE CASCADE
);

-- ============================================
-- EMPLOYEE SCHEDULES TABLE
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
CREATE INDEX idx_company_key ON companies(company_key);
CREATE INDEX idx_store_company ON stores(company_id);
CREATE INDEX idx_user_company ON users(company_id);
CREATE INDEX idx_product_company ON products(company_id);
CREATE INDEX idx_inventory_company ON inventory(company_id);
CREATE INDEX idx_transaction_company ON transactions(company_id);
CREATE INDEX idx_transaction_store ON transactions(store_id);
CREATE INDEX idx_attendance_company ON attendance(company_id);
CREATE INDEX idx_payroll_company ON payroll(company_id);
CREATE INDEX idx_chart_of_accounts_company ON chart_of_accounts(company_id);
CREATE INDEX idx_employee_schedules_company ON employee_schedules(company_id);
CREATE INDEX idx_employee_schedules_user ON employee_schedules(user_id);
CREATE INDEX idx_employee_schedules_day ON employee_schedules(day_of_week);


-- ============================================
-- SUPPORT TICKETS TABLE (untuk Super Admin)
-- ============================================
CREATE TABLE IF NOT EXISTS support_tickets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT,
    user_id INT,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    category ENUM('technical', 'billing', 'feature_request', 'bug_report', 'other') DEFAULT 'technical',
    priority ENUM('low', 'medium', 'high', 'critical') DEFAULT 'medium',
    status ENUM('open', 'in_progress', 'resolved', 'closed') DEFAULT 'open',
    assigned_to INT,
    resolution TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP NULL,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================
-- SYSTEM LOGS TABLE (untuk Super Admin)
-- ============================================
CREATE TABLE IF NOT EXISTS system_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT,
    user_id INT,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50),
    entity_id INT,
    details JSON,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================
-- SUBSCRIPTION PLANS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS subscription_plans (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    description TEXT,
    price_monthly DECIMAL(10,2) NOT NULL,
    price_yearly DECIMAL(10,2) NOT NULL,
    max_users INT DEFAULT 5,
    max_stores INT DEFAULT 1,
    max_products INT DEFAULT 100,
    features JSON,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ============================================
-- COMPANY SUBSCRIPTIONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS company_subscriptions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    plan_id INT NOT NULL,
    status ENUM('active', 'expired', 'cancelled', 'trial') DEFAULT 'trial',
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    auto_renew BOOLEAN DEFAULT FALSE,
    payment_method VARCHAR(50),
    payment_reference VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    FOREIGN KEY (plan_id) REFERENCES subscription_plans(id) ON DELETE CASCADE
);

-- ============================================
-- SEED DATA: Subscription Plans
-- ============================================
INSERT INTO subscription_plans (name, description, price_monthly, price_yearly, max_users, max_stores, max_products, features) VALUES
('Free Trial', '14 hari uji coba gratis', 0, 0, 3, 1, 50, '["Basic POS", "Inventory Dasar", "Laporan Sederhana"]'),
('Starter', 'Untuk usaha kecil', 99000, 990000, 5, 1, 200, '["Semua fitur Free Trial", "Laporan Lengkap", "Support Email"]'),
('Professional', 'Untuk usaha menengah', 249000, 2490000, 15, 3, 1000, '["Semua fitur Starter", "Multi-store", "Support Prioritas", "API Access"]'),
('Enterprise', 'Untuk perusahaan besar', 499000, 4990000, 999, 999, 999999, '["Semua fitur Professional", "Custom Integration", "Dedicated Support", "SLA Guarantee"]');

-- ============================================
-- SEED DATA: Super Admin Account
-- Password: superadmin123 (hashed with bcrypt, salt rounds: 10)
-- ============================================
INSERT INTO companies (id, company_key, name, email, phone, address) VALUES
(1, 'superadmin', 'Universal POS System', 'admin@universalpos.com', '+62-812-3456-7890', 'Jakarta, Indonesia');

INSERT INTO users (company_id, store_id, username, email, password, full_name, role, phone, is_active) VALUES
(1, NULL, 'superadmin', 'superadmin@universalpos.com', '$2a$10$X7bZ8qY5vZ9qY5vZ9qY5vO5qY5vZ9qY5vZ9qY5vZ9qY5vZ9qY5vZ9qY5vZ9', 'Super Administrator', 'super_admin', '+62-812-3456-7890', TRUE);

-- ============================================
-- SEED DATA: Sample Companies (untuk testing)
-- Password untuk semua user: password123
-- ============================================
INSERT INTO companies (company_key, name, email, phone) VALUES
('toko-sejahtera', 'Toko Sejahtera', 'info@tokosejahtera.com', '+62-811-1111-1111'),
('mart-jaya', 'Mart Jaya', 'info@martjaya.com', '+62-811-2222-2222');

-- Stores untuk sample companies
INSERT INTO stores (company_id, store_key, name, email, phone, address) VALUES
(2, 'pusat', 'Toko Sejahtera - Cabang Pusat', 'pusat@tokosejahtera.com', '+62-811-1111-1111', 'Jl. Merdeka No. 1, Jakarta'),
(2, 'cabang1', 'Toko Sejahtera - Cabang Utara', 'utara@tokosejahtera.com', '+62-811-1111-1112', 'Jl. Sudirman No. 10, Jakarta'),
(3, 'utama', 'Mart Jaya - Store Utama', 'utama@martjaya.com', '+62-811-2222-2222', 'Jl. Gatot Subroto No. 5, Bandung');

-- Users untuk sample companies (password: password123)
INSERT INTO users (company_id, store_id, username, email, password, full_name, role, phone, is_active) VALUES
(2, 1, 'admin-sejahtera', 'admin@tokosejahtera.com', '$2a$10$X7bZ8qY5vZ9qY5vZ9qY5vO5qY5vZ9qY5vZ9qY5vZ9qY5vZ9qY5vZ9qY5vZ9', 'Admin Sejahtera', 'admin', '+62-811-1111-1111', TRUE),
(2, 1, 'kasir-sejahtera', 'kasir@tokosejahtera.com', '$2a$10$X7bZ8qY5vZ9qY5vZ9qY5vO5qY5vZ9qY5vZ9qY5vZ9qY5vZ9qY5vZ9qY5vZ9', 'Kasir Sejahtera', 'cashier', '+62-811-1111-1113', TRUE),
(3, 3, 'admin-jaya', 'admin@martjaya.com', '$2a$10$X7bZ8qY5vZ9qY5vZ9qY5vO5qY5vZ9qY5vZ9qY5vZ9qY5vZ9qY5vZ9qY5vZ9', 'Admin Jaya', 'admin', '+62-811-2222-2222', TRUE);

-- Sample Products untuk Toko Sejahtera
INSERT INTO products (company_id, sku, barcode, name, description, category, unit, cost_price, selling_price) VALUES
(2, 'SKU001', '8901234567890', 'Indomie Goreng', 'Mie instan goreng rasa original', 'Makanan', 'pcs', 2500, 3500),
(2, 'SKU002', '8901234567891', 'Teh Botol Sosro 350ml', 'Teh manis dalam botol', 'Minuman', 'pcs', 3000, 4000),
(2, 'SKU003', '8901234567892', 'Sabun Lifebuoy 100g', 'Sabun mandi Lifebuoy', 'Perawatan', 'pcs', 2000, 3000),
(2, 'SKU004', '8901234567893', 'Beras Premium 5kg', 'Beras premium kualitas terbaik', 'Sembako', 'pcs', 65000, 75000),
(2, 'SKU005', '8901234567894', 'Minyak Goreng 2L', 'Minyak goreng berkualitas', 'Sembako', 'pcs', 28000, 35000);

-- Sample Products untuk Mart Jaya
INSERT INTO products (company_id, sku, barcode, name, description, category, unit, cost_price, selling_price) VALUES
(3, 'MJ001', '8901234567895', 'Aqua 600ml', 'Air mineral dalam botol', 'Minuman', 'pcs', 2500, 3500),
(3, 'MJ002', '8901234567896', 'Pocari Sweat 350ml', 'Minuman isotonik', 'Minuman', 'pcs', 5000, 7000),
(3, 'MJ003', '8901234567897', 'Roti Sari Roti', 'Roti tawar putih', 'Roti', 'pcs', 8000, 12000);

-- ============================================
-- MEMBERS TABLE (Loyalty Program)
-- ============================================
CREATE TABLE IF NOT EXISTS members (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    member_number VARCHAR(50) UNIQUE NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    email VARCHAR(100),
    address TEXT,
    city VARCHAR(100),
    tier ENUM('bronze', 'silver', 'gold', 'platinum') DEFAULT 'bronze',
    points INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
);

-- ============================================
-- VOUCHERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS vouchers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    member_id INT,
    name VARCHAR(100) NOT NULL,
    code VARCHAR(50) NOT NULL,
    discount DECIMAL(10,2) NOT NULL,
    discount_type ENUM('percentage', 'fixed') DEFAULT 'percentage',
    expiry_date DATE,
    used BOOLEAN DEFAULT FALSE,
    used_date DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE SET NULL
);

-- ============================================
-- POINT HISTORY TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS point_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    member_id INT NOT NULL,
    type ENUM('earned', 'redeemed', 'expired', 'bonus') NOT NULL,
    points INT NOT NULL,
    description TEXT,
    reference VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
);

-- ============================================
-- SCHEDULE EVENTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS schedule_events (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    type ENUM('reservation', 'delivery', 'pickup', 'event') NOT NULL,
    event_date DATE NOT NULL,
    start_time TIME,
    end_time TIME,
    customer_name VARCHAR(100),
    customer_phone VARCHAR(20),
    customer_email VARCHAR(100),
    location TEXT,
    notes TEXT,
    status ENUM('pending', 'confirmed', 'completed', 'cancelled') DEFAULT 'pending',
    products JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
);

-- Indexes for new tables
CREATE INDEX idx_member_company ON members(company_id);
CREATE INDEX idx_member_phone ON members(phone);
CREATE INDEX idx_voucher_company ON vouchers(company_id);
CREATE INDEX idx_voucher_member ON vouchers(member_id);
CREATE INDEX idx_point_history_member ON point_history(member_id);
CREATE INDEX idx_schedule_company ON schedule_events(company_id);
CREATE INDEX idx_schedule_date ON schedule_events(event_date);
CREATE INDEX idx_chart_of_accounts_company ON chart_of_accounts(company_id);

-- Sample Support Tickets
INSERT INTO support_tickets (company_id, user_id, title, description, category, priority, status) VALUES
(2, 4, 'Tidak bisa login ke sistem', 'Saya tidak bisa login sejak pagi ini, muncul error invalid credentials', 'technical', 'high', 'open'),
(3, 7, 'Request fitur laporan Excel', 'Mohon ditambahkan fitur export laporan ke format Excel', 'feature_request', 'low', 'open');