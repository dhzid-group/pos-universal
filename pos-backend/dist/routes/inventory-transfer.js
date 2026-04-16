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
// Create transfer request
router.post('/', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const { from_warehouse_id, to_warehouse_id, items, notes, transfer_date } = req.body;
        if (!from_warehouse_id || !to_warehouse_id || !items || items.length === 0) {
            return res.status(400).json({ success: false, message: 'Missing required fields' });
        }
        const transferDate = transfer_date || new Date().toISOString().split('T')[0];
        const created_by = req.user.id;
        // Start transaction
        const connection = await pool.getConnection();
        await connection.beginTransaction();
        try {
            // Create transfer record
            const [transferResult] = await connection.query(`INSERT INTO inventory_transfers 
         (company_id, from_warehouse_id, to_warehouse_id, transfer_date, notes, created_by, status)
         VALUES (?, ?, ?, ?, ?, ?, 'pending')`, [company_id, from_warehouse_id, to_warehouse_id, transferDate, notes, created_by]);
            const transfer_id = transferResult.insertId;
            // Process each item
            for (const item of items) {
                const { product_id, quantity } = item;
                // Check stock availability
                const [stock] = await connection.query(`SELECT quantity FROM inventory WHERE company_id = ? AND product_id = ? AND warehouse_id = ?`, [company_id, product_id, from_warehouse_id]);
                if (stock.length === 0 || stock[0].quantity < quantity) {
                    throw new Error(`Insufficient stock for product ${product_id}`);
                }
                // Create transfer item
                await connection.query(`INSERT INTO inventory_transfer_items 
           (transfer_id, company_id, product_id, quantity, status)
           VALUES (?, ?, ?, ?, 'pending')`, [transfer_id, company_id, product_id, quantity]);
            }
            await connection.commit();
            // Broadcast notification via WebSocket
            const io = (await Promise.resolve().then(() => __importStar(require('../index')))).io;
            io.to(`company-${company_id}`).emit('transfer-created', { transfer_id });
            res.json({ success: true, data: { transfer_id }, message: 'Transfer request created' });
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
        console.error('Transfer creation error:', error);
        res.status(500).json({ success: false, message: error.message || 'Failed to create transfer' });
    }
});
// Get all transfers
router.get('/', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const { status, from_warehouse_id, to_warehouse_id, page = 1, limit = 20 } = req.query;
        let query = `
      SELECT it.*, 
        fw.name as from_warehouse_name,
        tw.name as to_warehouse_name,
        u.full_name as created_by_name
      FROM inventory_transfers it
      LEFT JOIN warehouses fw ON it.from_warehouse_id = fw.id
      LEFT JOIN warehouses tw ON it.to_warehouse_id = tw.id
      LEFT JOIN users u ON it.created_by = u.id
      WHERE it.company_id = ?
    `;
        const params = [company_id];
        if (status) {
            query += ' AND it.status = ?';
            params.push(status);
        }
        if (from_warehouse_id) {
            query += ' AND it.from_warehouse_id = ?';
            params.push(from_warehouse_id);
        }
        if (to_warehouse_id) {
            query += ' AND it.to_warehouse_id = ?';
            params.push(to_warehouse_id);
        }
        query += ' ORDER BY it.created_at DESC';
        if (page && limit) {
            const offset = (parseInt(page) - 1) * parseInt(limit);
            query += ` LIMIT ${limit} OFFSET ${offset}`;
        }
        const [transfers] = await pool.query(query, params);
        // Get count
        const [countResult] = await pool.query(`SELECT COUNT(*) as total FROM inventory_transfers WHERE company_id = ?`, [company_id]);
        res.json({
            success: true,
            data: transfers,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: countResult[0].total
            }
        });
    }
    catch (error) {
        console.error('Get transfers error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch transfers' });
    }
});
// Get transfer details
router.get('/:id', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const transferId = parseInt(req.params.id);
        const [transfers] = await pool.query(`SELECT it.*, 
        fw.name as from_warehouse_name,
        tw.name as to_warehouse_name,
        u.full_name as created_by_name
       FROM inventory_transfers it
       LEFT JOIN warehouses fw ON it.from_warehouse_id = fw.id
       LEFT JOIN warehouses tw ON it.to_warehouse_id = tw.id
       LEFT JOIN users u ON it.created_by = u.id
       WHERE it.id = ? AND it.company_id = ?`, [transferId, company_id]);
        if (transfers.length === 0) {
            return res.status(404).json({ success: false, message: 'Transfer not found' });
        }
        const [items] = await pool.query(`SELECT iti.*, p.name as product_name, p.sku
       FROM inventory_transfer_items iti
       JOIN products p ON iti.product_id = p.id
       WHERE iti.transfer_id = ?`, [transferId]);
        res.json({
            success: true,
            data: { ...transfers[0], items }
        });
    }
    catch (error) {
        console.error('Get transfer details error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch transfer details' });
    }
});
// Approve and process transfer
router.post('/:id/approve', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const transferId = parseInt(req.params.id);
        const approved_by = req.user.id;
        const connection = await pool.getConnection();
        await connection.beginTransaction();
        try {
            // Check transfer exists and is pending
            const [transfers] = await connection.query(`SELECT * FROM inventory_transfers WHERE id = ? AND company_id = ? AND status = 'pending'`, [transferId, company_id]);
            if (transfers.length === 0) {
                throw new Error('Transfer not found or already processed');
            }
            const transfer = transfers[0];
            const { from_warehouse_id, to_warehouse_id } = transfer;
            // Get transfer items
            const [items] = await connection.query(`SELECT * FROM inventory_transfer_items WHERE transfer_id = ?`, [transferId]);
            // Process each item
            for (const item of items) {
                // Deduct from source warehouse
                await connection.query(`UPDATE inventory SET quantity = quantity - ? 
           WHERE company_id = ? AND product_id = ? AND warehouse_id = ?`, [item.quantity, company_id, item.product_id, from_warehouse_id]);
                // Add to destination warehouse
                await connection.query(`INSERT INTO inventory (company_id, product_id, warehouse_id, quantity)
           VALUES (?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE quantity = quantity + ?`, [company_id, item.product_id, to_warehouse_id, item.quantity, item.quantity]);
                // Create inventory movement record
                await connection.query(`INSERT INTO inventory_movements 
           (company_id, product_id, from_warehouse_id, to_warehouse_id, quantity, movement_type, reference_type, reference_id, notes, created_by)
           VALUES (?, ?, ?, ?, ?, 'transfer', 'transfer', ?, ?, ?)`, [company_id, item.product_id, from_warehouse_id, to_warehouse_id, item.quantity, transferId, `Transfer #${transferId}`, approved_by]);
                // Update transfer item status
                await connection.query(`UPDATE inventory_transfer_items SET status = 'completed' WHERE id = ?`, [item.id]);
            }
            // Update transfer status
            await connection.query(`UPDATE inventory_transfers SET status = 'completed', approved_by = ?, completed_at = NOW() WHERE id = ?`, [approved_by, transferId]);
            await connection.commit();
            // Broadcast notification
            const io = (await Promise.resolve().then(() => __importStar(require('../index')))).io;
            io.to(`company-${company_id}`).emit('transfer-completed', { transfer_id: transferId });
            res.json({ success: true, message: 'Transfer approved and processed' });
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
        console.error('Transfer approval error:', error);
        res.status(500).json({ success: false, message: error.message || 'Failed to approve transfer' });
    }
});
// Reject transfer
router.post('/:id/reject', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const transferId = parseInt(req.params.id);
        const { rejection_reason } = req.body;
        await pool.query(`UPDATE inventory_transfers SET status = 'rejected', rejection_reason = ? WHERE id = ? AND company_id = ?`, [rejection_reason, transferId, company_id]);
        res.json({ success: true, message: 'Transfer rejected' });
    }
    catch (error) {
        console.error('Transfer rejection error:', error);
        res.status(500).json({ success: false, message: 'Failed to reject transfer' });
    }
});
// Get transfer statistics
router.get('/stats/summary', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const [pending] = await pool.query(`SELECT COUNT(*) as count FROM inventory_transfers WHERE company_id = ? AND status = 'pending'`, [company_id]);
        const [completed] = await pool.query(`SELECT COUNT(*) as count FROM inventory_transfers WHERE company_id = ? AND status = 'completed'`, [company_id]);
        const [rejected] = await pool.query(`SELECT COUNT(*) as count FROM inventory_transfers WHERE company_id = ? AND status = 'rejected'`, [company_id]);
        const [recentTransfers] = await pool.query(`SELECT it.*, fw.name as from_warehouse_name, tw.name as to_warehouse_name
       FROM inventory_transfers it
       LEFT JOIN warehouses fw ON it.from_warehouse_id = fw.id
       LEFT JOIN warehouses tw ON it.to_warehouse_id = tw.id
       WHERE it.company_id = ?
       ORDER BY it.created_at DESC
       LIMIT 5`, [company_id]);
        res.json({
            success: true,
            data: {
                pending: pending[0].count,
                completed: completed[0].count,
                rejected: rejected[0].count,
                recent_transfers: recentTransfers
            }
        });
    }
    catch (error) {
        console.error('Transfer stats error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch transfer stats' });
    }
});
exports.default = router;
