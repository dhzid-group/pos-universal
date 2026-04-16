"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const database_1 = __importDefault(require("../config/database"));
async function generatePasswordHash(password) {
    return await bcryptjs_1.default.hash(password, 10);
}
async function seedDatabase() {
    const connection = await database_1.default.getConnection();
    try {
        console.log('Starting database seeding...');
        await connection.beginTransaction();
        // Generate password hashes
        const superAdminHash = await generatePasswordHash('superadmin123');
        const userHash = await generatePasswordHash('password123');
        // Check if superadmin company exists
        const [existingSuperAdmin] = await connection.query('SELECT id FROM companies WHERE company_key = ?', ['superadmin']);
        let superAdminCompanyId;
        if (existingSuperAdmin.length === 0) {
            // Create superadmin company
            const [result] = await connection.query('INSERT INTO companies (company_key, name, email, phone, address) VALUES (?, ?, ?, ?, ?)', ['superadmin', 'Universal POS System', 'admin@universalpos.com', '+62-812-3456-7890', 'Jakarta, Indonesia']);
            superAdminCompanyId = result.insertId;
            console.log('✓ Created superadmin company');
        }
        else {
            superAdminCompanyId = existingSuperAdmin[0].id;
            console.log('✓ Superadmin company already exists');
        }
        // Check if superadmin user exists
        const [existingSuperAdminUser] = await connection.query('SELECT id FROM users WHERE email = ?', ['superadmin@universalpos.com']);
        if (existingSuperAdminUser.length === 0) {
            // Create superadmin user
            await connection.query('INSERT INTO users (company_id, store_id, username, email, password, full_name, role, phone, is_active) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, TRUE)', [superAdminCompanyId, 'superadmin', 'superadmin@universalpos.com', superAdminHash, 'Super Administrator', 'super_admin', '+62-812-3456-7890']);
            console.log('✓ Created superadmin user (email: superadmin@universalpos.com, password: superadmin123)');
        }
        else {
            // Update superadmin password
            await connection.query('UPDATE users SET password = ? WHERE email = ?', [superAdminHash, 'superadmin@universalpos.com']);
            console.log('✓ Updated superadmin password');
        }
        // Create sample companies
        const sampleCompanies = [
            { key: 'toko-sejahtera', name: 'Toko Sejahtera', email: 'info@tokosejahtera.com', phone: '+62-811-1111-1111' },
            { key: 'mart-jaya', name: 'Mart Jaya', email: 'info@martjaya.com', phone: '+62-811-2222-2222' }
        ];
        for (const company of sampleCompanies) {
            const [existingCompany] = await connection.query('SELECT id FROM companies WHERE company_key = ?', [company.key]);
            if (existingCompany.length === 0) {
                await connection.query('INSERT INTO companies (company_key, name, email, phone) VALUES (?, ?, ?, ?)', [company.key, company.name, company.email, company.phone]);
                console.log(`✓ Created company: ${company.name}`);
            }
        }
        // Create stores for sample companies
        const stores = [
            { companyKey: 'toko-sejahtera', storeKey: 'pusat', name: 'Toko Sejahtera - Cabang Pusat', email: 'pusat@tokosejahtera.com', phone: '+62-811-1111-1111', address: 'Jl. Merdeka No. 1, Jakarta' },
            { companyKey: 'toko-sejahtera', storeKey: 'cabang1', name: 'Toko Sejahtera - Cabang Utara', email: 'utara@tokosejahtera.com', phone: '+62-811-1111-1112', address: 'Jl. Sudirman No. 10, Jakarta' },
            { companyKey: 'mart-jaya', storeKey: 'utama', name: 'Mart Jaya - Store Utama', email: 'utama@martjaya.com', phone: '+62-811-2222-2222', address: 'Jl. Gatot Subroto No. 5, Bandung' }
        ];
        for (const store of stores) {
            const [company] = await connection.query('SELECT id FROM companies WHERE company_key = ?', [store.companyKey]);
            const [existingStore] = await connection.query('SELECT id FROM stores WHERE company_id = ? AND store_key = ?', [company[0].id, store.storeKey]);
            if (existingStore.length === 0) {
                await connection.query('INSERT INTO stores (company_id, store_key, name, email, phone, address) VALUES (?, ?, ?, ?, ?, ?)', [company[0].id, store.storeKey, store.name, store.email, store.phone, store.address]);
                console.log(`✓ Created store: ${store.name}`);
            }
        }
        // Create users for sample companies
        const sampleUsers = [
            { companyKey: 'toko-sejahtera', storeKey: 'pusat', username: 'admin-sejahtera', email: 'admin@tokosejahtera.com', fullName: 'Admin Sejahtera', role: 'admin', phone: '+62-811-1111-1111' },
            { companyKey: 'toko-sejahtera', storeKey: 'pusat', username: 'kasir-sejahtera', email: 'kasir@tokosejahtera.com', fullName: 'Kasir Sejahtera', role: 'cashier', phone: '+62-811-1111-1113' },
            { companyKey: 'mart-jaya', storeKey: 'utama', username: 'admin-jaya', email: 'admin@martjaya.com', fullName: 'Admin Jaya', role: 'admin', phone: '+62-811-2222-2222' }
        ];
        for (const user of sampleUsers) {
            const [company] = await connection.query('SELECT id FROM companies WHERE company_key = ?', [user.companyKey]);
            const [store] = await connection.query('SELECT id FROM stores WHERE company_id = ? AND store_key = ?', [company[0].id, user.storeKey]);
            const [existingUser] = await connection.query('SELECT id FROM users WHERE email = ?', [user.email]);
            if (existingUser.length === 0) {
                await connection.query('INSERT INTO users (company_id, store_id, username, email, password, full_name, role, phone, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE)', [company[0].id, store[0].id, user.username, user.email, userHash, user.fullName, user.role, user.phone]);
                console.log(`✓ Created user: ${user.fullName} (password: password123)`);
            }
        }
        // Create subscription plans
        const plans = [
            { name: 'Free Trial', description: '14 hari uji coba gratis - Semua fitur tersedia', priceMonthly: 0, priceYearly: 0, maxUsers: 3, maxStores: 1, maxProducts: 50, features: JSON.stringify(['Semua Fitur (POS, Inventory, Attendance, Members, Reports, Schedule, QR Attendance, Multi-Shift)']) },
            { name: 'Starter', description: 'Untuk usaha kecil', priceMonthly: 99000, priceYearly: 990000, maxUsers: 5, maxStores: 1, maxProducts: 200, features: JSON.stringify(['POS', 'Inventory Management', 'Reports & Analytics']) },
            { name: 'Professional', description: 'Untuk usaha menengah', priceMonthly: 249000, priceYearly: 2490000, maxUsers: 15, maxStores: 3, maxProducts: 1000, features: JSON.stringify(['Semua fitur Starter', 'Attendance Tracking', 'Membership System', 'Schedule Management', 'QR Attendance']) },
            { name: 'Enterprise', description: 'Untuk perusahaan besar', priceMonthly: 499000, priceYearly: 4990000, maxUsers: 999, maxStores: 999, maxProducts: 999999, features: JSON.stringify(['Semua fitur Professional', 'Multi-Shift Support', 'Custom Integration', 'Dedicated Support', 'SLA Guarantee']) }
        ];
        for (const plan of plans) {
            const [existingPlan] = await connection.query('SELECT id FROM subscription_plans WHERE name = ?', [plan.name]);
            if (existingPlan.length === 0) {
                await connection.query('INSERT INTO subscription_plans (name, description, price_monthly, price_yearly, max_users, max_stores, max_products, features) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [plan.name, plan.description, plan.priceMonthly, plan.priceYearly, plan.maxUsers, plan.maxStores, plan.maxProducts, plan.features]);
                console.log(`✓ Created subscription plan: ${plan.name}`);
            }
        }
        // Create sample products for Toko Sejahtera
        const productsSejahtera = [
            { sku: 'SKU001', barcode: '8901234567890', name: 'Indomie Goreng', description: 'Mie instan goreng rasa original', category: 'Makanan', unit: 'pcs', costPrice: 2500, sellingPrice: 3500 },
            { sku: 'SKU002', barcode: '8901234567891', name: 'Teh Botol Sosro 350ml', description: 'Teh manis dalam botol', category: 'Minuman', unit: 'pcs', costPrice: 3000, sellingPrice: 4000 },
            { sku: 'SKU003', barcode: '8901234567892', name: 'Sabun Lifebuoy 100g', description: 'Sabun mandi Lifebuoy', category: 'Perawatan', unit: 'pcs', costPrice: 2000, sellingPrice: 3000 },
            { sku: 'SKU004', barcode: '8901234567893', name: 'Beras Premium 5kg', description: 'Beras premium kualitas terbaik', category: 'Sembako', unit: 'pcs', costPrice: 65000, sellingPrice: 75000 },
            { sku: 'SKU005', barcode: '8901234567894', name: 'Minyak Goreng 2L', description: 'Minyak goreng berkualitas', category: 'Sembako', unit: 'pcs', costPrice: 28000, sellingPrice: 35000 }
        ];
        const [companySejahtera] = await connection.query('SELECT id FROM companies WHERE company_key = ?', ['toko-sejahtera']);
        for (const product of productsSejahtera) {
            const [existingProduct] = await connection.query('SELECT id FROM products WHERE company_id = ? AND sku = ?', [companySejahtera[0].id, product.sku]);
            if (existingProduct.length === 0) {
                await connection.query('INSERT INTO products (company_id, sku, barcode, name, description, category, unit, cost_price, selling_price) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [companySejahtera[0].id, product.sku, product.barcode, product.name, product.description, product.category, product.unit, product.costPrice, product.sellingPrice]);
                console.log(`✓ Created product: ${product.name}`);
            }
        }
        // Create sample products for Mart Jaya
        const productsJaya = [
            { sku: 'MJ001', barcode: '8901234567895', name: 'Aqua 600ml', description: 'Air mineral dalam botol', category: 'Minuman', unit: 'pcs', costPrice: 2500, sellingPrice: 3500 },
            { sku: 'MJ002', barcode: '8901234567896', name: 'Pocari Sweat 350ml', description: 'Minuman isotonik', category: 'Minuman', unit: 'pcs', costPrice: 5000, sellingPrice: 7000 },
            { sku: 'MJ003', barcode: '8901234567897', name: 'Roti Sari Roti', description: 'Roti tawar putih', category: 'Roti', unit: 'pcs', costPrice: 8000, sellingPrice: 12000 }
        ];
        const [companyJaya] = await connection.query('SELECT id FROM companies WHERE company_key = ?', ['mart-jaya']);
        for (const product of productsJaya) {
            const [existingProduct] = await connection.query('SELECT id FROM products WHERE company_id = ? AND sku = ?', [companyJaya[0].id, product.sku]);
            if (existingProduct.length === 0) {
                await connection.query('INSERT INTO products (company_id, sku, barcode, name, description, category, unit, cost_price, selling_price) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [companyJaya[0].id, product.sku, product.barcode, product.name, product.description, product.category, product.unit, product.costPrice, product.sellingPrice]);
                console.log(`✓ Created product: ${product.name}`);
            }
        }
        // Create sample support tickets
        const [adminSejahtera] = await connection.query('SELECT id FROM users WHERE email = ?', ['admin@tokosejahtera.com']);
        const [adminJaya] = await connection.query('SELECT id FROM users WHERE email = ?', ['admin@martjaya.com']);
        const tickets = [
            { companyId: companySejahtera[0].id, userId: adminSejahtera[0].id, title: 'Tidak bisa login ke sistem', description: 'Saya tidak bisa login sejak pagi ini, muncul error invalid credentials', category: 'technical', priority: 'high', status: 'open' },
            { companyId: companyJaya[0].id, userId: adminJaya[0].id, title: 'Request fitur laporan Excel', description: 'Mohon ditambahkan fitur export laporan ke format Excel', category: 'feature_request', priority: 'low', status: 'open' }
        ];
        for (const ticket of tickets) {
            const [existingTicket] = await connection.query('SELECT id FROM support_tickets WHERE title = ?', [ticket.title]);
            if (existingTicket.length === 0) {
                await connection.query('INSERT INTO support_tickets (company_id, user_id, title, description, category, priority, status) VALUES (?, ?, ?, ?, ?, ?, ?)', [ticket.companyId, ticket.userId, ticket.title, ticket.description, ticket.category, ticket.priority, ticket.status]);
                console.log(`✓ Created support ticket: ${ticket.title}`);
            }
        }
        await connection.commit();
        console.log('\n✓ Database seeding completed successfully!');
        console.log('\n=== ACCOUNT CREDENTIALS ===');
        console.log('Super Admin:');
        console.log('  Company Key: superadmin');
        console.log('  Email: superadmin@universalpos.com');
        console.log('  Password: superadmin123');
        console.log('\nSample Company Users (password: password123):');
        console.log('  - admin@tokosejahtera.com (Admin - Toko Sejahtera)');
        console.log('  - kasir@tokosejahtera.com (Cashier - Toko Sejahtera)');
        console.log('  - admin@martjaya.com (Admin - Mart Jaya)');
    }
    catch (error) {
        await connection.rollback();
        console.error('Error seeding database:', error);
        throw error;
    }
    finally {
        connection.release();
        process.exit(0);
    }
}
seedDatabase();
