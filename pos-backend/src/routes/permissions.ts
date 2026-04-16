import { Router, Request, Response } from 'express';
import pool from '../config/database';
import { authenticate, authorize, AuthRequest, requireAdminOrManager } from '../middleware/auth';

const router = Router();

// Get current user's permissions
router.get('/my-permissions', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    // If admin/manager, they have all permissions
    if (['admin', 'manager'].includes(req.user.role)) {
      return res.json({ 
        success: true, 
        permissions: 'all',
        role: req.user.role
      });
    }

    // Get role permissions
    const [permissions] = await pool.query(
      `SELECT p.module, p.action 
       FROM role_permissions rp
       JOIN permissions p ON rp.permission_id = p.id
       WHERE rp.role_enum = ?`,
      [req.user.role]
    ) as any;

    // Get user's overrides
    const [overrides] = await pool.query(
      `SELECT p.module, p.action, upo.access_type
       FROM user_permission_overrides upo
       JOIN permissions p ON upo.permission_id = p.id
       WHERE upo.user_id = ?`,
      [req.user.id]
    ) as any;

    // Build permission list
    let permList: Array<{ module: string, action: string }> = permissions;
    
    // Apply overrides
    for (const override of overrides) {
      if (override.access_type === 'deny') {
        permList = permList.filter(p => !(p.module === override.module && p.action === override.action));
      } else if (override.access_type === 'allow') {
        const exists = permList.find(p => p.module === override.module && p.action === override.action);
        if (!exists) {
          permList.push({ module: override.module, action: override.action });
        }
      }
    }

    // Get custom permissions from user JSON
    const [userResult] = await pool.query(
      'SELECT custom_permissions FROM users WHERE id = ?',
      [req.user.id]
    ) as any;

    if (userResult[0]?.custom_permissions) {
      const customPerms = JSON.parse(userResult[0].custom_permissions);
      for (const perm of customPerms) {
        const exists = permList.find(p => p.module === perm.module && p.action === perm.action);
        if (!exists) {
          permList.push({ module: perm.module, action: perm.action });
        }
      }
    }

    res.json({ success: true, permissions: permList, role: req.user.role });
  } catch (error) {
    console.error('Error fetching permissions:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch permissions' });
  }
});

// Get all permissions (admin only)
router.get('/', authenticate, requireAdminOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const [permissions] = await pool.query(
      'SELECT * FROM permissions ORDER BY module, action'
    ) as any;

    res.json({ success: true, permissions });
  } catch (error) {
    console.error('Error fetching permissions:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch permissions' });
  }
});

// Get permissions by role (admin only)
router.get('/roles/:role', authenticate, requireAdminOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const { role } = req.params;
    
    const [permissions] = await pool.query(
      `SELECT p.* 
       FROM role_permissions rp
       JOIN permissions p ON rp.permission_id = p.id
       WHERE rp.role_enum = ?
       ORDER BY p.module, p.action`,
      [role]
    ) as any;

    res.json({ success: true, role, permissions });
  } catch (error) {
    console.error('Error fetching role permissions:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch role permissions' });
  }
});

// Update role permissions (admin only)
router.put('/roles/:role', authenticate, requireAdminOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const { role } = req.params;
    const { permissions } = req.body; // Array of permission IDs

    // Delete existing role permissions
    await pool.query('DELETE FROM role_permissions WHERE role_enum = ?', [role]);

    // Insert new permissions
    if (permissions && permissions.length > 0) {
      for (const permId of permissions) {
        await pool.query(
          'INSERT IGNORE INTO role_permissions (role_enum, permission_id) VALUES (?, ?)',
          [role, permId]
        );
      }
    }

    res.json({ success: true, message: 'Role permissions updated successfully' });
  } catch (error) {
    console.error('Error updating role permissions:', error);
    res.status(500).json({ success: false, message: 'Failed to update role permissions' });
  }
});

