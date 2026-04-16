import express from 'express';
import cors from 'cors';
import http from 'http';
import { Server } from 'socket.io';
import dotenv from 'dotenv';

// Route imports
import authRoutes from './routes/auth';
import transactionRoutes from './routes/transactions';
import superadminRoutes from './routes/superadmin';
import usersRoutes from './routes/users';
import storesRoutes from './routes/stores';
import membersRoutes from './routes/members';
import scheduleRoutes from './routes/schedule';
import attendanceRoutes from './routes/attendance';
import qrRoutes from './routes/qr';
import settingsRoutes from './routes/settings';
import permissionsRoutes from './routes/permissions';
import payrollRoutes from './routes/payroll';
import warehouseRoutes from './routes/warehouses';
import promotionsRoutes from './routes/promotions';
import eventsRoutes from './routes/events';
import journalsRoutes from './routes/journals';
import financialReportsRoutes from './routes/financial-reports';
import inventoryTransferRoutes from './routes/inventory-transfer';
import taxRoutes from './routes/tax';
import returnsRoutes from './routes/returns';
import receiptTemplatesRoutes from './routes/receipt-templates';
import notificationsRoutes from './routes/notifications';
import splitPaymentsRoutes from './routes/split-payments';
import pushNotificationsRoutes from './routes/push-notifications';
import backupRoutes from './routes/backup';
import predictiveAnalyticsRoutes from './routes/predictive-analytics';
import taxReportsRoutes from './routes/tax-reports';
import employeeSchedulesRoutes from './routes/employee-schedules'; // Import baru
import chartOfAccountsRoutes from './routes/chart_of_accounts';
import { AuthRequest, authenticate, requireCompanyUser } from './middleware/auth';
import { apiRateLimiter, authRateLimiter } from './middleware/rateLimiter';
import { auditLog, getAuditLogs } from './middleware/auditLog';

dotenv.config();

const app = express();
const server = http.createServer(app);

// Socket.IO setup
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    methods: ['GET', 'POST']
  }
});

// Middleware - CORS configuration
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:3001',
  process.env.FRONTEND_URL || 'http://localhost:3000'
].filter(Boolean);

