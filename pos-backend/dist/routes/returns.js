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
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
router.use(auth_1.authenticate, auth_1.requireCompanyUser);
// Create a return request
router.post('/', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const { transaction_id, items, reason, notes } = req.body;
        if (!transaction_id || !items || items.length === 0) {
            return res.status(400).json({ success: false, message: 'Missing required fields' });
        }
        // Verify transaction belongs to company
        const [transactions] = await pool.query(`SELECT * FROM transactions WHERE id = ? AND company_id = ? AND status = 'completed'`, [transaction_id, company_id]);
        if (transactions.length === 0) {
            return res.status(404).json({ success: false, message: 'Transaction not found or already refunded' });
        }
        const transaction = transactions[0];
        // Begin transaction
        const connection = await pool.getConnection();
        await connection.beginTransaction();
        try {
            // Create return record
            const [returnResult] = await connection.query(`INSERT INTO returns 
         (company_id, transaction_id, reason, notes, total_refund_amount, requested_by, status)
         VALUES (?, ?, ?, ?, ?, ?, 'pending')`, [company_id, transaction_id, reason, notes, 0, req.user.id]);
            const returnId = returnResult.insertId;
            let totalRefundAmount = 0;
            // Process each item
            for (const item of items) {
                const { transaction_item_id, quantity, refund_amount } = item;
                await connection.query(`INSERT INTO return_items 
           (return_id, company_id, transaction_item_id, quantity, refund_amount)
           VALUES (?, ?, ?, ?, ?)`, [returnId, company_id, transaction_item_id, quantity, refund_amount]);
                totalRefundAmount += parseFloat(refund_amount);
            }
            // Update return with total
            await connection.query(`UPDATE returns SET total_refund_amount = ? WHERE id = ?`, [totalRefundAmount, returnId]);
            await connection.commit();
            res.json({ success: true, data: { return_id: returnId, total_refund: totalRefundAmount } });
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
        console.error('Return creation error:', error);
        res.status(500).json({ success: false, message: error.message || 'Failed to create return' });
    }
});
// Get returns
router.get('/', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const { status, page = 1, limit = 20 } = req.query;
        let query = `
      SELECT r.*, t.transaction_number, u.full_name as requested_by_name
      FROM returns r
      JOIN transactions t ON r.transaction_id = t.id
      LEFT JOIN users u ON r.requested_by = u.id
      WHERE r.company_id = ?
    `;
        const params = [company_id];
        if (status) {
            query += ' AND r.status = ?';
            params.push(status);
        }
        query += ' ORDER BY r.created_at DESC';
        if (page && limit) {
            const offset = (parseInt(page) - 1) * parseInt(limit);
            query += ` LIMIT ${limit} OFFSET ${offset}`;
        }
        const [returns] = await pool.query(query, params);
        const [countResult] = await pool.query(`SELECT COUNT(*) as total FROM returns WHERE company_id = ?`, [company_id]);
        res.json({
            success: true,
            data: returns,
            pagination: { page: parseInt(page), limit: parseInt(limit), total: countResult[0].total }
        });
    }
    catch (error) {
        console.error('Get returns error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch returns' });
    }
});
// Get return details
router.get('/:id', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const returnId = parseInt(req.params.id);
        const [returns] = await pool.query(`SELECT r.*, t.transaction_number, t.total_amount as original_total, u.full_name as requested_by_name
       FROM returns r
       JOIN transactions t ON r.transaction_id = t.id
       LEFT JOIN users u ON r.requested_by = u.id
       WHERE r.id = ? AND r.company_id = ?`, [returnId, company_id]);
        if (returns.length === 0) {
            return res.status(404).json({ success: false, message: 'Return not found' });
        }
        const [items] = await pool.query(`SELECT ri.*, ti.product_id, p.name as product_name, p.sku
       FROM return_items ri
       JOIN transaction_items ti ON ri.transaction_item_id = ti.id
       JOIN products p ON ti.product_id = p.id
       WHERE ri.return_id = ?`, [returnId]);
        res.json({ success: true, data: { ...returns[0], items } });
    }
    catch (error) {
        console.error('Get return details error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch return details' });
    }
});
// Approve return and process refund
router.post('/:id/approve', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const returnId = parseInt(req.params.id);
        const { refund_method } = req.body;
        const approvedBy = req.user.id;
        const connection = await pool.getConnection();
        await connection.beginTransaction();
        try {
            // Get return details
            const [returns] = await connection.query(`SELECT * FROM returns WHERE id = ? AND company_id = ? AND status = 'pending'`, [returnId, company_id]);
            if (returns.length === 0) {
                throw new Error('Return not found or already processed');
            }
            const returnData = returns[0];
            // Restore inventory for returned items
            const [items] = await connection.query(`SELECT ri.*, ti.product_id, ti.quantity as original_quantity
         FROM return_items ri
         JOIN transaction_items ti ON ri.transaction_item_id = ti.id
         WHERE ri.return_id = ?`, [returnId]);
            for (const item of items) {
                // Add back to inventory (using original transaction's store warehouse)
                const [warehouse] = await connection.query(`SELECT w.id FROM warehouses w 
           JOIN stores s ON w.store_id = s.id
           JOIN transactions t ON t.store_id = s.id
           WHERE t.id = ? LIMIT 1`, [returnData.transaction_id]);
                if (warehouse.length > 0) {
                    await connection.query(`INSERT INTO inventory (company_id, product_id, warehouse_id, quantity)
             VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE quantity = quantity + ?`, [company_id, item.product_id, warehouse[0].id, item.quantity, item.quantity]);
                }
            }
            // Update return status
            await connection.query(`UPDATE returns SET status = 'approved', approved_by = ?, approved_at = NOW(), refund_method = ? WHERE id = ?`, [approvedBy, refund_method || 'original', returnId]);
            // Update original transaction status if full return
            const [returnItems] = await connection.query(`SELECT COUNT(*) as item_count FROM return_items WHERE return_id = ?`, [returnId]);
            const [originalItems] = await connection.query(`SELECT COUNT(*) as item_count FROM transaction_items WHERE transaction_id = ?`, [returnData.transaction_id]);
            if (returnItems[0].item_count === originalItems[0].item_count) {
                await connection.query(`UPDATE transactions SET status = 'refunded' WHERE id = ?`, [returnData.transaction_id]);
            }
            await connection.commit();
            // Broadcast notification
            const io = (await Promise.resolve().then(() => __importStar(require('../index')))).io;
            io.to(`company-${company_id}`).emit('return-approved', { return_id: returnId });
            res.json({ success: true, message: 'Return approved and inventory restored' });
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
        console.error('Return approval error:', error);
        res.status(500).json({ success: false, message: error.message || 'Failed to approve return' });
    }
});
// Reject return
router.post('/:id/reject', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const returnId = parseInt(req.params.id);
        const { rejection_reason } = req.body;
        await pool.query(`UPDATE returns SET status = 'rejected', rejection_reason = ? WHERE id = ? AND company_id = ?`, [rejection_reason, returnId, company_id]);
        res.json({ success: true, message: 'Return rejected' });
    }
    catch (error) {
        console.error('Return rejection error:', error);
        res.status(500).json({ success: false, message: 'Failed to reject return' });
    }
});
// Get return statistics
router.get('/stats/summary', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const [pending] = await pool.query(`SELECT COUNT(*) as count, COALESCE(SUM(total_refund_amount), 0) as total_amount 
       FROM returns WHERE company_id = ? AND status = 'pending'`, [company_id]);
        const [approved] = await pool.query(`SELECT COUNT(*) as count, COALESCE(SUM(total_refund_amount), 0) as total_amount 
       FROM returns WHERE company_id = ? AND status = 'approved'`, [company_id]);
        const [returnRate] = await pool.query(`SELECT 
        (SELECT COUNT(*) FROM returns WHERE company_id = ? AND status = 'approved') as total_returns,
        (SELECT COUNT(*) FROM transactions WHERE company_id = ? AND status = 'completed') as total_transactions`, [company_id, company_id]);
        res.json({
            success: true,
            data: {
                pending: { count: pending[0].count, total_amount: parseFloat(pending[0].total_amount) },
                approved: { count: approved[0].count, total_amount: parseFloat(approved[0].total_amount) },
                return_rate: returnRate[0].total_transactions > 0
                    ? (returnRate[0].total_returns / returnRate[0].total_transactions * 100).toFixed(2)
                    : 0
            }
        });
    }
    catch (error) {
        console.error('Return stats error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch return stats' });
    }
});
exports.default = router;
