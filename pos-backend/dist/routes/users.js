"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const database_1 = __importDefault(require("../config/database"));
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
// ============================================
// HIERARCHY CONFIG
// ============================================
// super_admin -> bisa buat semua role
// admin -> bisa buat admin, manager, cashier, warehouse_staff, hr_staff
// manager -> bisa buat cashier, warehouse_staff, hr_staff
// cashier -> TIDAK bisa buat user
// warehouse_staff -> TIDAK bisa buat user
// hr_staff -> bisa buat cashier (untuk attendance management)
const ROLE_HIERARCHY = {
    super_admin: ['super_admin', 'admin', 'manager', 'cashier', 'warehouse_staff', 'hr_staff'],
    admin: ['admin', 'manager', 'cashier', 'warehouse_staff', 'hr_staff'],
    manager: ['cashier', 'warehouse_staff', 'hr_staff'],
    hr_staff: ['cashier'],
    cashier: [],
    warehouse_staff: []
};
// ============================================
// CREATE USER (Authenticated + Role Check)
// ============================================
router.post('/', auth_1.authenticate, async (req, res) => {
    const connection = await database_1.default.getConnection();
    try {
        await connection.beginTransaction();
        const { username, email, password, full_name, role, store_id } = req.body;
        const creatorRole = req.user.role;
        const companyId = req.user.company_id;
        // Check if creator can create this role
        const allowedRoles = ROLE_HIERARCHY[creatorRole] || [];
        if (!allowedRoles.includes(role)) {
            await connection.rollback();
            return res.status(403).json({
                success: false,
                message: `You cannot create user with role '${role}'. Your role allows creating: ${allowedRoles.join(', ') || 'no roles'}`
            });
        }
        // Check if email exists
        const [existingUsers] = await connection.query('SELECT id FROM users WHERE email = ?', [email]);
        if (existingUsers.length > 0) {
            await connection.rollback();
            return res.status(400).json({ success: false, message: 'Email already registered' });
        }
        // Hash password
        const hashedPassword = await bcryptjs_1.default.hash(password, 10);
        // Insert user
        const [result] = await connection.query('INSERT INTO users (company_id, username, email, password, full_name, role, store_id, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, TRUE)', [companyId, username, email, hashedPassword, full_name, role, store_id || null]);
        await connection.commit();
        res.status(201).json({
            success: true,
            message: `User with role '${role}' created successfully`,
            userId: result.insertId
        });
    }
    catch (error) {
        await connection.rollback();
        console.error('Create user error:', error);
        res.status(500).json({ success: false, message: 'Failed to create user' });
    }
    finally {
        connection.release();
    }
});
// ============================================
// GET USERS (Company users only)
// ============================================
router.get('/', auth_1.authenticate, (0, auth_1.requireRole)('admin', 'manager', 'super_admin'), async (req, res) => {
    try {
        const { page = 1, limit = 20, role, search } = req.query;
        const offset = (Number(page) - 1) * Number(limit);
        const companyId = req.user.company_id;
        const userRole = req.user.role;
        let query = `
      SELECT u.id, u.username, u.email, u.full_name, u.role, u.phone, 
             u.is_active, u.last_login, u.created_at,
             s.name as store_name
      FROM users u
      LEFT JOIN stores s ON u.store_id = s.id
      WHERE u.company_id = ?
    `;
        let countQuery = `SELECT COUNT(*) as total FROM users WHERE company_id = ?`;
        const queryParams = [companyId];
        // Super admin can see all users
        if (userRole === 'super_admin') {
            query = query.replace('WHERE u.company_id = ?', 'WHERE 1=1');
            countQuery = countQuery.replace('WHERE company_id = ?', 'WHERE 1=1');
            queryParams.shift();
        }
        if (role) {
            query += ` AND u.role = ?`;
            countQuery += ` AND role = ?`;
            queryParams.push(role);
        }
        if (search) {
            query += ` AND (u.full_name LIKE ? OR u.email LIKE ? OR u.username LIKE ?)`;
            countQuery += ` AND (u.full_name LIKE ? OR u.email LIKE ? OR u.username LIKE ?)`;
            const searchParam = `%${search}%`;
            queryParams.push(searchParam, searchParam, searchParam);
        }
        // Manager can only see users below their level
        if (userRole === 'manager') {
            query += ` AND u.role IN ('cashier', 'warehouse_staff', 'hr_staff')`;
            countQuery += ` AND role IN ('cashier', 'warehouse_staff', 'hr_staff')`;
        }
        query += ` ORDER BY u.created_at DESC LIMIT ? OFFSET ?`;
        queryParams.push(Number(limit), offset);
        const [users] = await database_1.default.query(query, queryParams);
        const [countResult] = await database_1.default.query(countQuery, queryParams.slice(0, -2));
        res.json({
            success: true,
            users,
            pagination: {
                page: Number(page),
                limit: Number(limit),
                total: countResult[0].total,
                totalPages: Math.ceil(countResult[0].total / Number(limit))
            }
        });
    }
    catch (error) {
        console.error('Get users error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch users' });
    }
});
// ============================================
// UPDATE USER
// ============================================
router.put('/:id', auth_1.authenticate, (0, auth_1.requireRole)('admin', 'manager'), async (req, res) => {
    try {
        const { id } = req.params;
        const { full_name, phone, is_active, store_id, role } = req.body;
        const companyId = req.user.company_id;
        const userRole = req.user.role;
        // Check if user exists and belongs to company
        const [users] = await database_1.default.query('SELECT * FROM users WHERE id = ? AND company_id = ?', [id, companyId]);
        if (users.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        const targetUser = users[0];
        // Check role hierarchy
        const allowedRoles = ROLE_HIERARCHY[userRole] || [];
        if (!allowedRoles.includes(targetUser.role)) {
            return res.status(403).json({ success: false, message: 'You cannot modify this user' });
        }
        // If changing role, check new role is allowed
        if (role && !allowedRoles.includes(role)) {
            return res.status(403).json({
                success: false,
                message: `You cannot change role to '${role}'. Your role allows: ${allowedRoles.join(', ')}`
            });
        }
        const updates = [];
        const values = [];
        if (full_name) {
            updates.push('full_name = ?');
            values.push(full_name);
        }
        if (phone !== undefined) {
            updates.push('phone = ?');
            values.push(phone);
        }
        if (is_active !== undefined) {
            updates.push('is_active = ?');
            values.push(is_active);
        }
        if (store_id !== undefined) {
            updates.push('store_id = ?');
            values.push(store_id);
        }
        if (role) {
            updates.push('role = ?');
            values.push(role);
        }
        if (updates.length === 0) {
            return res.status(400).json({ success: false, message: 'No updates provided' });
        }
        values.push(id);
        await database_1.default.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, values);
        res.json({ success: true, message: 'User updated successfully' });
    }
    catch (error) {
        console.error('Update user error:', error);
        res.status(500).json({ success: false, message: 'Failed to update user' });
    }
});
// ============================================
// DELETE USER
// ============================================
router.delete('/:id', auth_1.authenticate, (0, auth_1.requireRole)('admin'), async (req, res) => {
    try {
        const { id } = req.params;
        const companyId = req.user.company_id;
        // Check if user exists and belongs to company
        const [users] = await database_1.default.query('SELECT * FROM users WHERE id = ? AND company_id = ?', [id, companyId]);
        if (users.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        const targetUser = users[0];
        // Cannot delete super_admin
        if (targetUser.role === 'super_admin') {
            return res.status(403).json({ success: false, message: 'Cannot delete super admin' });
        }
        // Cannot delete yourself
        if (parseInt(id) === req.user.id) {
            return res.status(400).json({ success: false, message: 'Cannot delete your own account' });
        }
        await database_1.default.query('DELETE FROM users WHERE id = ?', [id]);
        res.json({ success: true, message: 'User deleted successfully' });
    }
    catch (error) {
        console.error('Delete user error:', error);
        res.status(500).json({ success: false, message: 'Failed to delete user' });
    }
});
// ============================================
// RESET PASSWORD
// ============================================
router.put('/:id/reset-password', auth_1.authenticate, (0, auth_1.requireRole)('admin', 'manager'), async (req, res) => {
    try {
        const { id } = req.params;
        const { new_password } = req.body;
        const companyId = req.user.company_id;
        if (!new_password || new_password.length < 6) {
            return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
        }
        // Check if user exists and belongs to company
        const [users] = await database_1.default.query('SELECT * FROM users WHERE id = ? AND company_id = ?', [id, companyId]);
        if (users.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        const hashedPassword = await bcryptjs_1.default.hash(new_password, 10);
        await database_1.default.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, id]);
        res.json({ success: true, message: 'Password reset successfully' });
    }
    catch (error) {
        console.error('Reset password error:', error);
        res.status(500).json({ success: false, message: 'Failed to reset password' });
    }
});
// ============================================
// UPDATE PROFILE (Self)
// ============================================
router.put('/profile', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const { full_name, email, phone, address } = req.body;
        const updates = [];
        const values = [];
        if (full_name) {
            updates.push('full_name = ?');
            values.push(full_name);
        }
        if (email) {
            // Check if email is already taken by another user
            const [existing] = await database_1.default.query('SELECT id FROM users WHERE email = ? AND id != ?', [email, userId]);
            if (existing.length > 0) {
                return res.status(400).json({ success: false, message: 'Email already in use' });
            }
            updates.push('email = ?');
            values.push(email);
        }
        if (phone !== undefined) {
            updates.push('phone = ?');
            values.push(phone);
        }
        if (address !== undefined) {
            updates.push('address = ?');
            values.push(address);
        }
        if (updates.length === 0) {
            return res.status(400).json({ success: false, message: 'No updates provided' });
        }
        values.push(userId);
        await database_1.default.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, values);
        res.json({ success: true, message: 'Profile updated successfully' });
    }
    catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({ success: false, message: 'Failed to update profile' });
    }
});
// ============================================
// CHANGE PASSWORD (Self)
// ============================================
router.put('/change-password', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const { current_password, new_password } = req.body;
        if (!new_password || new_password.length < 6) {
            return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
        }
        // Get current user
        const [users] = await database_1.default.query('SELECT password FROM users WHERE id = ?', [userId]);
        if (users.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        // Verify current password
        const isValid = await bcryptjs_1.default.compare(current_password, users[0].password);
        if (!isValid) {
            return res.status(401).json({ success: false, message: 'Current password is incorrect' });
        }
        // Hash new password
        const hashedPassword = await bcryptjs_1.default.hash(new_password, 10);
        await database_1.default.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, userId]);
        res.json({ success: true, message: 'Password changed successfully' });
    }
    catch (error) {
        console.error('Change password error:', error);
        res.status(500).json({ success: false, message: 'Failed to change password' });
    }
});
exports.default = router;
