"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = __importDefault(require("../config/database"));
async function addRBACTables() {
    try {
        console.log('Creating RBAC tables...');
        // Permissions table - daftar semua permission
        await database_1.default.query(`
      CREATE TABLE IF NOT EXISTS permissions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        module VARCHAR(50) NOT NULL,
        action VARCHAR(50) NOT NULL,
        description VARCHAR(200),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY unique_module_action (module, action)
      )
    `);
        console.log('✓ Permissions table created');
        // Role permissions table - mapping role ke permissions
        await database_1.default.query(`
      CREATE TABLE IF NOT EXISTS role_permissions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        role_enum VARCHAR(50) NOT NULL,
        permission_id INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE,
        UNIQUE KEY unique_role_permission (role_enum, permission_id)
      )
    `);
        console.log('✓ Role permissions table created');
        // User permissions override - untuk override permission per user
        await database_1.default.query(`
      CREATE TABLE IF NOT EXISTS user_permission_overrides (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        permission_id INT NOT NULL,
        access_type ENUM('allow', 'deny') NOT NULL DEFAULT 'allow',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE,
        UNIQUE KEY unique_user_permission (user_id, permission_id)
      )
    `);
        console.log('✓ User permission overrides table created');
        // Add column for user custom permissions JSON (MySQL doesn't support IF NOT EXISTS for ALTER)
        try {
            await database_1.default.query(`
        ALTER TABLE users ADD COLUMN custom_permissions JSON NULL
      `);
            console.log('✓ Added custom_permissions column to users table');
        }
        catch (err) {
            if (err.code === 'ER_DUP_FIELDNAME') {
                console.log('✓ custom_permissions column already exists');
            }
            else {
                throw err;
            }
        }
        // Seed permissions berdasarkan module yang ada
        const permissions = [
            // Dashboard
            { module: 'dashboard', action: 'view', description: 'View dashboard' },
            { module: 'dashboard', action: 'export', description: 'Export dashboard data' },
            // POS
            { module: 'pos', action: 'view', description: 'View POS interface' },
            { module: 'pos', action: 'create_transaction', description: 'Create transactions' },
            { module: 'pos', action: 'cancel_transaction', description: 'Cancel transactions' },
            { module: 'pos', action: 'refund_transaction', description: 'Refund transactions' },
            { module: 'pos', action: 'apply_discount', description: 'Apply discounts' },
            // Products
            { module: 'products', action: 'view', description: 'View products' },
            { module: 'products', action: 'create', description: 'Create products' },
            { module: 'products', action: 'edit', description: 'Edit products' },
            { module: 'products', action: 'delete', description: 'Delete products' },
            // Inventory
            { module: 'inventory', action: 'view', description: 'View inventory' },
            { module: 'inventory', action: 'adjust', description: 'Adjust inventory' },
            { module: 'inventory', action: 'transfer', description: 'Transfer inventory' },
            { module: 'inventory', action: 'export', description: 'Export inventory data' },
            // Transactions
            { module: 'transactions', action: 'view', description: 'View transactions' },
            { module: 'transactions', action: 'export', description: 'Export transactions' },
            { module: 'transactions', action: 'cancel', description: 'Cancel transactions' },
            // Customers/Members
            { module: 'members', action: 'view', description: 'View members' },
            { module: 'members', action: 'create', description: 'Create members' },
            { module: 'members', action: 'edit', description: 'Edit members' },
            { module: 'members', action: 'delete', description: 'Delete members' },
            // Attendance
            { module: 'attendance', action: 'view', description: 'View attendance' },
            { module: 'attendance', action: 'check_in', description: 'Check-in attendance' },
            { module: 'attendance', action: 'check_out', description: 'Check-out attendance' },
            { module: 'attendance', action: 'edit', description: 'Edit attendance records' },
            { module: 'attendance', action: 'export', description: 'Export attendance data' },
            // Schedule
            { module: 'schedule', action: 'view', description: 'View schedule' },
            { module: 'schedule', action: 'create', description: 'Create schedule events' },
            { module: 'schedule', action: 'edit', description: 'Edit schedule events' },
            { module: 'schedule', action: 'delete', description: 'Delete schedule events' },
            // Payroll
            { module: 'payroll', action: 'view', description: 'View payroll' },
            { module: 'payroll', action: 'create', description: 'Create payroll' },
            { module: 'payroll', action: 'edit', description: 'Edit payroll' },
            { module: 'payroll', action: 'approve', description: 'Approve payroll' },
            { module: 'payroll', action: 'export', description: 'Export payroll data' },
            // Reports
            { module: 'reports', action: 'view', description: 'View reports' },
            { module: 'reports', action: 'export_pdf', description: 'Export reports as PDF' },
            { module: 'reports', action: 'export_excel', description: 'Export reports as Excel' },
            // Settings
            { module: 'settings', action: 'view', description: 'View settings' },
            { module: 'settings', action: 'edit', description: 'Edit settings' },
            // Users
            { module: 'users', action: 'view', description: 'View users' },
            { module: 'users', action: 'create', description: 'Create users' },
            { module: 'users', action: 'edit', description: 'Edit users' },
            { module: 'users', action: 'delete', description: 'Delete users' },
            // Stores
            { module: 'stores', action: 'view', description: 'View stores' },
            { module: 'stores', action: 'create', description: 'Create stores' },
            { module: 'stores', action: 'edit', description: 'Edit stores' },
            { module: 'stores', action: 'delete', description: 'Delete stores' },
            // Promotions
            { module: 'promotions', action: 'view', description: 'View promotions' },
            { module: 'promotions', action: 'create', description: 'Create promotions' },
            { module: 'promotions', action: 'edit', description: 'Edit promotions' },
            { module: 'promotions', action: 'delete', description: 'Delete promotions' },
            // Warehouse
            { module: 'warehouse', action: 'view', description: 'View warehouses' },
            { module: 'warehouse', action: 'create', description: 'Create warehouses' },
            { module: 'warehouse', action: 'edit', description: 'Edit warehouses' },
            { module: 'warehouse', action: 'delete', description: 'Delete warehouses' },
            // Journals
            { module: 'journals', action: 'view', description: 'View journals' },
            { module: 'journals', action: 'create', description: 'Create journal entries' },
            { module: 'journals', action: 'edit', description: 'Edit journal entries' },
            { module: 'journals', action: 'delete', description: 'Delete journal entries' }
        ];
        // Insert permissions
        for (const perm of permissions) {
            await database_1.default.query('INSERT IGNORE INTO permissions (module, action, description) VALUES (?, ?, ?)', [perm.module, perm.action, perm.description]);
        }
        console.log(`✓ Seeded ${permissions.length} permissions`);
        // Define role-permission mapping
        const rolePermissions = {
            admin: ['all'], // Admin gets all permissions
            manager: ['all'], // Manager gets all permissions too
            cashier: [
                'dashboard:view',
                'pos:view',
                'pos:create_transaction',
                'pos:cancel_transaction',
                'pos:apply_discount',
                'products:view',
                'inventory:view',
                'transactions:view',
                'members:view',
                'members:create',
                'attendance:view',
                'attendance:check_in',
                'attendance:check_out',
                'reports:view'
            ],
            warehouse_staff: [
                'dashboard:view',
                'products:view',
                'inventory:view',
                'inventory:adjust',
                'inventory:transfer',
                'inventory:export',
                'warehouse:view',
                'warehouse:create',
                'warehouse:edit',
                'reports:view',
                'reports:export_excel'
            ],
            hr_staff: [
                'dashboard:view',
                'users:view',
                'members:view',
                'attendance:view',
                'attendance:edit',
                'attendance:export',
                'schedule:view',
                'schedule:create',
                'schedule:edit',
                'schedule:delete',
                'payroll:view',
                'payroll:create',
                'payroll:edit',
                'payroll:export',
                'reports:view',
                'reports:export_excel'
            ]
        };
        // Get all permissions from DB
        const [permRows] = await database_1.default.query('SELECT id, module, action FROM permissions');
        // Insert role permissions
        for (const [role, perms] of Object.entries(rolePermissions)) {
            for (const perm of perms) {
                let permissionIds = [];
                if (perm === 'all') {
                    permissionIds = permRows.map((p) => p.id);
                }
                else {
                    const [module, action] = perm.split(':');
                    const found = permRows.find((p) => p.module === module && p.action === action);
                    if (found)
                        permissionIds.push(found.id);
                }
                for (const permId of permissionIds) {
                    await database_1.default.query('INSERT IGNORE INTO role_permissions (role_enum, permission_id) VALUES (?, ?)', [role, permId]);
                }
            }
        }
        console.log('✓ Seeded role permissions');
        console.log('\n✅ RBAC tables and data created successfully!');
    }
    catch (error) {
        console.error('❌ Error creating RBAC tables:', error);
        throw error;
    }
    finally {
        await database_1.default.end();
    }
}
addRBACTables();