// Allow all local network origins (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
const corsOptions = {
  origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
    // Allow requests with no origin (mobile apps, curl, etc.)
    if (!origin) return callback(null, true);
    
    // Check if origin is in allowed list
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    
    // Allow local network origins
    const isLocalNetwork = 
      origin.startsWith('http://192.168.') ||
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

app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

// Rate limiting
app.use('/api/auth', authRateLimiter);
app.use('/api', apiRateLimiter);

// Audit logging
app.use('/api', auditLog);

// Test route
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'Server is running', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api/auth', authRoutes);
app.get('/api/audit-logs', authenticate, getAuditLogs);
app.use('/api/transactions', transactionRoutes);
app.use('/api/superadmin', superadminRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/stores', storesRoutes);
app.use('/api/members', membersRoutes);
app.use('/api/schedule', scheduleRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/qr', qrRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/permissions', permissionsRoutes);
app.use('/api/payroll', payrollRoutes);
app.use('/api/warehouses', warehouseRoutes);
app.use('/api/promotions', promotionsRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/journals', journalsRoutes);
app.use('/api/financial-reports', financialReportsRoutes);
app.use('/api/inventory-transfer', inventoryTransferRoutes);
app.use('/api/tax', taxRoutes);
app.use('/api/returns', returnsRoutes);
app.use('/api/receipt-templates', receiptTemplatesRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/split-payments', splitPaymentsRoutes);
app.use('/api/push-notifications', pushNotificationsRoutes);
app.use('/api/backup', backupRoutes);
app.use('/api/predictive-analytics', predictiveAnalyticsRoutes);
app.use('/api/tax-reports', taxReportsRoutes);
app.use('/api/employee-schedules', employeeSchedulesRoutes); // Route baru
app.use('/api/chart_of_accounts', chartOfAccountsRoutes);

// Dashboard analytics route (company users only, not super_admin)
app.get('/api/dashboard/stats', authenticate, requireCompanyUser, async (req: AuthRequest, res) => {
  try {
    const pool = (await import('./config/database')).default;
    const company_id = req.user!.company_id;

    // Today's sales
    const [todaySales]: any = await pool.query(
      `SELECT COALESCE(SUM(total_amount), 0) as total, COUNT(*) as count 
       FROM transactions 
       WHERE company_id = ? AND DATE(created_at) = CURDATE() AND status = 'completed'`,
      [company_id]
    );

    // This month's sales
    const [monthSales]: any = await pool.query(
      `SELECT COALESCE(SUM(total_amount), 0) as total, COUNT(*) as count 
       FROM transactions 
       WHERE company_id = ? AND MONTH(created_at) = MONTH(CURDATE()) AND YEAR(created_at) = YEAR(CURDATE()) AND status = 'completed'`,
      [company_id]
    );

    // Top products
    const [topProducts]: any = await pool.query(
      `SELECT p.name, p.sku, SUM(ti.quantity) as total_sold, SUM(ti.subtotal) as revenue
       FROM transaction_items ti
       JOIN products p ON ti.product_id = p.id
       WHERE ti.company_id = ?
       GROUP BY ti.product_id
       ORDER BY total_sold DESC
       LIMIT 10`,
      [company_id]
    );

    // Low stock products
    const [lowStock]: any = await pool.query(
      `SELECT p.name, p.sku, i.quantity, i.min_stock
       FROM inventory i
       JOIN products p ON i.product_id = p.id
       WHERE i.company_id = ? AND i.quantity <= i.min_stock
       ORDER BY i.quantity ASC
       LIMIT 10`,
      [company_id]
    );

    // Today's attendance
    const [attendanceToday]: any = await pool.query(
      `SELECT COUNT(*) as present FROM attendance WHERE company_id = ? AND date = CURDATE() AND status IN ('present', 'late')`,
      [company_id]
    );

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
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch dashboard stats' });
  }
});

// Product routes (company users only)
app.get('/api/products', authenticate, requireCompanyUser, async (req: AuthRequest, res) => {
  try {
    const pool = (await import('./config/database')).default;
    const { category, search } = req.query;
    const company_id = req.user!.company_id;
    
    let query = 'SELECT id, sku, barcode, name, category, selling_price, image_url, is_active FROM products WHERE is_active = TRUE AND company_id = ?';
    const params: any[] = [company_id];
    
    if (search) {
      query += ' AND (name LIKE ? OR sku LIKE ? OR barcode LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    
    if (category && category !== 'all') {
      query += ' AND category = ?';
      params.push(category);
    }
    
    const [products]: any = await pool.query(query, params);
    res.json({ success: true, data: products });
  } catch (error) {
    console.error('Products fetch error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch products' });
  }
});

// Inventory routes (company users only)
app.get('/api/inventory', authenticate, requireCompanyUser, async (req: AuthRequest, res) => {
  try {
    const pool = (await import('./config/database')).default;
    const { warehouse_id } = req.query;
    const company_id = req.user!.company_id;
    
    let query = `
      SELECT i.*, p.name as product_name, p.sku, w.name as warehouse_name, p.category, i.min_stock, p.cost_price
      FROM inventory i
      JOIN products p ON i.product_id = p.id
      JOIN warehouses w ON i.warehouse_id = w.id
      WHERE i.company_id = ?
    `;
    const params: any[] = [company_id];
    
    const [inventory]: any = await pool.query(query, params);
    res.json({ success: true, data: inventory });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch inventory' });
  }
});

// Create inventory/product (POST)
app.post('/api/inventory', authenticate, requireCompanyUser, async (req: AuthRequest, res) => {
  try {
    const pool = (await import('./config/database')).default;
    const company_id = req.user!.company_id;
    const { product_name, sku, category, quantity, min_stock, cost_price } = req.body;

    if (!product_name || !sku) {
      return res.status(400).json({ success: false, message: 'Product name and SKU are required' });
    }

    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      // Get or create the default warehouse for this company
      let [warehouses]: any = await connection.query(
        'SELECT id FROM warehouses WHERE company_id = ? LIMIT 1',
        [company_id]
      );

      let warehouse_id: number;
      if (warehouses.length === 0) {
        const [whResult]: any = await connection.query(
          'INSERT INTO warehouses (company_id, name) VALUES (?, ?)',
          [company_id, 'Main Warehouse']
        );
        warehouse_id = whResult.insertId;
      } else {
        warehouse_id = warehouses[0].id;
      }

      // Create product
      const [productResult]: any = await connection.query(
        `INSERT INTO products (company_id, name, sku, category, cost_price, selling_price, is_active) 
         VALUES (?, ?, ?, ?, ?, ?, TRUE)`,
        [company_id, product_name, sku, category || '', cost_price || 0, cost_price || 0]
      );
      const product_id = productResult.insertId;

      // Create inventory record
      await connection.query(
        `INSERT INTO inventory (company_id, product_id, warehouse_id, quantity, min_stock) 
         VALUES (?, ?, ?, ?, ?)`,
        [company_id, product_id, warehouse_id, quantity || 0, min_stock || 0]
      );

      await connection.commit();
      res.json({ 
        success: true, 
        data: { product_id },
        message: 'Product and inventory created successfully'
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error: any) {
    console.error('Create inventory error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to create product' });
  }
});

// Update inventory/product (PUT)
app.put('/api/inventory/:productId', authenticate, requireCompanyUser, async (req: AuthRequest, res) => {
  try {
    const pool = (await import('./config/database')).default;
    const company_id = req.user!.company_id;
    const productId = parseInt(req.params.productId);
    const { product_name, sku, category, quantity, min_stock, cost_price, selling_price } = req.body;

    if (!product_name || !sku) {
      return res.status(400).json({ success: false, message: 'Product name and SKU are required' });
    }

    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      // Update product
      await connection.query(
        `UPDATE products SET name = ?, sku = ?, category = ?, cost_price = ?, selling_price = ? WHERE id = ? AND company_id = ?`,
        [product_name, sku, category || '', cost_price || 0, selling_price || cost_price || 0, productId, company_id]
      );

      // Update inventory
      await connection.query(
        `UPDATE inventory SET quantity = ?, min_stock = ? WHERE product_id = ? AND company_id = ?`,
        [quantity || 0, min_stock || 0, productId, company_id]
      );

      await connection.commit();
      res.json({ 
        success: true, 
        message: 'Product and inventory updated successfully'
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error: any) {
    console.error('Update inventory error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to update product' });
  }
});

// Delete inventory/product (DELETE)
app.delete('/api/inventory/:productId', authenticate, requireCompanyUser, async (req: AuthRequest, res) => {
  try {
    const pool = (await import('./config/database')).default;
    const company_id = req.user!.company_id;
    const productId = parseInt(req.params.productId);

    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      // Delete inventory first (foreign key constraint)
      await connection.query(
        'DELETE FROM inventory WHERE product_id = ? AND company_id = ?',
        [productId, company_id]
      );

      // Delete product
      const [result]: any = await connection.query(
        'DELETE FROM products WHERE id = ? AND company_id = ?',
        [productId, company_id]
      );

      if (result.affectedRows === 0) {
        throw new Error('Product not found');
      }

      await connection.commit();
      res.json({ 
        success: true, 
        message: 'Product deleted successfully'
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error: any) {
    console.error('Delete inventory error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to delete product' });
  }
});


// WebSocket connection handling
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  
  // Join company room for targeted broadcasts
  socket.on('join-company', (companyId: string) => {
    socket.join(`company-${companyId}`);
  });

  // Join user-specific room for personal notifications
  socket.on('join-user', (userId: number) => {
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

export { io };