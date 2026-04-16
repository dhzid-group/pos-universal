import { Router, Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import pool from '../config/database';
import { requireSuperAdmin } from '../middleware/auth';

// Extend Request type to include user
interface AuthRequest extends Request {
  user?: any;
}

const router = Router();

// Middleware to verify superadmin role
const verifySuperAdmin = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded: any = jwt.verify(token, process.env.JWT_SECRET as string);

    // Check if user is super_admin
    const [users]: any = await pool.query(
      'SELECT u.*, c.name as company_name FROM users u JOIN companies c ON u.company_id = c.id WHERE u.id = ? AND u.role = "super_admin"',
      [decoded.id]
    );

    if (users.length === 0) {
      return res.status(403).json({ success: false, message: 'Access denied. Super admin role required.' });
    }

    req.user = users[0];
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
};

// ============================================
// DASHBOARD STATS
// ============================================
router.get('/dashboard-stats', verifySuperAdmin, async (req: AuthRequest, res: Response) => {
  try {
    // Total companies
    const [totalCompanies]: any = await pool.query('SELECT COUNT(*) as count FROM companies WHERE company_key != "superadmin"');
    
    // Active companies (with subscription)
    const [activeCompanies]: any = await pool.query(
      'SELECT COUNT(DISTINCT c.id) as count FROM companies c JOIN company_subscriptions cs ON c.id = cs.company_id WHERE cs.status = "active" AND c.company_key != "superadmin"'
    );

    // Total users
    const [totalUsers]: any = await pool.query('SELECT COUNT(*) as count FROM users WHERE company_id != 1');

    // Total support tickets
    const [totalTickets]: any = await pool.query('SELECT COUNT(*) as count FROM support_tickets');
    
    // Open tickets
    const [openTickets]: any = await pool.query('SELECT COUNT(*) as count FROM support_tickets WHERE status = "open"');

    // Critical tickets
    const [criticalTickets]: any = await pool.query('SELECT COUNT(*) as count FROM support_tickets WHERE priority = "critical" AND status IN ("open", "in_progress")');

    // Revenue this month (from subscriptions)
    const [monthlyRevenue]: any = await pool.query(
      `SELECT COALESCE(SUM(sp.price_monthly), 0) as revenue 
       FROM company_subscriptions cs 
       JOIN subscription_plans sp ON cs.plan_id = sp.id 
       WHERE cs.status = "active" 
       AND MONTH(cs.start_date) = MONTH(CURRENT_DATE()) 
       AND YEAR(cs.start_date) = YEAR(CURRENT_DATE())`
    );

    // Companies by plan
    const [companiesByPlan]: any = await pool.query(
      `SELECT sp.name, COUNT(cs.id) as count 
       FROM subscription_plans sp 
       LEFT JOIN company_subscriptions cs ON sp.id = cs.plan_id AND cs.status = "active"
       GROUP BY sp.id, sp.name`
    );

    // Recent registrations (last 7 days)
    const [recentRegistrations]: any = await pool.query(
      `SELECT DATE(c.created_at) as date, COUNT(*) as count 
       FROM companies c 
       WHERE c.created_at >= DATE_SUB(CURRENT_DATE(), INTERVAL 7 DAY) 
       AND c.company_key != "superadmin"
       GROUP BY DATE(c.created_at) 
       ORDER BY date DESC`
    );

    res.json({
      success: true,
      stats: {
        totalCompanies: totalCompanies[0].count,
        activeCompanies: activeCompanies[0].count,
        totalUsers: totalUsers[0].count,
        totalTickets: totalTickets[0].count,
        openTickets: openTickets[0].count,
        criticalTickets: criticalTickets[0].count,
        monthlyRevenue: monthlyRevenue[0].revenue,
        companiesByPlan,
        recentRegistrations
      }
    });
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch dashboard stats' });
  }
});

