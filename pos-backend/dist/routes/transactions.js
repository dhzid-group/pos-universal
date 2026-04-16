"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const database_1 = __importDefault(require("../config/database"));
const auth_1 = require("../middleware/auth");
const events_1 = require("./events");
const router = (0, express_1.Router)();
// Helper function to get point ratio from settings
async function getPointRatio(company_id) {
    try {
        const [rows] = await database_1.default.query('SELECT setting_value FROM settings WHERE company_id = ? AND setting_key = ?', [company_id, 'point_ratio']);
        if (rows.length > 0) {
            return parseFloat(rows[0].setting_value) || 1000;
        }
    }
    catch (error) {
        console.error('Error getting point ratio:', error);
    }
    return 1000;
}
// Helper function to get tier thresholds from settings
async function getTierThresholds(company_id) {
    try {
        const [rows] = await database_1.default.query('SELECT setting_key, setting_value FROM settings WHERE company_id = ? AND setting_key IN (?, ?, ?)', [company_id, 'tier_silver', 'tier_gold', 'tier_platinum']);
        const thresholds = { silver: 1000, gold: 5000, platinum: 10000 };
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
    return { silver: 1000, gold: 5000, platinum: 10000 };
}
// Helper function to determine tier based on points
function determineTier(points, thresholds) {
    if (points >= thresholds.platinum)
        return 'platinum';
    if (points >= thresholds.gold)
        return 'gold';
    if (points >= thresholds.silver)
        return 'silver';
    return 'bronze';
}
// Get all transactions for a company
router.get('/', auth_1.authenticate, async (req, res) => {
    try {
        const { store_id, start_date, end_date, page = 1, limit = 20 } = req.query;
        const company_id = req.user.company_id;
        const pageNum = parseInt(page) || 1;
        const limitNum = parseInt(limit) || 20;
        const offset = (pageNum - 1) * limitNum;
        let query = `
      SELECT t.*, u.full_name as cashier_name, 
             m.full_name as customer_name, 
             s.name as store_name,
             t.member_id,
             m.member_number, m.full_name as member_name, m.tier, m.points as member_points,
             m.phone as member_phone, m.email as member_email
      FROM transactions t
      JOIN users u ON t.cashier_id = u.id
      LEFT JOIN members m ON t.member_id = m.id
      LEFT JOIN stores s ON t.store_id = s.id
      WHERE t.company_id = ?
    `;
        let countQuery = 'SELECT COUNT(*) as total FROM transactions WHERE company_id = ?';
        const params = [company_id];
        const countParams = [company_id];
        if (store_id) {
            query += ' AND t.store_id = ?';
            countQuery += ' AND store_id = ?';
            params.push(store_id);
            countParams.push(store_id);
        }
        if (start_date) {
            query += ' AND DATE(t.created_at) >= ?';
            countQuery += ' AND DATE(created_at) >= ?';
            params.push(start_date);
            countParams.push(start_date);
        }
        if (end_date) {
            query += ' AND DATE(t.created_at) <= ?';
            countQuery += ' AND DATE(created_at) <= ?';
            params.push(end_date);
            countParams.push(end_date);
        }
        query += ' ORDER BY t.created_at DESC LIMIT ? OFFSET ?';
        params.push(limitNum, offset);
        const [transactions] = await database_1.default.query(query, params);
        const [countResult] = await database_1.default.query(countQuery, countParams);
        res.json({
            success: true,
            data: transactions,
            pagination: {
                total: countResult[0].total,
                page: parseInt(page),
                limit: parseInt(limit)
            }
        });
    }
    catch (error) {
        console.error('Get transactions error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch transactions' });
    }
});
// Get single transaction with items
router.get('/:id', auth_1.authenticate, async (req, res) => {
    try {
        const { id } = req.params;
        const company_id = req.user.company_id;
        const [transactions] = await database_1.default.query(`SELECT t.*, u.full_name as cashier_name, 
              m.full_name as customer_name, 
              s.name as store_name,
              t.member_id,
              m.member_number, m.full_name as member_name, m.tier, m.points as member_points,
              m.phone as member_phone, m.email as member_email
       FROM transactions t
       JOIN users u ON t.cashier_id = u.id
       LEFT JOIN members m ON t.member_id = m.id
       LEFT JOIN stores s ON t.store_id = s.id
       WHERE t.id = ? AND t.company_id = ?`, [id, company_id]);
        if (transactions.length === 0) {
            return res.status(404).json({ success: false, message: 'Transaction not found' });
        }
        const [items] = await database_1.default.query(`SELECT ti.*, p.name as product_name, p.sku
       FROM transaction_items ti
       JOIN products p ON ti.product_id = p.id
       WHERE ti.transaction_id = ?`, [id]);
        res.json({
            success: true,
            data: { ...transactions[0], items }
        });
    }
    catch (error) {
        console.error('Get transaction error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch transaction' });
    }
});
// Create transaction
router.post('/', auth_1.authenticate, async (req, res) => {
    const connection = await database_1.default.getConnection();
    try {
        await connection.beginTransaction();
        const { store_id, customer_id, member_id, items, payment_method, payment_amount, discount_amount = 0, tax_amount = 0, notes, split_payments } = req.body;
        const company_id = req.user.company_id;
        const cashier_id = req.user.id;
        // Generate transaction number
        const date = new Date();
        const transactionNumber = `TRX${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}${String(date.getHours()).padStart(2, '0')}${String(date.getMinutes()).padStart(2, '0')}${String(date.getSeconds()).padStart(2, '0')}`;
        // Calculate totals
        let subtotal = 0;
        for (const item of items) {
            subtotal += item.quantity * item.unit_price;
        }
        const totalAmount = subtotal - discount_amount + tax_amount;
        const changeAmount = payment_amount - totalAmount;
        // Insert transaction
        const [result] = await connection.query(`INSERT INTO transactions (company_id, store_id, transaction_number, customer_id, cashier_id, subtotal, discount_amount, tax_amount, total_amount, payment_method, payment_amount, change_amount, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [company_id, store_id, transactionNumber, customer_id || null, cashier_id, subtotal, discount_amount, tax_amount, totalAmount, payment_method, payment_amount, changeAmount, notes]);
        const transactionId = result.insertId;
        // Emit WebSocket event
        (0, events_1.emitToCompany)(company_id, 'new-transaction', {
            id: transactionId,
            transactionNumber,
            totalAmount,
            cashier_id: cashier_id,
            timestamp: new Date().toISOString()
        });
        // Insert transaction items and update inventory
        for (const item of items) {
            await connection.query(`INSERT INTO transaction_items (company_id, transaction_id, product_id, quantity, unit_price, discount_amount, subtotal)
         VALUES (?, ?, ?, ?, ?, ?, ?)`, [company_id, transactionId, item.product_id, item.quantity, item.unit_price, item.discount_amount || 0, item.quantity * item.unit_price - (item.discount_amount || 0)]);
            // Update inventory
            await connection.query(`UPDATE inventory SET quantity = quantity - ? WHERE company_id = ? AND product_id = ?`, [item.quantity, company_id, item.product_id]);
            // Record inventory movement
            await connection.query(`INSERT INTO inventory_movements (company_id, product_id, quantity, movement_type, reference_type, reference_id, created_by)
         VALUES (?, ?, ?, 'out', 'transaction', ?, ?)`, [company_id, item.product_id, item.quantity, transactionId, cashier_id]);
        }
        // Update customer stats if customer exists
        if (customer_id) {
            await connection.query(`UPDATE customers SET total_transactions = total_transactions + 1, total_spent = total_spent + ? WHERE id = ?`, [totalAmount, customer_id]);
        }
        // Update member points (using configurable point ratio from settings)
        if (member_id) {
            const pointRatio = await getPointRatio(company_id);
            const POINTS_EARNED = Math.floor(totalAmount / pointRatio);
            const thresholds = await getTierThresholds(company_id);
            if (POINTS_EARNED > 0) {
                // Update transaction with member_id
                await connection.query('UPDATE transactions SET member_id = ? WHERE id = ?', [member_id, transactionId]);
                // Record point history
                await connection.query(`INSERT INTO point_history (company_id, member_id, type, points, description, reference)
           VALUES (?, ?, 'earned', ?, 'Points earned from purchase', ?)`, [company_id, member_id, POINTS_EARNED, transactionNumber]);
                // Update member points
                await connection.query('UPDATE members SET points = points + ?, is_active = TRUE WHERE id = ? AND company_id = ?', [POINTS_EARNED, member_id, company_id]);
                // Check tier upgrade
                const [members] = await connection.query('SELECT points FROM members WHERE id = ? AND company_id = ?', [member_id, company_id]);
                if (members.length > 0) {
                    const currentPoints = members[0].points;
                    const newTier = determineTier(currentPoints, thresholds);
                    if (newTier !== 'bronze') {
                        await connection.query('UPDATE members SET tier = ? WHERE id = ? AND company_id = ? AND (tier IS NULL OR tier != ?)', [newTier, member_id, company_id, newTier]);
                    }
                }
            }
        }
        // Handle split payments
        if (split_payments && Array.isArray(split_payments) && split_payments.length > 0) {
            for (const sp of split_payments) {
                await connection.query(`INSERT INTO split_payments (company_id, transaction_id, payment_method, amount, reference_number)
           VALUES (?, ?, ?, ?, ?)`, [company_id, transactionId, sp.method || sp.payment_method, sp.amount, sp.reference_number || null]);
            }
        }
        await connection.commit();
        // Broadcast via WebSocket (if implemented)
        // io.emit('new-transaction', { company_id, transaction: { id: transactionId, totalAmount } });
        res.status(201).json({
            success: true,
            message: 'Transaction completed',
            data: { id: transactionId, transaction_number: transactionNumber, total_amount: totalAmount, change_amount: changeAmount }
        });
    }
    catch (error) {
        await connection.rollback();
        console.error('Create transaction error:', error);
        res.status(500).json({ success: false, message: 'Failed to process transaction' });
    }
    finally {
        connection.release();
    }
});
// Cancel transaction
router.put('/:id/cancel', auth_1.authenticate, async (req, res) => {
    const connection = await database_1.default.getConnection();
    try {
        await connection.beginTransaction();
        const { id } = req.params;
        const company_id = req.user.company_id;
        const [transactions] = await connection.query('SELECT * FROM transactions WHERE id = ? AND company_id = ? AND status = "completed"', [id, company_id]);
        if (transactions.length === 0) {
            await connection.rollback();
            return res.status(404).json({ success: false, message: 'Transaction not found or already cancelled' });
        }
        // Get items to restore inventory
        const [items] = await connection.query('SELECT * FROM transaction_items WHERE transaction_id = ?', [id]);
        // Update transaction status
        await connection.query('UPDATE transactions SET status = "cancelled" WHERE id = ?', [id]);
        // Restore inventory
        for (const item of items) {
            await connection.query('UPDATE inventory SET quantity = quantity + ? WHERE company_id = ? AND product_id = ?', [item.quantity, company_id, item.product_id]);
            await connection.query(`INSERT INTO inventory_movements (company_id, product_id, quantity, movement_type, reference_type, reference_id, created_by)
         VALUES (?, ?, ?, 'in', 'transaction_cancel', ?, ?)`, [company_id, item.product_id, item.quantity, id, req.user.id]);
        }
        await connection.commit();
        res.json({ success: true, message: 'Transaction cancelled' });
    }
    catch (error) {
        await connection.rollback();
        console.error('Cancel transaction error:', error);
        res.status(500).json({ success: false, message: 'Failed to cancel transaction' });
    }
    finally {
        connection.release();
    }
});
exports.default = router;
