import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import pool from '../config/database';
import { AuthRequest, authenticate, requireRole } from '../middleware/auth';

const router = Router();

// ============================================
// GET ALL STORES (Company stores only) - For POS (all users)
// ============================================
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { page = 1, limit = 100, search, is_active } = req.query;
    const offset = (Number(page) - 1) * Number(limit);
    const companyId = req.user!.company_id;
    const userRole = req.user!.role;

    // Check if user has a store_id assigned
    const userStoreId = req.user!.store_id;

    let query = `
      SELECT s.id, s.name, s.store_key, s.address, s.phone, s.email, s.is_active
      FROM stores s
      WHERE s.company_id = ?
    `;
    
    let countQuery = `SELECT COUNT(*) as total FROM stores WHERE company_id = ?`;
    const queryParams: any[] = [companyId];

    // If user has a specific store assigned, only show that store
    if (userStoreId && userRole !== 'admin' && userRole !== 'super_admin') {
      query += ` AND s.id = ?`;
      countQuery += ` AND s.id = ?`;
      queryParams.push(userStoreId);
    }

    if (search) {
      query += ` AND (s.name LIKE ? OR s.store_key LIKE ? OR s.address LIKE ?)`;
      countQuery += ` AND (s.name LIKE ? OR s.store_key LIKE ? OR s.address LIKE ?)`;
      const searchParam = `%${search}%`;
      queryParams.push(searchParam, searchParam, searchParam);
    }

    if (is_active !== undefined) {
      query += ` AND s.is_active = ?`;
      countQuery += ` AND s.is_active = ?`;
      queryParams.push(is_active === 'true' ? 1 : 0);
    }

    query += ` ORDER BY s.name ASC LIMIT ? OFFSET ?`;
    queryParams.push(Number(limit), offset);

    const [stores]: any = await pool.query(query, queryParams);
    const [countResult]: any = await pool.query(countQuery, queryParams.slice(0, -2));

    res.json({
      success: true,
      data: stores,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: countResult[0].total,
        totalPages: Math.ceil(countResult[0].total / Number(limit))
      }
    });
  } catch (error) {
    console.error('Get stores error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch stores' });
  }
});

// ============================================
// GET STORE BY ID
// ============================================
router.get('/:id', authenticate, requireRole('admin', 'super_admin'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const companyId = req.user!.company_id;
    const userRole = req.user!.role;

    let query = `
      SELECT s.*, 
             u.full_name as manager_name,
             u.email as manager_email,
             (SELECT COUNT(*) FROM users WHERE store_id = s.id) as user_count
      FROM stores s
      LEFT JOIN users u ON s.manager_id = u.id
      WHERE s.id = ?
    `;
    const queryParams: any[] = [id];

    // Super admin can see all stores
    if (userRole !== 'super_admin') {
      query += ` AND s.company_id = ?`;
      queryParams.push(companyId);
    }

    const [stores]: any = await pool.query(query, queryParams);
    
    if (stores.length === 0) {
      return res.status(404).json({ success: false, message: 'Store not found' });
    }

    // Get users in this store
    const [users]: any = await pool.query(
      `SELECT id, username, email, full_name, role, is_active, created_at 
       FROM users 
       WHERE store_id = ? 
       ORDER BY full_name`,
      [id]
    );

    res.json({
      success: true,
      store: stores[0],
      users
    });
  } catch (error) {
    console.error('Get store error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch store' });
  }
});