// ============================================
// COMPANIES MANAGEMENT
// ============================================
router.get('/companies', verifySuperAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { page = 1, limit = 10, search = '' } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let query = `
      SELECT c.*, 
             (SELECT COUNT(*) FROM stores s WHERE s.company_id = c.id) as store_count,
             (SELECT COUNT(*) FROM users u WHERE u.company_id = c.id) as user_count,
             (SELECT sp.name FROM company_subscriptions cs2 
              JOIN subscription_plans sp ON cs2.plan_id = sp.id 
              WHERE cs2.company_id = c.id AND cs2.status = 'active' 
              ORDER BY cs2.created_at DESC LIMIT 1) as plan_name,
             (SELECT cs2.status FROM company_subscriptions cs2 
              WHERE cs2.company_id = c.id AND cs2.status = 'active' 
              ORDER BY cs2.created_at DESC LIMIT 1) as subscription_status,
             (SELECT cs2.end_date FROM company_subscriptions cs2 
              WHERE cs2.company_id = c.id AND cs2.status = 'active' 
              ORDER BY cs2.created_at DESC LIMIT 1) as subscription_end
      FROM companies c
      WHERE c.company_key != 'superadmin'
    `;

    let countQuery = `SELECT COUNT(*) as total FROM companies WHERE company_key != 'superadmin'`;
    const queryParams: any[] = [];

    if (search) {
      query += ` AND (c.name LIKE ? OR c.company_key LIKE ? OR c.email LIKE ?)`;
      countQuery += ` AND (c.name LIKE ? OR c.company_key LIKE ? OR c.email LIKE ?)`;
      const searchParam = `%${search}%`;
      queryParams.push(searchParam, searchParam, searchParam);
    }

    query += ` ORDER BY c.created_at DESC LIMIT ? OFFSET ?`;
    queryParams.push(Number(limit), offset);

    const [companies]: any = await pool.query(query, queryParams);
    const [countResult]: any = await pool.query(countQuery, queryParams.slice(0, -2));

    res.json({
      success: true,
      companies,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: countResult[0].total,
        totalPages: Math.ceil(countResult[0].total / Number(limit))
      }
    });
  } catch (error) {
    console.error('Get companies error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch companies' });
  }
});

// Get company details
router.get('/companies/:id', verifySuperAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    const [company]: any = await pool.query(
      `SELECT c.*, 
              COUNT(DISTINCT s.id) as store_count,
              COUNT(DISTINCT u.id) as user_count
       FROM companies c
       LEFT JOIN stores s ON c.id = s.company_id
       LEFT JOIN users u ON c.id = u.company_id
       WHERE c.id = ? AND c.company_key != 'superadmin'
       GROUP BY c.id`,
      [id]
    );

    if (company.length === 0) {
      return res.status(404).json({ success: false, message: 'Company not found' });
    }

    // Get company's users
    const [users]: any = await pool.query(
      'SELECT id, username, email, full_name, role, is_active, last_login, created_at FROM users WHERE company_id = ? ORDER BY created_at DESC',
      [id]
    );

    // Get company's stores
    const [stores]: any = await pool.query(
      'SELECT id, store_key, name, email, phone, address, is_active FROM stores WHERE company_id = ?',
      [id]
    );

    // Get company's subscription
    const [subscription]: any = await pool.query(
      `SELECT cs.*, sp.name as plan_name, sp.price_monthly, sp.price_yearly
       FROM company_subscriptions cs
       JOIN subscription_plans sp ON cs.plan_id = sp.id
       WHERE cs.company_id = ?
       ORDER BY cs.created_at DESC
       LIMIT 1`,
      [id]
    );

    res.json({
      success: true,
      company: {
        ...company[0],
        users,
        stores,
        subscription: subscription[0] || null
      }
    });
  } catch (error) {
    console.error('Get company details error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch company details' });
  }
});

