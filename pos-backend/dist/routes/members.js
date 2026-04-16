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
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const database_1 = __importDefault(require("../config/database"));
const router = (0, express_1.Router)();
// Helper function to get tier thresholds from settings
async function getTierThresholds(company_id) {
    try {
        const [rows] = await database_1.default.query('SELECT setting_key, setting_value FROM settings WHERE company_id = ? AND setting_key IN (?, ?, ?, ?)', [company_id, 'tier_silver', 'tier_gold', 'tier_platinum']);
        const thresholds = { bronze: 0, silver: 1000, gold: 5000, platinum: 10000 };
        for (const row of rows) {
            const val = parseInt(row.setting_value);
            if (!isNaN(val)) {
                if (row.setting_key === 'tier_silver')
                    thresholds.silver = val;
                else if (row.setting_key === 'tier_gold')
                    thresholds.gold = val;
                else if (row.setting_key === 'tier_platinum')
                    thresholds.platinum = val;
            }
        }
        return thresholds;
    }
    catch (error) {
        console.error('Error getting tier thresholds:', error);
    }
    return { bronze: 0, silver: 1000, gold: 5000, platinum: 10000 };
}
// Helper function to determine tier based on points and thresholds
function determineTier(points, thresholds) {
    if (points >= thresholds.platinum)
        return 'platinum';
    if (points >= thresholds.gold)
        return 'gold';
    if (points >= thresholds.silver)
        return 'silver';
    return 'bronze';
}
// Get all members (company users only)
router.get('/', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const { page = 1, limit = 20, tier, search } = req.query;
        const offset = (Number(page) - 1) * Number(limit);
        let query = `
      SELECT m.*, 
        COUNT(DISTINCT t.id) as total_transactions,
        COALESCE(SUM(t.total_amount), 0) as total_spent,
        COALESCE(SUM(t.points_earned), 0) as total_points
      FROM members m
      LEFT JOIN transactions t ON t.member_id = m.id AND t.status = 'completed'
      WHERE m.company_id = ?
    `;
        const params = [company_id];
        if (tier && tier !== 'all') {
            query += ' AND m.tier = ?';
            params.push(tier);
        }
        if (search) {
            query += ' AND (m.full_name LIKE ? OR m.phone LIKE ? OR m.email LIKE ? OR m.member_number LIKE ?)';
            params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
        }
        query += ' GROUP BY m.id ORDER BY m.created_at DESC LIMIT ? OFFSET ?';
        params.push(Number(limit), offset);
        const [members] = await pool.query(query, params);
        // Get total count
        let countQuery = 'SELECT COUNT(*) as total FROM members WHERE company_id = ?';
        const countParams = [company_id];
        if (tier && tier !== 'all') {
            countQuery += ' AND tier = ?';
            countParams.push(tier);
        }
        if (search) {
            countQuery += ' AND (full_name LIKE ? OR phone LIKE ? OR email LIKE ? OR member_number LIKE ?)';
            countParams.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
        }
        const [countResult] = await pool.query(countQuery, countParams);
        // Get vouchers for each member
        for (const member of members) {
            const [vouchers] = await pool.query('SELECT * FROM vouchers WHERE member_id = ? ORDER BY created_at DESC', [member.id]);
            member.vouchers = vouchers;
        }
        res.json({
            success: true,
            data: members,
            pagination: {
                page: Number(page),
                limit: Number(limit),
                total: countResult[0].total,
                totalPages: Math.ceil(countResult[0].total / Number(limit))
            }
        });
    }
    catch (error) {
        console.error('Get members error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch members' });
    }
});
// Get single member with details
router.get('/:id', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const memberId = req.params.id;
        const [members] = await pool.query(`SELECT m.*, 
        COUNT(DISTINCT t.id) as total_transactions,
        COALESCE(SUM(t.total_amount), 0) as total_spent
      FROM members m
      LEFT JOIN transactions t ON t.member_id = m.id AND t.status = 'completed'
      WHERE m.id = ? AND m.company_id = ?
      GROUP BY m.id`, [memberId, company_id]);
        if (members.length === 0) {
            return res.status(404).json({ success: false, message: 'Member not found' });
        }
        const member = members[0];
        // Get vouchers
        const [vouchers] = await pool.query('SELECT * FROM vouchers WHERE member_id = ? ORDER BY created_at DESC', [memberId]);
        // Get recent transactions
        const [transactions] = await pool.query(`SELECT id, transaction_number as invoice, created_at as date, total_amount as total, 
        points_earned, items_count 
      FROM transactions 
      WHERE member_id = ? AND company_id = ? AND status = 'completed'
      ORDER BY created_at DESC LIMIT 50`, [memberId, company_id]);
        // Get point history
        const [pointHistory] = await pool.query(`SELECT id, created_at as date, type, points, description, reference
      FROM point_history
      WHERE member_id = ? AND company_id = ?
      ORDER BY created_at DESC LIMIT 100`, [memberId, company_id]);
        res.json({
            success: true,
            data: {
                ...member,
                vouchers,
                transactions,
                point_history: pointHistory
            }
        });
    }
    catch (error) {
        console.error('Get member error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch member' });
    }
});
// Create member
router.post('/', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const { full_name, phone, email, address, city } = req.body;
        if (!full_name || !phone) {
            return res.status(400).json({ success: false, message: 'Full name and phone are required' });
        }
        // Generate member number
        const [countResult] = await pool.query('SELECT COUNT(*) as count FROM members WHERE company_id = ?', [company_id]);
        const memberNumber = `MEM${String(countResult[0].count + 1).padStart(4, '0')}`;
        const [result] = await pool.query(`INSERT INTO members (company_id, member_number, full_name, phone, email, address, city, tier, points) 
       VALUES (?, ?, ?, ?, ?, ?, ?, 'bronze', 0)`, [company_id, memberNumber, full_name, phone, email || null, address || null, city || null]);
        res.status(201).json({
            success: true,
            data: { id: result.insertId, member_number: memberNumber, full_name, phone }
        });
    }
    catch (error) {
        console.error('Create member error:', error);
        res.status(500).json({ success: false, message: 'Failed to create member' });
    }
});
// Quick add member from POS (simplified version)
router.post('/quick-add', auth_1.authenticate, async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const { full_name, phone } = req.body;
        if (!full_name || !phone) {
            return res.status(400).json({ success: false, message: 'Nama dan nomor telepon wajib diisi' });
        }
        // Check if phone already exists
        const [existing] = await pool.query('SELECT id, full_name FROM members WHERE company_id = ? AND phone = ?', [company_id, phone]);
        if (existing.length > 0) {
            return res.status(200).json({
                success: true,
                message: 'Member sudah terdaftar',
                data: existing[0],
                is_existing: true
            });
        }
        // Generate member number
        const [countResult] = await pool.query('SELECT COUNT(*) as count FROM members WHERE company_id = ?', [company_id]);
        const memberNumber = `MEM${String(countResult[0].count + 1).padStart(4, '0')}`;
        const [result] = await pool.query(`INSERT INTO members (company_id, member_number, full_name, phone, tier, points) 
       VALUES (?, ?, ?, ?, 'bronze', 0)`, [company_id, memberNumber, full_name, phone]);
        res.status(201).json({
            success: true,
            message: 'Member baru berhasil ditambahkan',
            data: { id: result.insertId, member_number: memberNumber, full_name, phone },
            is_existing: false
        });
    }
    catch (error) {
        console.error('Quick add member error:', error);
        res.status(500).json({ success: false, message: 'Gagal menambahkan member' });
    }
});
// Update member
router.put('/:id', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const memberId = req.params.id;
        const { full_name, phone, email, address, city, tier, points } = req.body;
        const [result] = await pool.query(`UPDATE members SET full_name = COALESCE(?, full_name), phone = COALESCE(?, phone),
        email = COALESCE(?, email), address = COALESCE(?, address), city = COALESCE(?, city),
        tier = COALESCE(?, tier), points = COALESCE(?, points)
      WHERE id = ? AND company_id = ?`, [full_name, phone, email, address, city, tier, points, memberId, company_id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, message: 'Member not found' });
        }
        res.json({ success: true, message: 'Member updated successfully' });
    }
    catch (error) {
        console.error('Update member error:', error);
        res.status(500).json({ success: false, message: 'Failed to update member' });
    }
});
// Delete member
router.delete('/:id', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const memberId = req.params.id;
        const [result] = await pool.query('DELETE FROM members WHERE id = ? AND company_id = ?', [memberId, company_id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, message: 'Member not found' });
        }
        res.json({ success: true, message: 'Member deleted successfully' });
    }
    catch (error) {
        console.error('Delete member error:', error);
        res.status(500).json({ success: false, message: 'Failed to delete member' });
    }
});
// Issue voucher to member
router.post('/:id/vouchers', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const memberId = req.params.id;
        const { name, code, discount, discount_type, expiry_date } = req.body;
        if (!name || !code || !discount) {
            return res.status(400).json({ success: false, message: 'Name, code, and discount are required' });
        }
        await pool.query(`INSERT INTO vouchers (company_id, member_id, name, code, discount, discount_type, expiry_date)
       VALUES (?, ?, ?, ?, ?, ?, ?)`, [company_id, memberId, name, code, discount, discount_type || 'percentage', expiry_date]);
        res.status(201).json({ success: true, message: 'Voucher issued successfully' });
    }
    catch (error) {
        console.error('Issue voucher error:', error);
        res.status(500).json({ success: false, message: 'Failed to issue voucher' });
    }
});
// Add points to member
router.post('/:id/points', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const memberId = req.params.id;
        const { points, type, description, reference } = req.body;
        if (!points || !type) {
            return res.status(400).json({ success: false, message: 'Points and type are required' });
        }
        // Start transaction
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            // Add point history
            await connection.query(`INSERT INTO point_history (company_id, member_id, type, points, description, reference)
         VALUES (?, ?, ?, ?, ?, ?)`, [company_id, memberId, type, points, description || '', reference || '']);
            // Update member points
            await connection.query('UPDATE members SET points = points + ? WHERE id = ? AND company_id = ?', [points, memberId, company_id]);
            // Tier auto-upgrade check
            const [members] = await connection.query('SELECT points FROM members WHERE id = ? AND company_id = ?', [memberId, company_id]);
            const currentPoints = members[0].points;
            const thresholds = await getTierThresholds(company_id);
            const newTier = determineTier(currentPoints, thresholds);
            if (newTier !== 'bronze') {
                await connection.query('UPDATE members SET tier = ? WHERE id = ? AND company_id = ? AND (tier IS NULL OR tier != ?)', [newTier, memberId, company_id, newTier]);
            }
            await connection.commit();
            res.json({ success: true, message: 'Points added successfully', data: { new_points: currentPoints, new_tier: newTier || 'unchanged' } });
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
        console.error('Add points error:', error);
        res.status(500).json({ success: false, message: 'Failed to add points' });
    }
});
// Redeem points for discount
router.post('/:id/redeem-points', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    const connection = await (await Promise.resolve().then(() => __importStar(require('../config/database')))).default.getConnection();
    try {
        await connection.beginTransaction();
        const company_id = req.user.company_id;
        const memberId = req.params.id;
        const { points_to_redeem } = req.body;
        if (!points_to_redeem || points_to_redeem <= 0) {
            return res.status(400).json({ success: false, message: 'Points to redeem must be greater than 0' });
        }
        // Get member
        const [members] = await connection.query('SELECT * FROM members WHERE id = ? AND company_id = ?', [memberId, company_id]);
        if (members.length === 0) {
            await connection.rollback();
            return res.status(404).json({ success: false, message: 'Member not found' });
        }
        const member = members[0];
        if (member.points < points_to_redeem) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: `Insufficient points. Available: ${member.points}, Requested: ${points_to_redeem}`
            });
        }
        // Calculate discount: 1 point = Rp 1 (configurable)
        const POINT_VALUE = 1; // Rp 1 per point
        const discount_amount = points_to_redeem * POINT_VALUE;
        // Deduct points
        await connection.query('UPDATE members SET points = points - ? WHERE id = ? AND company_id = ?', [points_to_redeem, memberId, company_id]);
        // Record in point history
        await connection.query(`INSERT INTO point_history (company_id, member_id, type, points, description, reference)
       VALUES (?, ?, 'redeemed', ?, 'Redeemed for discount', ?)`, [company_id, memberId, -points_to_redeem, `REDEEM-${Date.now()}`]);
        // Create voucher
        const voucherCode = `VP${Date.now().toString().slice(-8)}`;
        await connection.query(`INSERT INTO vouchers (company_id, member_id, name, code, discount, discount_type, expiry_date)
       VALUES (?, ?, ?, ?, ?, 'fixed', DATE_ADD(CURDATE(), INTERVAL 30 DAY))`, [company_id, memberId, `Voucher ${points_to_redeem} Points`, voucherCode, discount_amount]);
        await connection.commit();
        res.json({
            success: true,
            data: {
                points_redeemed: points_to_redeem,
                discount_amount,
                voucher_code: voucherCode,
                remaining_points: member.points - points_to_redeem
            },
            message: 'Points redeemed successfully'
        });
    }
    catch (error) {
        await connection.rollback();
        console.error('Redeem points error:', error);
        res.status(500).json({ success: false, message: 'Failed to redeem points' });
    }
    finally {
        connection.release();
    }
});
// Tier upgrade endpoint (manual trigger)
router.post('/:id/check-tier-upgrade', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const memberId = req.params.id;
        const [members] = await pool.query('SELECT * FROM members WHERE id = ? AND company_id = ?', [memberId, company_id]);
        if (members.length === 0) {
            return res.status(404).json({ success: false, message: 'Member not found' });
        }
        const member = members[0];
        const currentTier = member.tier;
        const thresholds = await getTierThresholds(company_id);
        const newTier = determineTier(member.points, thresholds);
        // Update if tier changed
        if (newTier !== currentTier) {
            await pool.query('UPDATE members SET tier = ? WHERE id = ? AND company_id = ?', [newTier, memberId, company_id]);
            // Log tier change
            await pool.query(`INSERT INTO point_history (company_id, member_id, type, points, description, reference)
         VALUES (?, ?, 'bonus', 0, 'Tier upgraded from ${currentTier} to ${newTier}', ?)`, [company_id, memberId, `TIER_UPGRADE-${Date.now()}`]);
            res.json({
                success: true,
                data: {
                    previous_tier: currentTier,
                    new_tier: newTier,
                    total_points: member.points
                },
                message: `Tier upgraded from ${currentTier} to ${newTier}!`
            });
        }
        else {
            res.json({
                success: true,
                data: {
                    current_tier: currentTier,
                    total_points: member.points
                },
                message: 'No tier upgrade needed'
            });
        }
    }
    catch (error) {
        console.error('Tier upgrade check error:', error);
        res.status(500).json({ success: false, message: 'Failed to check tier upgrade' });
    }
});
// Get point balance and tier info
router.get('/:id/points-balance', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const memberId = req.params.id;
        const [members] = await pool.query('SELECT points, tier FROM members WHERE id = ? AND company_id = ?', [memberId, company_id]);
        if (members.length === 0) {
            return res.status(404).json({ success: false, message: 'Member not found' });
        }
        const member = members[0];
        const thresholds = await getTierThresholds(company_id);
        // Points needed for next tier
        let nextTier = null;
        let pointsNeeded = 0;
        if (member.points < thresholds.silver) {
            nextTier = 'silver';
            pointsNeeded = thresholds.silver - member.points;
        }
        else if (member.points < thresholds.gold) {
            nextTier = 'gold';
            pointsNeeded = thresholds.gold - member.points;
        }
        else if (member.points < thresholds.platinum) {
            nextTier = 'platinum';
            pointsNeeded = thresholds.platinum - member.points;
        }
        res.json({
            success: true,
            data: {
                current_points: member.points,
                current_tier: member.tier,
                next_tier: nextTier,
                points_to_next_tier: pointsNeeded,
                tier_progress: nextTier ? Math.round((member.points / thresholds[nextTier]) * 100) || 0 : 100
            }
        });
    }
    catch (error) {
        console.error('Get points balance error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch points balance' });
    }
});
exports.default = router;