// ============================================
// CREATE STORE (Admin only)
// ============================================
router.post('/', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const { store_key, name, email, phone, address, manager_id } = req.body;
    const companyId = req.user!.company_id;

    // Check if store_key already exists for this company
    const [existingStores]: any = await connection.query(
      'SELECT id FROM stores WHERE company_id = ? AND store_key = ?',
      [companyId, store_key]
    );
    if (existingStores.length > 0) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'Store key already exists for this company' });
    }

    // Check subscription plan max_stores limit
    const [subscriptions]: any = await connection.query(
      `SELECT sp.max_stores 
       FROM company_subscriptions cs
       JOIN subscription_plans sp ON cs.plan_id = sp.id
       WHERE cs.company_id = ? AND cs.status = 'active' AND cs.end_date >= CURDATE()
       ORDER BY cs.id DESC LIMIT 1`,
      [companyId]
    );

    if (subscriptions.length > 0) {
      const maxStores = subscriptions[0].max_stores;
      const [currentStores]: any = await connection.query(
        'SELECT COUNT(*) as count FROM stores WHERE company_id = ?',
        [companyId]
      );
      if (currentStores[0].count >= maxStores) {
        await connection.rollback();
        return res.status(400).json({ 
          success: false, 
          message: `Store limit reached. Your plan allows maximum ${maxStores} store(s).` 
        });
      }
    }

    // Validate manager if provided
    if (manager_id) {
      const [managers]: any = await connection.query(
        'SELECT id, role FROM users WHERE id = ? AND company_id = ?',
        [manager_id, companyId]
      );
      if (managers.length === 0) {
        await connection.rollback();
        return res.status(400).json({ success: false, message: 'Manager not found' });
      }
      if (managers[0].role !== 'manager') {
        await connection.rollback();
        return res.status(400).json({ success: false, message: 'Selected user is not a manager' });
      }
    }

    // Insert store
    const [result]: any = await connection.query(
      `INSERT INTO stores (company_id, store_key, name, email, phone, address, manager_id, is_active) 
       VALUES (?, ?, ?, ?, ?, ?, ?, TRUE)`,
      [companyId, store_key, name, email || null, phone || null, address || null, manager_id || null]
    );

    // If manager_id provided, update manager's store_id
    if (manager_id) {
      await connection.query('UPDATE users SET store_id = ? WHERE id = ?', [result.insertId, manager_id]);
    }

    await connection.commit();

    res.status(201).json({
      success: true,
      message: 'Store created successfully',
      storeId: result.insertId
    });
  } catch (error) {
    await connection.rollback();
    console.error('Create store error:', error);
    res.status(500).json({ success: false, message: 'Failed to create store' });
  } finally {
    connection.release();
  }
});

// ============================================
// UPDATE STORE
// ============================================
router.put('/:id', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const { id } = req.params;
    const { store_key, name, email, phone, address, manager_id, is_active } = req.body;
    const companyId = req.user!.company_id;

    // Check if store exists and belongs to company
    const [stores]: any = await connection.query(
      'SELECT * FROM stores WHERE id = ? AND company_id = ?',
      [id, companyId]
    );
    if (stores.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Store not found' });
    }

    const currentStore = stores[0];

    // Check if store_key is unique (if changed)
    if (store_key && store_key !== currentStore.store_key) {
      const [existingStores]: any = await connection.query(
        'SELECT id FROM stores WHERE company_id = ? AND store_key = ? AND id != ?',
        [companyId, store_key, id]
      );
      if (existingStores.length > 0) {
        await connection.rollback();
        return res.status(400).json({ success: false, message: 'Store key already exists for this company' });
      }
    }

    // Validate manager if provided
    if (manager_id) {
      const [managers]: any = await connection.query(
        'SELECT id, role FROM users WHERE id = ? AND company_id = ?',
        [manager_id, companyId]
      );
      if (managers.length === 0) {
        await connection.rollback();
        return res.status(400).json({ success: false, message: 'Manager not found' });
      }
      if (managers[0].role !== 'manager') {
        await connection.rollback();
        return res.status(400).json({ success: false, message: 'Selected user is not a manager' });
      }
    }

    // Build update query
    const updates: string[] = [];
    const values: any[] = [];

    if (store_key !== undefined) { updates.push('store_key = ?'); values.push(store_key); }
    if (name !== undefined) { updates.push('name = ?'); values.push(name); }
    if (email !== undefined) { updates.push('email = ?'); values.push(email); }
    if (phone !== undefined) { updates.push('phone = ?'); values.push(phone); }
    if (address !== undefined) { updates.push('address = ?'); values.push(address); }
    if (manager_id !== undefined) { updates.push('manager_id = ?'); values.push(manager_id); }
    if (is_active !== undefined) { updates.push('is_active = ?'); values.push(is_active); }

    if (updates.length === 0) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'No updates provided' });
    }

    values.push(id);
    await connection.query(`UPDATE stores SET ${updates.join(', ')} WHERE id = ?`, values);

    // Update manager's store_id if manager changed
    if (manager_id !== undefined) {
      // Remove old manager's store_id
      if (currentStore.manager_id) {
        await connection.query('UPDATE users SET store_id = NULL WHERE id = ? AND store_id = ?', [currentStore.manager_id, id]);
      }
      // Set new manager's store_id
      if (manager_id) {
        await connection.query('UPDATE users SET store_id = ? WHERE id = ?', [id, manager_id]);
      }
    }

    await connection.commit();

    res.json({ success: true, message: 'Store updated successfully' });
  } catch (error) {
    await connection.rollback();
    console.error('Update store error:', error);
    res.status(500).json({ success: false, message: 'Failed to update store' });
  } finally {
    connection.release();
  }
});