// Toggle company active status
router.put('/companies/:id/status', verifySuperAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { is_active } = req.body;

    await pool.query('UPDATE companies SET is_active = ? WHERE id = ? AND company_key != "superadmin"', [is_active, id]);

    res.json({ success: true, message: `Company ${is_active ? 'activated' : 'deactivated'} successfully` });
  } catch (error) {
    console.error('Update company status error:', error);
    res.status(500).json({ success: false, message: 'Failed to update company status' });
  }
});

// ============================================
// SUPPORT TICKETS MANAGEMENT
// ============================================
router.get('/tickets', verifySuperAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { page = 1, limit = 10, status, priority, category } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let query = `
      SELECT st.*, c.name as company_name, u.full_name as user_name,
             assigned.full_name as assigned_to_name
      FROM support_tickets st
      LEFT JOIN companies c ON st.company_id = c.id
      LEFT JOIN users u ON st.user_id = u.id
      LEFT JOIN users assigned ON st.assigned_to = assigned.id
      WHERE 1=1
    `;

    let countQuery = `SELECT COUNT(*) as total FROM support_tickets WHERE 1=1`;
    const queryParams: any[] = [];

    if (status) {
      query += ` AND st.status = ?`;
      countQuery += ` AND status = ?`;
      queryParams.push(status);
    }

    if (priority) {
      query += ` AND st.priority = ?`;
      countQuery += ` AND priority = ?`;
      queryParams.push(priority);
    }

    if (category) {
      query += ` AND st.category = ?`;
      countQuery += ` AND category = ?`;
      queryParams.push(category);
    }

    query += ` ORDER BY st.created_at DESC LIMIT ? OFFSET ?`;
    queryParams.push(Number(limit), offset);

    const [tickets]: any = await pool.query(query, queryParams);
    const [countResult]: any = await pool.query(countQuery, queryParams.slice(0, -2));

    res.json({
      success: true,
      tickets,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: countResult[0].total,
        totalPages: Math.ceil(countResult[0].total / Number(limit))
      }
    });
  } catch (error) {
    console.error('Get tickets error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch tickets' });
  }
});

// Update ticket status
router.put('/tickets/:id', verifySuperAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status, resolution, assigned_to } = req.body;

    const updates: string[] = [];
    const values: any[] = [];

    if (status) {
      updates.push('status = ?');
      values.push(status);
      if (status === 'resolved' || status === 'closed') {
        updates.push('resolved_at = NOW()');
      }
    }

    if (resolution) {
      updates.push('resolution = ?');
      values.push(resolution);
    }

    if (assigned_to) {
      updates.push('assigned_to = ?');
      values.push(assigned_to);
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No updates provided' });
    }

    values.push(id);
    await pool.query(`UPDATE support_tickets SET ${updates.join(', ')} WHERE id = ?`, values);

    res.json({ success: true, message: 'Ticket updated successfully' });
  } catch (error) {
    console.error('Update ticket error:', error);
    res.status(500).json({ success: false, message: 'Failed to update ticket' });
  }
});

// ============================================
// SUBSCRIPTION PLANS MANAGEMENT
// ============================================
router.get('/subscription-plans', verifySuperAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const [plans]: any = await pool.query('SELECT * FROM subscription_plans ORDER BY price_monthly ASC');
    res.json({ success: true, plans });
  } catch (error) {
    console.error('Get plans error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch subscription plans' });
  }
});

// Create subscription plan
router.post('/subscription-plans', verifySuperAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { name, description, price_monthly, price_yearly, max_users, max_stores, max_products, features } = req.body;

    const [result]: any = await pool.query(
      'INSERT INTO subscription_plans (name, description, price_monthly, price_yearly, max_users, max_stores, max_products, features) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [name, description, price_monthly, price_yearly, max_users, max_stores, max_products, JSON.stringify(features)]
    );

    res.status(201).json({ success: true, message: 'Subscription plan created', planId: result.insertId });
  } catch (error) {
    console.error('Create plan error:', error);
    res.status(500).json({ success: false, message: 'Failed to create subscription plan' });
  }
});

