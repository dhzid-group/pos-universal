"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const database_1 = __importDefault(require("../config/database"));
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
// Get all warehouses
router.get('/', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const company_id = req.user.company_id;
        const [warehouses] = await database_1.default.query(`SELECT w.*, s.name as store_name,
              (SELECT COUNT(DISTINCT i.product_id) FROM inventory i WHERE i.warehouse_id = w.id) as product_count,
              (SELECT COALESCE(SUM(i.quantity), 0) FROM inventory i WHERE i.warehouse_id = w.id) as total_quantity
       FROM warehouses w
       LEFT JOIN stores s ON w.store_id = s.id
       WHERE w.company_id = ? AND w.is_active = TRUE
       ORDER BY w.name`, [company_id]);
        res.json({ success: true, data: warehouses });
    }
    catch (error) {
        console.error('Get warehouses error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch warehouses' });
    }
});
// Create warehouse
router.post('/', auth_1.authenticate, auth_1.requireWarehouseStaff, async (req, res) => {
    try {
        const { name, location, store_id } = req.body;
        const company_id = req.user.company_id;
        const [result] = await database_1.default.query('INSERT INTO warehouses (company_id, store_id, name, location, is_active) VALUES (?, ?, ?, ?, TRUE)', [company_id, store_id || null, name, location || null]);
        res.status(201).json({ success: true, id: result.insertId, message: 'Warehouse created' });
    }
    catch (error) {
        console.error('Create warehouse error:', error);
        res.status(500).json({ success: false, message: 'Failed to create warehouse' });
    }
});
// Update warehouse
router.put('/:id', auth_1.authenticate, auth_1.requireWarehouseStaff, async (req, res) => {
    try {
        const { id } = req.params;
        const { name, location, store_id, is_active } = req.body;
        const company_id = req.user.company_id;
        await database_1.default.query('UPDATE warehouses SET name = ?, location = ?, store_id = ?, is_active = ? WHERE id = ? AND company_id = ?', [name, location, store_id, is_active !== undefined ? is_active : true, id, company_id]);
        res.json({ success: true, message: 'Warehouse updated' });
    }
    catch (error) {
        console.error('Update warehouse error:', error);
        res.status(500).json({ success: false, message: 'Failed to update warehouse' });
    }
});
// Delete warehouse
router.delete('/:id', auth_1.authenticate, auth_1.requireWarehouseStaff, async (req, res) => {
    try {
        const { id } = req.params;
        const company_id = req.user.company_id;
        // Check if warehouse has inventory
        const [inv] = await database_1.default.query('SELECT COUNT(*) as count FROM inventory WHERE warehouse_id = ?', [id]);
        if (inv[0].count > 0) {
            return res.status(400).json({ success: false, message: 'Cannot delete warehouse with inventory. Transfer or remove inventory first.' });
        }
        await database_1.default.query('DELETE FROM warehouses WHERE id = ? AND company_id = ?', [id, company_id]);
        res.json({ success: true, message: 'Warehouse deleted' });
    }
    catch (error) {
        console.error('Delete warehouse error:', error);
        res.status(500).json({ success: false, message: 'Failed to delete warehouse' });
    }
});
// Transfer inventory between warehouses
router.post('/transfer', auth_1.authenticate, auth_1.requireWarehouseStaff, async (req, res) => {
    const connection = await database_1.default.getConnection();
    try {
        await connection.beginTransaction();
        const { product_id, from_warehouse_id, to_warehouse_id, quantity, notes } = req.body;
        const company_id = req.user.company_id;
        // Validate
        if (!product_id || !from_warehouse_id || !to_warehouse_id || !quantity || quantity <= 0) {
            await connection.rollback();
            return res.status(400).json({ success: false, message: 'Invalid transfer data' });
        }
        if (from_warehouse_id === to_warehouse_id) {
            await connection.rollback();
            return res.status(400).json({ success: false, message: 'Source and destination warehouses cannot be the same' });
        }
        // Check source inventory
        const [sourceInv] = await connection.query('SELECT * FROM inventory WHERE warehouse_id = ? AND product_id = ? AND company_id = ? FOR UPDATE', [from_warehouse_id, product_id, company_id]);
        if (sourceInv.length === 0 || sourceInv[0].quantity < quantity) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: `Insufficient stock. Available: ${sourceInv[0]?.quantity || 0}, Requested: ${quantity}`
            });
        }
        // Deduct from source
        await connection.query('UPDATE inventory SET quantity = quantity - ? WHERE id = ?', [quantity, sourceInv[0].id]);
        // Add to destination
        const [destInv] = await connection.query('SELECT id FROM inventory WHERE warehouse_id = ? AND product_id = ? AND company_id = ? FOR UPDATE', [to_warehouse_id, product_id, company_id]);
        if (destInv.length > 0) {
            await connection.query('UPDATE inventory SET quantity = quantity + ? WHERE id = ?', [quantity, destInv[0].id]);
        }
        else {
            await connection.query('INSERT INTO inventory (company_id, product_id, warehouse_id, quantity) VALUES (?, ?, ?, ?)', [company_id, product_id, to_warehouse_id, quantity]);
        }
        // Record movement
        await connection.query(`INSERT INTO inventory_movements (company_id, product_id, from_warehouse_id, to_warehouse_id, quantity, movement_type, notes, created_by)
       VALUES (?, ?, ?, ?, ?, 'transfer', ?, ?)`, [company_id, product_id, from_warehouse_id, to_warehouse_id, quantity, notes || null, req.user.id]);
        await connection.commit();
        res.json({ success: true, message: `Transferred ${quantity} units successfully` });
    }
    catch (error) {
        await connection.rollback();
        console.error('Transfer inventory error:', error);
        res.status(500).json({ success: false, message: error.message || 'Failed to transfer inventory' });
    }
    finally {
        connection.release();
    }
});
// Get inventory movements (history)
router.get('/movements', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const company_id = req.user.company_id;
        const { warehouse_id, product_id, type, limit = 50 } = req.query;
        let query = `
      SELECT im.*, p.name as product_name, p.sku,
             fw.name as from_warehouse, tw.name as to_warehouse,
             u.full_name as created_by_name
      FROM inventory_movements im
      JOIN products p ON im.product_id = p.id
      LEFT JOIN warehouses fw ON im.from_warehouse_id = fw.id
      LEFT JOIN warehouses tw ON im.to_warehouse_id = tw.id
      LEFT JOIN users u ON im.created_by = u.id
      WHERE im.company_id = ?
    `;
        const params = [company_id];
        if (warehouse_id) {
            query += ' AND (im.from_warehouse_id = ? OR im.to_warehouse_id = ?)';
            params.push(warehouse_id, warehouse_id);
        }
        if (product_id) {
            query += ' AND im.product_id = ?';
            params.push(product_id);
        }
        if (type) {
            query += ' AND im.movement_type = ?';
            params.push(type);
        }
        query += ' ORDER BY im.created_at DESC LIMIT ?';
        params.push(Number(limit));
        const [movements] = await database_1.default.query(query, params);
        res.json({ success: true, data: movements });
    }
    catch (error) {
        console.error('Get movements error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch inventory movements' });
    }
});
exports.default = router;
