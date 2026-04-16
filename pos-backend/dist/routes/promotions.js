"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const database_1 = __importDefault(require("../config/database"));
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
// Get all promotions
router.get('/', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const company_id = req.user.company_id;
        const { status } = req.query;
        let query = 'SELECT * FROM promotions WHERE company_id = ?';
        const params = [company_id];
        if (status === 'active')
            query += ' AND is_active = TRUE AND CURDATE() BETWEEN start_date AND end_date';
        if (status === 'inactive')
            query += ' AND (is_active = FALSE OR CURDATE() NOT BETWEEN start_date AND end_date)';
        query += ' ORDER BY created_at DESC';
        const [promotions] = await database_1.default.query(query, params);
        res.json({ success: true, data: promotions });
    }
    catch (error) {
        console.error('Get promotions error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch promotions' });
    }
});
// Get promotion by ID
router.get('/:id', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const { id } = req.params;
        const company_id = req.user.company_id;
        const [promotions] = await database_1.default.query('SELECT * FROM promotions WHERE id = ? AND company_id = ?', [id, company_id]);
        if (promotions.length === 0) {
            return res.status(404).json({ success: false, message: 'Promotion not found' });
        }
        res.json({ success: true, data: promotions[0] });
    }
    catch (error) {
        console.error('Get promotion error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch promotion' });
    }
});
// Create promotion
router.post('/', auth_1.authenticate, auth_1.requireAdminOrManager, async (req, res) => {
    try {
        const { code, name, type, value, min_purchase, max_discount, start_date, end_date, is_active } = req.body;
        const company_id = req.user.company_id;
        // Validate
        if (!name || !type || value === undefined) {
            return res.status(400).json({ success: false, message: 'Name, type, and value are required' });
        }
        const [result] = await database_1.default.query(`INSERT INTO promotions (company_id, code, name, type, value, min_purchase, max_discount, start_date, end_date, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [company_id, code || null, name, type, value, min_purchase || 0, max_discount || null, start_date || new Date(), end_date, is_active !== false]);
        res.status(201).json({ success: true, id: result.insertId, message: 'Promotion created' });
    }
    catch (error) {
        console.error('Create promotion error:', error);
        res.status(500).json({ success: false, message: 'Failed to create promotion' });
    }
});
// Update promotion
router.put('/:id', auth_1.authenticate, auth_1.requireAdminOrManager, async (req, res) => {
    try {
        const { id } = req.params;
        const { code, name, type, value, min_purchase, max_discount, start_date, end_date, is_active } = req.body;
        const company_id = req.user.company_id;
        await database_1.default.query(`UPDATE promotions SET code = ?, name = ?, type = ?, value = ?, min_purchase = ?, 
              max_discount = ?, start_date = ?, end_date = ?, is_active = ?
       WHERE id = ? AND company_id = ?`, [code || null, name, type, value, min_purchase, max_discount, start_date, end_date, is_active, id, company_id]);
        res.json({ success: true, message: 'Promotion updated' });
    }
    catch (error) {
        console.error('Update promotion error:', error);
        res.status(500).json({ success: false, message: 'Failed to update promotion' });
    }
});
// Delete promotion
router.delete('/:id', auth_1.authenticate, auth_1.requireAdminOrManager, async (req, res) => {
    try {
        const { id } = req.params;
        const company_id = req.user.company_id;
        await database_1.default.query('DELETE FROM promotions WHERE id = ? AND company_id = ?', [id, company_id]);
        res.json({ success: true, message: 'Promotion deleted' });
    }
    catch (error) {
        console.error('Delete promotion error:', error);
        res.status(500).json({ success: false, message: 'Failed to delete promotion' });
    }
});
// Validate/apply promotion code
router.post('/validate', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const { code, subtotal } = req.body;
        const company_id = req.user.company_id;
        if (!code || !subtotal) {
            return res.status(400).json({ success: false, message: 'Code and subtotal are required' });
        }
        const [promotions] = await database_1.default.query(`SELECT * FROM promotions 
       WHERE company_id = ? AND (code = ? OR name = ?) AND is_active = TRUE 
       AND CURDATE() BETWEEN start_date AND end_date`, [company_id, code, code]);
        if (promotions.length === 0) {
            return res.json({ success: false, message: 'Invalid or expired promotion code' });
        }
        const promo = promotions[0];
        if (subtotal < promo.min_purchase) {
            return res.json({ success: false, message: `Minimum purchase: ${promo.min_purchase}` });
        }
        let discount = 0;
        if (promo.type === 'percentage') {
            discount = subtotal * (promo.value / 100);
            if (promo.max_discount)
                discount = Math.min(discount, promo.max_discount);
        }
        else if (promo.type === 'fixed') {
            discount = promo.value;
        }
        else if (promo.type === 'buy_x_get_y') {
            // Simplified: fixed discount for now
            discount = promo.value;
        }
        discount = Math.min(discount, subtotal);
        res.json({
            success: true,
            data: {
                id: promo.id,
                name: promo.name,
                type: promo.type,
                value: promo.value,
                discount_amount: discount,
                final_total: subtotal - discount
            }
        });
    }
    catch (error) {
        console.error('Validate promotion error:', error);
        res.status(500).json({ success: false, message: 'Failed to validate promotion' });
    }
});
// Statistics
router.get('/stats/overview', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const company_id = req.user.company_id;
        const [stats] = await database_1.default.query(`SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN is_active = TRUE AND CURDATE() BETWEEN start_date AND end_date THEN 1 ELSE 0 END) as active_count,
        SUM(CASE WHEN is_active = FALSE THEN 1 ELSE 0 END) as inactive_count,
        SUM(CASE WHEN type = 'percentage' THEN 1 ELSE 0 END) as percentage_count,
        SUM(CASE WHEN type = 'fixed' THEN 1 ELSE 0 END) as fixed_count
       FROM promotions WHERE company_id = ?`, [company_id]);
        res.json({ success: true, data: stats[0] });
    }
    catch (error) {
        res.status(500).json({ success: false, message: 'Failed to fetch stats' });
    }
});
exports.default = router;