// Update subscription plan
router.put('/subscription-plans/:id', verifySuperAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { name, description, price_monthly, price_yearly, max_users, max_stores, max_products, features, is_active } = req.body;

    await pool.query(
      `UPDATE subscription_plans SET 
        name = COALESCE(?, name),
        description = COALESCE(?, description),
        price_monthly = COALESCE(?, price_monthly),
        price_yearly = COALESCE(?, price_yearly),
        max_users = COALESCE(?, max_users),
        max_stores = COALESCE(?, max_stores),
        max_products = COALESCE(?, max_products),
        features = COALESCE(?, features),
        is_active = COALESCE(?, is_active)
       WHERE id = ?`,
      [name, description, price_monthly, price_yearly, max_users, max_stores, max_products, features ? JSON.stringify(features) : null, is_active, id]
    );

    res.json({ success: true, message: 'Subscription plan updated' });
  } catch (error) {
    console.error('Update plan error:', error);
    res.status(500).json({ success: false, message: 'Failed to update subscription plan' });
  }
});

// ============================================
// COMPANY FEATURES MANAGEMENT
// ============================================
router.get('/companies/:id/features', verifySuperAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    // Get all available features
    const availableFeatures = [
      { id: 'pos', name: 'Point of Sale', icon: 'cash-register', description: 'Primary transaction processing system' },
      { id: 'attendance', name: 'Employee Attendance', icon: 'clock', description: 'Clock-in/clock-out and time tracking' },
      { id: 'inventory', name: 'Inventory Management', icon: 'boxes', description: 'Stock tracking and product management' },
      { id: 'payroll', name: 'Payroll Management', icon: 'wallet', description: 'Salary and bonus processing' },
      { id: 'members', name: 'Loyalty Members', icon: 'users', description: 'Customer loyalty program' },
      { id: 'schedule', name: 'Staff Schedule', icon: 'calendar', description: 'Employee scheduling system' },
      { id: 'transactions', name: 'Transaction History', icon: 'file-text', description: 'Detailed transaction records' },
      { id: 'promotions', name: 'Promotions', icon: 'tag', description: 'Discount and promo management' },
      { id: 'reports', name: 'Reports & Analytics', icon: 'bar-chart', description: 'Business analytics and reports' },
      { id: 'settings', name: 'Settings', icon: 'settings', description: 'System configuration' },
      { id: 'stores', name: 'Multi-Store', icon: 'building', description: 'Multi-store management' },
      { id: 'users', name: 'User Management', icon: 'user-check', description: 'Staff and user access control' },
      { id: 'warehouse', name: 'Warehouse', icon: 'truck', description: 'Multi-warehouse inventory' },
      { id: 'transfers', name: 'Inventory Transfers', icon: 'shuffle', description: 'Transfer stock between locations' },
      { id: 'returns', name: 'Returns Management', icon: 'arrow-left-right', description: 'Handle product returns' },
      { id: 'tax', name: 'Tax Management', icon: 'percent', description: 'Tax configuration and compliance' },
      { id: 'financial-reports', name: 'Financial Reports', icon: 'dollar-sign', description: 'Profit/loss and financial analysis' },
      { id: 'receipt-templates', name: 'Receipt Templates', icon: 'printer', description: 'Customizable receipt design' },
      { id: 'predictive-analytics', name: 'Predictive Analytics', icon: 'trending-up', description: 'AI-powered forecasting' }
    ];

    // Get company's subscription plan
    const [subscription]: any = await pool.query(
      `SELECT cs.*, sp.name as plan_name, sp.features as plan_features
       FROM company_subscriptions cs
       JOIN subscription_plans sp ON cs.plan_id = sp.id
       WHERE cs.company_id = ? AND cs.status = 'active'
       ORDER BY cs.created_at DESC
       LIMIT 1`,
      [id]
    );

    // Parse plan features
    let planFeatures: string[] = [];
    if (subscription[0]?.plan_features) {
      try {
        planFeatures = typeof subscription[0].plan_features === 'string' 
          ? JSON.parse(subscription[0].plan_features)
          : subscription[0].plan_features;
      } catch {
        planFeatures = [];
      }
    }

    // Check if company has specific features enabled (based on plan)
    const companyFeatures = availableFeatures.map(feature => ({
      ...feature,
      enabled: planFeatures?.includes(feature.id) || false,
      reason: planFeatures?.includes(feature.id) 
        ? `Included in ${subscription[0]?.plan_name || 'plan'}`
        : `Not included in ${subscription[0]?.plan_name || 'plan'}`
    }));

    res.json({
      success: true,
      features: companyFeatures,
      subscription: subscription[0] || null
    });
  } catch (error) {
    console.error('Get company features error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch company features' });
  }
});