// ============================================
// DELETE STORE
// ============================================
router.delete('/:id', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const companyId = req.user!.company_id;

    // Check if store exists and belongs to company
    const [stores]: any = await pool.query(
      'SELECT * FROM stores WHERE id = ? AND company_id = ?',
      [id, companyId]
    );
    if (stores.length === 0) {
      return res.status(404).json({ success: false, message: 'Store not found' });
    }

    // Check if store has users
    const [users]: any = await pool.query(
      'SELECT COUNT(*) as count FROM users WHERE store_id = ?',
      [id]
    );
    if (users[0].count > 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Cannot delete store with existing users. Please reassign or delete users first.' 
      });
    }

    // Check if store has transactions
    const [transactions]: any = await pool.query(
      'SELECT COUNT(*) as count FROM transactions WHERE store_id = ?',
      [id]
    );
    if (transactions[0].count > 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Cannot delete store with transaction history.' 
      });
    }

    await pool.query('DELETE FROM stores WHERE id = ?', [id]);

    res.json({ success: true, message: 'Store deleted successfully' });
  } catch (error) {
    console.error('Delete store error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete store' });
  }
});

// ============================================
// CREATE USER FROM STORE (Admin/Manager)
// This endpoint allows creating users directly from the store page
// ============================================
router.post('/:id/users', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const { id } = req.params;
    const { username, email, password, full_name, role, phone } = req.body;
    const companyId = req.user!.company_id;

    // Check if store exists and belongs to company
    const [stores]: any = await connection.query(
      'SELECT * FROM stores WHERE id = ? AND company_id = ?',
      [id, companyId]
    );
    if (stores.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Store not found' });
    }

    // Check if email exists
    const [existingUsers]: any = await connection.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existingUsers.length > 0) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insert user with store_id
    const [result]: any = await connection.query(
      'INSERT INTO users (company_id, store_id, username, email, password, full_name, role, phone, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE)',
      [companyId, id, username, email, hashedPassword, full_name, role, phone || null]
    );

    await connection.commit();

    res.status(201).json({
      success: true,
      message: `User with role '${role}' created successfully and assigned to store`,
      userId: result.insertId
    });
  } catch (error) {
    await connection.rollback();
    console.error('Create user from store error:', error);
    res.status(500).json({ success: false, message: 'Failed to create user' });
  } finally {
    connection.release();
  }
});

// ============================================
// GET AVAILABLE MANAGERS (Users with manager role not assigned to any store)
// ============================================
router.get('/managers/available', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const companyId = req.user!.company_id;

    const [managers]: any = await pool.query(
      `SELECT id, username, email, full_name, phone 
       FROM users 
       WHERE company_id = ? AND role = 'manager' AND (store_id IS NULL OR store_id = 0)
       ORDER BY full_name`,
      [companyId]
    );

    res.json({ success: true, managers });
  } catch (error) {
    console.error('Get available managers error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch available managers' });
  }
});

export default router;