// Set user permission override (admin only)
router.post('/user-overrides', authenticate, requireAdminOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const { user_id, permission_id, access_type } = req.body;

    await pool.query(
      `INSERT INTO user_permission_overrides (user_id, permission_id, access_type)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE access_type = VALUES(access_type)`,
      [user_id, permission_id, access_type]
    );

    res.json({ success: true, message: 'User permission override set successfully' });
  } catch (error) {
    console.error('Error setting user override:', error);
    res.status(500).json({ success: false, message: 'Failed to set user permission override' });
  }
});

// Remove user permission override (admin only)
router.delete('/user-overrides/:userId/:permissionId', authenticate, requireAdminOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const { userId, permissionId } = req.params;

    await pool.query(
      'DELETE FROM user_permission_overrides WHERE user_id = ? AND permission_id = ?',
      [userId, permissionId]
    );

    res.json({ success: true, message: 'User permission override removed' });
  } catch (error) {
    console.error('Error removing user override:', error);
    res.status(500).json({ success: false, message: 'Failed to remove user permission override' });
  }
});

// Update user custom permissions (admin only)
router.put('/user-custom/:userId', authenticate, requireAdminOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const { userId } = req.params;
    const { custom_permissions } = req.body; // JSON array

    await pool.query(
      'UPDATE users SET custom_permissions = ? WHERE id = ?',
      [JSON.stringify(custom_permissions || []), userId]
    );

    res.json({ success: true, message: 'User custom permissions updated' });
  } catch (error) {
    console.error('Error updating custom permissions:', error);
    res.status(500).json({ success: false, message: 'Failed to update custom permissions' });
  }
});

// Check if user has specific permission (used by other routes)
export const hasPermission = async (userId: number, role: string, module: string, action: string): Promise<boolean> => {
  try {
    // Admin/manager have all permissions
    if (['admin', 'manager'].includes(role)) return true;

    // Check role permissions
    const [result] = await pool.query(
      `SELECT COUNT(*) as count
       FROM role_permissions rp
       JOIN permissions p ON rp.permission_id = p.id
       WHERE rp.role_enum = ? AND p.module = ? AND p.action = ?`,
      [role, module, action]
    ) as any;

    if (result[0].count > 0) {
      // Check if user has deny override
      const [denyResult] = await pool.query(
        `SELECT COUNT(*) as count FROM user_permission_overrides
         WHERE user_id = ? AND permission_id IN (
           SELECT id FROM permissions WHERE module = ? AND action = ?
         ) AND access_type = 'deny'`,
        [userId, module, action]
      ) as any;

      if (denyResult[0].count > 0) return false;
      return true;
    }

    // Check user allow override
    const [overrideResult] = await pool.query(
      `SELECT COUNT(*) as count FROM user_permission_overrides
       WHERE user_id = ? AND permission_id IN (
         SELECT id FROM permissions WHERE module = ? AND action = ?
       ) AND access_type = 'allow'`,
      [userId, module, action]
    ) as any;

    if (overrideResult[0].count > 0) return true;

    // Check custom permissions
    const [userResult] = await pool.query(
      'SELECT custom_permissions FROM users WHERE id = ?',
      [userId]
    ) as any;

    if (userResult[0]?.custom_permissions) {
      const customPerms = JSON.parse(userResult[0].custom_permissions);
      return customPerms.some((p: any) => p.module === module && p.action === action);
    }

    return false;
  } catch (error) {
    console.error('Error checking permission:', error);
    return false;
  }
};

// Permission checking middleware
export const requirePermission = (module: string, action: string) => {
  return async (req: AuthRequest, res: Response, next: any) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    const hasPerm = await hasPermission(req.user.id, req.user.role, module, action);
    
    if (!hasPerm) {
      return res.status(403).json({ 
        success: false, 
        message: `Permission denied: ${module}:${action}` 
      });
    }

    next();
  };
};

export default router;