// Update company feature status
router.put('/companies/:companyId/features/:featureId', verifySuperAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { companyId, featureId } = req.params;
    const { enabled } = req.body;

    // For superadmin, we override the plan feature by creating an override table
    // Create company_feature_overrides table if not exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS company_feature_overrides (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_id INT NOT NULL,
        feature_id VARCHAR(50) NOT NULL,
        enabled BOOLEAN DEFAULT FALSE,
        override_by INT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY unique_company_feature (company_id, feature_id),
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
        FOREIGN KEY (override_by) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    // Check if override exists
    const [existingOverride]: any = await pool.query(
      'SELECT * FROM company_feature_overrides WHERE company_id = ? AND feature_id = ?',
      [companyId, featureId]
    );

    if (enabled) {
      // Enable feature - insert or update override
      if (existingOverride.length > 0) {
        await pool.query(
          'UPDATE company_feature_overrides SET enabled = ?, updated_at = NOW() WHERE company_id = ? AND feature_id = ?',
          [true, companyId, featureId]
        );
      } else {
        await pool.query(
          'INSERT INTO company_feature_overrides (company_id, feature_id, enabled, override_by) VALUES (?, ?, ?, ?)',
          [companyId, featureId, true, req.user?.id]
        );
      }
    } else {
      // Disable feature - delete override
      if (existingOverride.length > 0) {
        await pool.query(
          'DELETE FROM company_feature_overrides WHERE company_id = ? AND feature_id = ?',
          [companyId, featureId]
        );
      }
    }

    res.json({ success: true, message: `Feature ${enabled ? 'enabled' : 'disabled'} successfully` });
  } catch (error) {
    console.error('Update company feature error:', error);
    res.status(500).json({ success: false, message: 'Failed to update company feature' });
  }
});

router.get('/system-logs', verifySuperAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { page = 1, limit = 20, company_id } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let query = `
      SELECT sl.*, c.name as company_name, u.full_name as user_name
      FROM system_logs sl
      LEFT JOIN companies c ON sl.company_id = c.id
      LEFT JOIN users u ON sl.user_id = u.id
      WHERE 1=1
    `;

    let countQuery = `SELECT COUNT(*) as total FROM system_logs WHERE 1=1`;
    const queryParams: any[] = [];

    if (company_id) {
      query += ` AND sl.company_id = ?`;
      countQuery += ` AND company_id = ?`;
      queryParams.push(company_id);
    }

    query += ` ORDER BY sl.created_at DESC LIMIT ? OFFSET ?`;
    queryParams.push(Number(limit), offset);

    const [logs]: any = await pool.query(query, queryParams);
    const [countResult]: any = await pool.query(countQuery, queryParams.slice(0, -2));

    res.json({
      success: true,
      logs,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: countResult[0].total,
        totalPages: Math.ceil(countResult[0].total / Number(limit))
      }
    });
  } catch (error) {
    console.error('Get system logs error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch system logs' });
  }
});

export default router;