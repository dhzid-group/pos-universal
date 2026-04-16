"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.io = void 0;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const http_1 = __importDefault(require("http"));
const socket_io_1 = require("socket.io");
const dotenv_1 = __importDefault(require("dotenv"));
// Route imports
const auth_1 = __importDefault(require("./routes/auth"));
const transactions_1 = __importDefault(require("./routes/transactions"));
const superadmin_1 = __importDefault(require("./routes/superadmin"));
const users_1 = __importDefault(require("./routes/users"));
const stores_1 = __importDefault(require("./routes/stores"));
const members_1 = __importDefault(require("./routes/members"));
const schedule_1 = __importDefault(require("./routes/schedule"));
const attendance_1 = __importDefault(require("./routes/attendance"));
const qr_1 = __importDefault(require("./routes/qr"));
const settings_1 = __importDefault(require("./routes/settings"));
const permissions_1 = __importDefault(require("./routes/permissions"));
const payroll_1 = __importDefault(require("./routes/payroll"));
const warehouses_1 = __importDefault(require("./routes/warehouses"));
const promotions_1 = __importDefault(require("./routes/promotions"));
const events_1 = __importDefault(require("./routes/events"));
const journals_1 = __importDefault(require("./routes/journals"));
const financial_reports_1 = __importDefault(require("./routes/financial-reports"));
const inventory_transfer_1 = __importDefault(require("./routes/inventory-transfer"));
const tax_1 = __importDefault(require("./routes/tax"));
const returns_1 = __importDefault(require("./routes/returns"));
const receipt_templates_1 = __importDefault(require("./routes/receipt-templates"));
const notifications_1 = __importDefault(require("./routes/notifications"));
const split_payments_1 = __importDefault(require("./routes/split-payments"));
const push_notifications_1 = __importDefault(require("./routes/push-notifications"));
const backup_1 = __importDefault(require("./routes/backup"));
const predictive_analytics_1 = __importDefault(require("./routes/predictive-analytics"));
const tax_reports_1 = __importDefault(require("./routes/tax-reports"));
const employee_schedules_1 = __importDefault(require("./routes/employee-schedules")); // Import baru
const chart_of_accounts_1 = __importDefault(require("./routes/chart_of_accounts"));
const auth_2 = require("./middleware/auth");
const rateLimiter_1 = require("./middleware/rateLimiter");
const auditLog_1 = require("./middleware/auditLog");
dotenv_1.default.config();
const app = (0, express_1.default)();
const server = http_1.default.createServer(app);
// Socket.IO setup
const io = new socket_io_1.Server(server, {
    cors: {
        origin: process.env.FRONTEND_URL || 'http://localhost:3000',
        methods: ['GET', 'POST']
    }
});
exports.io = io;
// Middleware - CORS configuration
const allowedOrigins = [
    'http://localhost:3000',
    'http://localhost:3001',
    process.env.FRONTEND_URL || 'http://localhost:3000'
].filter(Boolean);
// Allow all local network origins (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
const corsOptions = {
    origin: (origin, callback) => {
        // Allow requests with no origin (mobile apps, curl, etc.)
        if (!origin)
            return callback(null, true);
        // Check if origin is in allowed list
        if (allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        // Allow local network origins
        const isLocalNetwork = origin.startsWith('http://192.168.') ||
            origin.startsWith('http://10.') ||
            origin.match(/^http:\/\/172\.(1[6-9]|2[0-9]|3[01])\./) ||
            origin.startsWith('http://localhost') ||
            origin.startsWith('http://127.0.0.1');
        if (isLocalNetwork) {
            return callback(null, true);
        }
        callback(new Error('Not allowed by CORS'));
    },
    credentials: true
};
app.use((0, cors_1.default)(corsOptions));
app.use(express_1.default.json());
app.use(express_1.default.urlencoded({ extended: true }));
// Security headers
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    next();
});
// Rate limiting
app.use('/api/auth', rateLimiter_1.authRateLimiter);
app.use('/api', rateLimiter_1.apiRateLimiter);
// Audit logging
app.use('/api', auditLog_1.auditLog);
// Test route
app.get('/api/health', (req, res) => {
    res.json({ success: true, message: 'Server is running', timestamp: new Date().toISOString() });
});
// Routes
app.use('/api/auth', auth_1.default);
app.get('/api/audit-logs', auth_2.authenticate, auditLog_1.getAuditLogs);
app.use('/api/transactions', transactions_1.default);
app.use('/api/superadmin', superadmin_1.default);
app.use('/api/users', users_1.default);
app.use('/api/stores', stores_1.default);
app.use('/api/members', members_1.default);
app.use('/api/schedule', schedule_1.default);
app.use('/api/attendance', attendance_1.default);
app.use('/api/qr', qr_1.default);
app.use('/api/settings', settings_1.default);
app.use('/api/permissions', permissions_1.default);
app.use('/api/payroll', payroll_1.default);
app.use('/api/warehouses', warehouses_1.default);
app.use('/api/promotions', promotions_1.default);
app.use('/api/events', events_1.default);
app.use('/api/journals', journals_1.default);
app.use('/api/financial-reports', financial_reports_1.default);
app.use('/api/inventory-transfer', inventory_transfer_1.default);
app.use('/api/tax', tax_1.default);
app.use('/api/returns', returns_1.default);
app.use('/api/receipt-templates', receipt_templates_1.default);
app.use('/api/notifications', notifications_1.default);
app.use('/api/split-payments', split_payments_1.default);
app.use('/api/push-notifications', push_notifications_1.default);
app.use('/api/backup', backup_1.default);
app.use('/api/predictive-analytics', predictive_analytics_1.default);
app.use('/api/tax-reports', tax_reports_1.default);
app.use('/api/employee-schedules', employee_schedules_1.default); // Route baru
app.use('/api/chart_of_accounts', chart_of_accounts_1.default);
// Dashboard analytics route (company users only, not super_admin)
app.get('/api/dashboard/stats', auth_2.authenticate, auth_2.requireCompanyUser, async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('./config/database')))).default;
        const company_id = req.user.company_id;
        // Today's sales
        const [todaySales] = await pool.query(`SELECT COALESCE(SUM(total_amount), 0) as total, COUNT(*) as count 
       FROM transactions 
       WHERE company_id = ? AND DATE(created_at) = CURDATE() AND status = 'completed'`, [company_id]);
        // This month's sales
        const [monthSales] = await pool.query(`SELECT COALESCE(SUM(total_amount), 0) as total, COUNT(*) as count 
       FROM transactions 
       WHERE company_id = ? AND MONTH(created_at) = MONTH(CURDATE()) AND YEAR(created_at) = YEAR(CURDATE()) AND status = 'completed'`, [company_id]);
        // Top products
        const [topProducts] = await pool.query(`SELECT p.name, p.sku, SUM(ti.quantity) as total_sold, SUM(ti.subtotal) as revenue
       FROM transaction_items ti
       JOIN products p ON ti.product_id = p.id
       WHERE ti.company_id = ?
       GROUP BY ti.product_id
       ORDER BY total_sold DESC
       LIMIT 10`, [company_id]);
        // Low stock products
        const [lowStock] = await pool.query(`SELECT p.name, p.sku, i.quantity, i.min_stock
       FROM inventory i
       JOIN products p ON i.product_id = p.id
       WHERE i.company_id = ? AND i.quantity <= i.min_stock
       ORDER BY i.quantity ASC
       LIMIT 10`, [company_id]);
        // Today's attendance
        const [attendanceToday] = await pool.query(`SELECT COUNT(*) as present FROM attendance WHERE company_id = ? AND date = CURDATE() AND status IN ('present', 'late')`, [company_id]);
        res.json({
            success: true,
            data: {
                today: todaySales[0],
                month: monthSales[0],
                top_products: topProducts,
                low_stock: lowStock,
                attendance_today: attendanceToday[0]
            }
        });
    }
    catch (error) {
        console.error('Dashboard stats error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch dashboard stats' });
    }
});
// Product routes (company users only)
app.get('/api/products', auth_2.authenticate, auth_2.requireCompanyUser, async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('./config/database')))).default;
        const { category, search } = req.query;
        const company_id = req.user.company_id;
        let query = 'SELECT id, sku, barcode, name, category, selling_price, image_url, is_active FROM products WHERE is_active = TRUE AND company_id = ?';
        const params = [company_id];
        if (search) {
            query += ' AND (name LIKE ? OR sku LIKE ? OR barcode LIKE ?)';
            params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }
        if (category && category !== 'all') {
            query += ' AND category = ?';
            params.push(category);
        }
        const [products] = await pool.query(query, params);
        res.json({ success: true, data: products });
    }
    catch (error) {
        console.error('Products fetch error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch products' });
    }
});
// Inventory routes (company users only)
app.get('/api/inventory', auth_2.authenticate, auth_2.requireCompanyUser, async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('./config/database')))).default;
        const { warehouse_id } = req.query;
        const company_id = req.user.company_id;
        let query = `
      SELECT i.*, p.name as product_name, p.sku, w.name as warehouse_name, p.category, i.min_stock, p.cost_price
      FROM inventory i
      JOIN products p ON i.product_id = p.id
      JOIN warehouses w ON i.warehouse_id = w.id
      WHERE i.company_id = ?
    `;
        const params = [company_id];
        const [inventory] = await pool.query(query, params);
        res.json({ success: true, data: inventory });
    }
    catch (error) {
        res.status(500).json({ success: false, message: 'Failed to fetch inventory' });
    }
});
// Create inventory/product (POST)
app.post('/api/inventory', auth_2.authenticate, auth_2.requireCompanyUser, async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('./config/database')))).default;
        const company_id = req.user.company_id;
        const { product_name, sku, category, quantity, min_stock, cost_price } = req.body;
        if (!product_name || !sku) {
            return res.status(400).json({ success: false, message: 'Product name and SKU are required' });
        }
        const connection = await pool.getConnection();
        await connection.beginTransaction();
        try {
            // Get or create the default warehouse for this company
            let [warehouses] = await connection.query('SELECT id FROM warehouses WHERE company_id = ? LIMIT 1', [company_id]);
            let warehouse_id;
            if (warehouses.length === 0) {
                const [whResult] = await connection.query('INSERT INTO warehouses (company_id, name) VALUES (?, ?)', [company_id, 'Main Warehouse']);
                warehouse_id = whResult.insertId;
            }
            else {
                warehouse_id = warehouses[0].id;
            }
            // Create product
            const [productResult] = await connection.query(`INSERT INTO products (company_id, name, sku, category, cost_price, selling_price, is_active) 
         VALUES (?, ?, ?, ?, ?, ?, TRUE)`, [company_id, product_name, sku, category || '', cost_price || 0, cost_price || 0]);
            const product_id = productResult.insertId;
            // Create inventory record
            await connection.query(`INSERT INTO inventory (company_id, product_id, warehouse_id, quantity, min_stock) 
         VALUES (?, ?, ?, ?, ?)`, [company_id, product_id, warehouse_id, quantity || 0, min_stock || 0]);
            await connection.commit();
            res.json({
                success: true,
                data: { product_id },
                message: 'Product and inventory created successfully'
            });
        }
        catch (error) {
            await connection.rollback();
            throw error;
        }
        finally {
            connection.release();
        }
    }
    catch (error) {
        console.error('Create inventory error:', error);
        res.status(500).json({ success: false, message: error.message || 'Failed to create product' });
    }
});
// Update inventory/product (PUT)
app.put('/api/inventory/:productId', auth_2.authenticate, auth_2.requireCompanyUser, async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('./config/database')))).default;
        const company_id = req.user.company_id;
        const productId = parseInt(req.params.productId);
        const { product_name, sku, category, quantity, min_stock, cost_price, selling_price } = req.body;
        if (!product_name || !sku) {
            return res.status(400).json({ success: false, message: 'Product name and SKU are required' });
        }
        const connection = await pool.getConnection();
        await connection.beginTransaction();
        try {
            // Update product
            await connection.query(`UPDATE products SET name = ?, sku = ?, category = ?, cost_price = ?, selling_price = ? WHERE id = ? AND company_id = ?`, [product_name, sku, category || '', cost_price || 0, selling_price || cost_price || 0, productId, company_id]);
            // Update inventory
            await connection.query(`UPDATE inventory SET quantity = ?, min_stock = ? WHERE product_id = ? AND company_id = ?`, [quantity || 0, min_stock || 0, productId, company_id]);
            await connection.commit();
            res.json({
                success: true,
                message: 'Product and inventory updated successfully'
            });
        }
        catch (error) {
            await connection.rollback();
            throw error;
        }
        finally {
            connection.release();
        }
    }
    catch (error) {
        console.error('Update inventory error:', error);
        res.status(500).json({ success: false, message: error.message || 'Failed to update product' });
    }
});
// Delete inventory/product (DELETE)
app.delete('/api/inventory/:productId', auth_2.authenticate, auth_2.requireCompanyUser, async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('./config/database')))).default;
        const company_id = req.user.company_id;
        const productId = parseInt(req.params.productId);
        const connection = await pool.getConnection();
        await connection.beginTransaction();
        try {
            // Delete inventory first (foreign key constraint)
            await connection.query('DELETE FROM inventory WHERE product_id = ? AND company_id = ?', [productId, company_id]);
            // Delete product
            const [result] = await connection.query('DELETE FROM products WHERE id = ? AND company_id = ?', [productId, company_id]);
            if (result.affectedRows === 0) {
                throw new Error('Product not found');
            }
            await connection.commit();
            res.json({
                success: true,
                message: 'Product deleted successfully'
            });
        }
        catch (error) {
            await connection.rollback();
            throw error;
        }
        finally {
            connection.release();
        }
    }
    catch (error) {
        console.error('Delete inventory error:', error);
        res.status(500).json({ success: false, message: error.message || 'Failed to delete product' });
    }
});
// WebSocket connection handling
io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);
    // Join company room for targeted broadcasts
    socket.on('join-company', (companyId) => {
        socket.join(`company-${companyId}`);
    });
    // Join user-specific room for personal notifications
    socket.on('join-user', (userId) => {
        socket.join(`user-${userId}`);
        console.log(`User ${userId} joined room user-${userId}`);
    });
    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
    });
});
const PORT = parseInt(process.env.PORT || '5000', 10);
const HOST = process.env.HOST || '0.0.0.0';
server.listen(PORT, HOST, () => {
    console.log(`POS Backend server running on http://${HOST}:${PORT}`);
    console.log(`WebSocket server ready`);
    console.log(`Access from local network: http://<YOUR_LOCAL_IP>:${PORT}`);
});
