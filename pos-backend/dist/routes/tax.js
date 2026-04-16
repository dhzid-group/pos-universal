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
// Get tax settings for company
router.get('/settings', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        // First try to get tax settings from settings table
        const [settings] = await pool.query(`SELECT setting_key, setting_value, setting_type 
       FROM settings 
       WHERE company_id = ? 
       AND setting_key IN ('tax_rate', 'is_tax_inclusive', 'tax_number', 'tax_address')`, [company_id]);
        const settingsMap = {};
        settings.forEach((row) => {
            let value = row.setting_value;
            if (row.setting_type === 'number') {
                value = parseFloat(value);
            }
            else if (row.setting_type === 'boolean') {
                value = value === 'true' || value === '1';
            }
            settingsMap[row.setting_key] = value;
        });
        // If tax settings exist in settings table, use them
        if (Object.keys(settingsMap).length > 0) {
            const taxSettings = {
                tax_rate: settingsMap.tax_rate || 11,
                is_tax_inclusive: settingsMap.is_tax_inclusive || false,
                tax_number: settingsMap.tax_number || '',
                tax_address: settingsMap.tax_address || ''
            };
            res.json({ success: true, data: taxSettings });
            return;
        }
        // Fallback to company_tax_settings if no data in settings table
        const [taxSettings] = await pool.query(`SELECT * FROM company_tax_settings WHERE company_id = ?`, [company_id]);
        const fallbackSettings = taxSettings.length > 0 ? taxSettings[0] : {
            tax_rate: 11,
            is_tax_inclusive: false,
            tax_number: '',
            tax_address: ''
        };
        // If we found data in company_tax_settings, migrate it to settings table
        if (taxSettings.length > 0) {
            await pool.query(`INSERT INTO settings (company_id, setting_key, setting_value, setting_type)
         VALUES 
           (?, ?, ?, 'number'),
           (?, ?, ?, 'boolean'),
           (?, ?, ?, 'string'),
           (?, ?, ?, 'string')
         ON DUPLICATE KEY UPDATE 
           setting_value = VALUES(setting_value),
           setting_type = VALUES(setting_type)`, [
                company_id, 'tax_rate', fallbackSettings.tax_rate,
                company_id, 'is_tax_inclusive', fallbackSettings.is_tax_inclusive,
                company_id, 'tax_number', fallbackSettings.tax_number,
                company_id, 'tax_address', fallbackSettings.tax_address
            ]);
        }
        res.json({ success: true, data: fallbackSettings });
    }
    catch (error) {
        console.error('Get tax settings error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch tax settings' });
    }
});
// Update tax settings
router.put('/settings', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const { tax_rate, is_tax_inclusive, tax_number, tax_address } = req.body;
        // Update settings table (primary source of truth)
        await pool.query(`INSERT INTO settings (company_id, setting_key, setting_value, setting_type)
       VALUES 
         (?, ?, ?, 'number'),
         (?, ?, ?, 'boolean'),
         (?, ?, ?, 'string'),
         (?, ?, ?, 'string')
       ON DUPLICATE KEY UPDATE 
         setting_value = VALUES(setting_value),
         setting_type = VALUES(setting_type)`, [
            company_id, 'tax_rate', tax_rate || 11,
            company_id, 'is_tax_inclusive', is_tax_inclusive || false,
            company_id, 'tax_number', tax_number || '',
            company_id, 'tax_address', tax_address || ''
        ]);
        // Also update company_tax_settings for backward compatibility
        await pool.query(`INSERT INTO company_tax_settings (company_id, tax_rate, is_tax_inclusive, tax_number, tax_address)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE 
         tax_rate = VALUES(tax_rate),
         is_tax_inclusive = VALUES(is_tax_inclusive),
         tax_number = VALUES(tax_number),
         tax_address = VALUES(tax_address)`, [company_id, tax_rate || 11, is_tax_inclusive || false, tax_number || '', tax_address || '']);
        res.json({ success: true, message: 'Tax settings updated' });
    }
    catch (error) {
        console.error('Update tax settings error:', error);
        res.status(500).json({ success: false, message: 'Failed to update tax settings' });
    }
});
// Calculate tax for a transaction
router.post('/calculate', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const { subtotal, items } = req.body;
        // Get company tax settings from settings table
        const [settings] = await pool.query(`SELECT setting_key, setting_value, setting_type 
       FROM settings 
       WHERE company_id = ? 
       AND setting_key IN ('tax_rate', 'is_tax_inclusive')`, [company_id]);
        const settingsMap = {};
        settings.forEach((row) => {
            let value = row.setting_value;
            if (row.setting_type === 'number') {
                value = parseFloat(value);
            }
            else if (row.setting_type === 'boolean') {
                value = value === 'true' || value === '1';
            }
            settingsMap[row.setting_key] = value;
        });
        // Fallback to company_tax_settings if no data in settings table
        let taxRate = 11;
        let isTaxInclusive = false;
        if (Object.keys(settingsMap).length > 0) {
            taxRate = settingsMap.tax_rate / 100;
            isTaxInclusive = settingsMap.is_tax_inclusive;
        }
        else {
            const [fallbackSettings] = await pool.query(`SELECT tax_rate, is_tax_inclusive FROM company_tax_settings WHERE company_id = ?`, [company_id]);
            if (fallbackSettings.length > 0) {
                taxRate = fallbackSettings[0].tax_rate / 100;
                isTaxInclusive = fallbackSettings[0].is_tax_inclusive;
            }
        }
        let taxAmount;
        let totalAmount;
        if (isTaxInclusive) {
            // Tax is already included in the price
            taxAmount = subtotal - (subtotal / (1 + taxRate));
            totalAmount = subtotal;
        }
        else {
            // Tax is added on top
            taxAmount = subtotal * taxRate;
            totalAmount = subtotal + taxAmount;
        }
        // Get tax number for reporting
        const [taxNumberSetting] = await pool.query(`SELECT setting_value FROM settings WHERE company_id = ? AND setting_key = 'tax_number'`, [company_id]);
        const taxNumber = taxNumberSetting.length > 0 ? taxNumberSetting[0].setting_value : '';
        res.json({
            success: true,
            data: {
                subtotal,
                tax_rate: settingsMap.tax_rate || 11,
                tax_amount: Math.round(taxAmount),
                total_amount: Math.round(totalAmount),
                is_tax_inclusive: isTaxInclusive,
                tax_number: taxNumber
            }
        });
    }
    catch (error) {
        console.error('Tax calculation error:', error);
        res.status(500).json({ success: false, message: 'Failed to calculate tax' });
    }
});
// Get tax summary by period
router.get('/summary', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const { start_date, end_date } = req.query;
        const startDate = start_date || new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
        const endDate = end_date || new Date().toISOString().split('T')[0];
        // Tax collected from sales
        const [taxCollected] = await pool.query(`SELECT 
        COUNT(*) as transaction_count,
        COALESCE(SUM(tax_amount), 0) as total_tax_collected
       FROM transactions
       WHERE company_id = ? AND status = 'completed'
       AND DATE(created_at) BETWEEN ? AND ?`, [company_id, startDate, endDate]);
        // Monthly breakdown
        const [monthlyBreakdown] = await pool.query(`SELECT 
        DATE_FORMAT(created_at, '%Y-%m') as month,
        COUNT(*) as transaction_count,
        COALESCE(SUM(tax_amount), 0) as tax_collected,
        COALESCE(SUM(total_amount), 0) as total_sales
       FROM transactions
       WHERE company_id = ? AND status = 'completed'
       AND DATE(created_at) BETWEEN ? AND ?
       GROUP BY DATE_FORMAT(created_at, '%Y-%m')
       ORDER BY month`, [company_id, startDate, endDate]);
        res.json({
            success: true,
            data: {
                period: { start_date: startDate, end_date: endDate },
                tax_collected: taxCollected[0],
                monthly_breakdown: monthlyBreakdown
            }
        });
    }
    catch (error) {
        console.error('Tax summary error:', error);
        res.status(500).json({ success: false, message: 'Failed to generate tax summary' });
    }
});
exports.default = router;
