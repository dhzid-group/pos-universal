"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const database_1 = __importDefault(require("../config/database"));
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
// Default settings
const defaultSettings = {
    // General
    company_name: '',
    store_name: '',
    currency: 'IDR',
    tax_rate: 11,
    receipt_footer: 'Thank you for your purchase!',
    // Features
    enable_pos: true,
    enable_inventory: true,
    enable_stores: true,
    enable_attendance: true,
    enable_members: true,
    enable_reports: true,
    enable_schedule: true,
    enable_qr_attendance: true,
    enable_multi_shift: true,
    enable_warehouse: true,
    enable_promotions: true,
    enable_payroll: true,
    enable_journals: true,
    enable_websocket: true,
    // Notifications
    email_notifications: true,
    low_stock_alerts: true,
    attendance_alerts: true,
    daily_reports: false,
    // Appearance
    theme: 'light',
    sidebar_compact: false,
    pos_view_mode: 'grid', // Default view mode for POS products (grid or list)
    // Data
    auto_backup: true,
    backup_frequency: 'daily',
    // Points & Loyalty
    point_ratio: '1000', // Points earned per Rp spent (1 point per X rupiah)
    tier_silver: '1000', // Points needed for Silver tier
    tier_gold: '5000', // Points needed for Gold tier
    tier_platinum: '10000', // Points needed for Platinum tier
};
// Get all settings for a company
router.get('/', auth_1.authenticate, async (req, res) => {
    try {
        const company_id = req.user.company_id;
        // Get company info for company_name and store_name
        const [companies] = await database_1.default.query('SELECT name FROM companies WHERE id = ?', [company_id]);
        const settings = { ...defaultSettings };
        if (companies.length > 0) {
            settings.company_name = companies[0].name;
        }
        // Get settings from database
        const [rows] = await database_1.default.query('SELECT setting_key, setting_value, setting_type FROM settings WHERE company_id = ?', [company_id]);
        for (const row of rows) {
            let value = row.setting_value;
            // Parse value based on type
            if (row.setting_type === 'boolean') {
                value = value === 'true' || value === '1';
            }
            else if (row.setting_type === 'number') {
                value = parseFloat(value);
            }
            else if (row.setting_type === 'json') {
                try {
                    value = JSON.parse(value);
                }
                catch {
                    // Keep as string if parse fails
                }
            }
            settings[row.setting_key] = value;
        }
        // Get company's active subscription
        const [subscriptions] = await database_1.default.query(`SELECT plan_id, end_date 
       FROM company_subscriptions
       WHERE company_id = ? AND status = 'active'
       AND end_date >= CURDATE()
       ORDER BY id DESC
       LIMIT 1`, [company_id]);
        if (subscriptions.length > 0) {
            const planId = subscriptions[0].plan_id;
            // Get ALL features for this plan
            const [planFeatures] = await database_1.default.query(`SELECT feature_key, is_enabled 
         FROM plan_features 
         WHERE plan_id = ?`, [planId]);
            // Build plan features map
            const planFeaturesMap = {};
            for (const feature of planFeatures) {
                planFeaturesMap[feature.feature_key] = feature.is_enabled === true || feature.is_enabled === 1;
            }
            // Update settings with plan features
            for (const [key, enabled] of Object.entries(planFeaturesMap)) {
                if (settings.hasOwnProperty(key)) {
                    settings[key] = enabled;
                }
            }
            // Mark which features are available in the plan (for UI to show disabled state)
            settings.plan_features = planFeaturesMap;
            settings.has_active_subscription = true;
            // Get subscription plan name
            const [plans] = await database_1.default.query(`SELECT name FROM subscription_plans WHERE id = ?`, [planId]);
            if (plans.length > 0) {
                settings.subscription_plan = plans[0].name;
                settings.subscription_end_date = subscriptions[0].end_date;
            }
        }
        else {
            // No active subscription - only basic features enabled (Free Trial features)
            settings.plan_features = {
                enable_pos: true,
                enable_inventory: true,
                enable_stores: true,
                enable_attendance: false,
                enable_members: false,
                enable_reports: false,
                enable_schedule: false,
                enable_qr_attendance: false,
                enable_multi_shift: false,
                enable_warehouse: false,
                enable_promotions: false,
                enable_payroll: false,
                enable_journals: false,
                enable_websocket: false,
            };
            settings.has_active_subscription = false;
            settings.subscription_plan = 'Free Trial';
        }
        res.json({ success: true, data: settings });
    }
    catch (error) {
        console.error('Get settings error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});
// Update settings
router.put('/', auth_1.authenticate, async (req, res) => {
    try {
        const company_id = req.user.company_id;
        const settings = req.body;
        // Update company name if provided
        if (settings.company_name) {
            await database_1.default.query('UPDATE companies SET name = ? WHERE id = ?', [settings.company_name, company_id]);
        }
        // Prepare tax settings to be saved in settings table
        const taxSettings = {
            tax_rate: settings.tax_rate,
            is_tax_inclusive: settings.is_tax_inclusive,
            tax_number: settings.tax_number,
            tax_address: settings.tax_address
        };
        // Save each setting to database (exclude plan_features and subscription info)
        const settingsToSave = Object.keys(settings).filter(key => key !== 'company_name' &&
            key !== 'plan_features' &&
            key !== 'has_active_subscription' &&
            key !== 'subscription_plan' &&
            key !== 'subscription_end_date' &&
            key !== 'is_tax_inclusive' &&
            key !== 'tax_number' &&
            key !== 'tax_address');
        for (const key of settingsToSave) {
            let value = settings[key];
            let settingType = 'string';
            // Determine type
            if (typeof value === 'boolean') {
                settingType = 'boolean';
                value = value ? 'true' : 'false';
            }
            else if (typeof value === 'number') {
                settingType = 'number';
                value = value.toString();
            }
            else if (typeof value === 'object') {
                settingType = 'json';
                value = JSON.stringify(value);
            }
            await database_1.default.query(`INSERT INTO settings (company_id, setting_key, setting_value, setting_type)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE setting_value = ?, setting_type = ?`, [company_id, key, value, settingType, value, settingType]);
        }
        // Save tax settings to settings table
        for (const [key, value] of Object.entries(taxSettings)) {
            const settingType = key === 'is_tax_inclusive' ? 'boolean' : 'number';
            const processedValue = key === 'is_tax_inclusive'
                ? (value ? 'true' : 'false')
                : (key === 'tax_number' || key === 'tax_address')
                    ? value.toString()
                    : value.toString();
            await database_1.default.query(`INSERT INTO settings (company_id, setting_key, setting_value, setting_type)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE setting_value = ?, setting_type = ?`, [company_id, key, processedValue, settingType, processedValue, settingType]);
        }
        res.json({ success: true, message: 'Settings updated successfully' });
    }
    catch (error) {
        console.error('Update settings error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});
// Clear all company data
router.delete('/clear-data', auth_1.authenticate, async (req, res) => {
    try {
        const company_id = req.user.company_id;
        // Delete in order to respect foreign keys
        await database_1.default.query('DELETE FROM transaction_items WHERE company_id = ?', [company_id]);
        await database_1.default.query('DELETE FROM transactions WHERE company_id = ?', [company_id]);
        await database_1.default.query('DELETE FROM attendance WHERE company_id = ?', [company_id]);
        await database_1.default.query('DELETE FROM member_transactions WHERE company_id = ?', [company_id]);
        await database_1.default.query('DELETE FROM members WHERE company_id = ?', [company_id]);
        await database_1.default.query('DELETE FROM inventory WHERE company_id = ?', [company_id]);
        await database_1.default.query('DELETE FROM products WHERE company_id = ?', [company_id]);
        await database_1.default.query('DELETE FROM warehouses WHERE company_id = ?', [company_id]);
        await database_1.default.query('DELETE FROM settings WHERE company_id = ?', [company_id]);
        // Also delete from company_tax_settings for backward compatibility
        await database_1.default.query('DELETE FROM company_tax_settings WHERE company_id = ?', [company_id]);
        // Don't delete users, stores, or companies
        res.json({ success: true, message: 'All company data cleared successfully' });
    }
    catch (error) {
        console.error('Clear data error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});
// Export settings as JSON
router.get('/export', auth_1.authenticate, async (req, res) => {
    try {
        const company_id = req.user.company_id;
        // Get company info
        const [companies] = await database_1.default.query('SELECT name FROM companies WHERE id = ?', [company_id]);
        const settings = { ...defaultSettings };
        if (companies.length > 0) {
            settings.company_name = companies[0].name;
        }
        // Get settings from database
        const [rows] = await database_1.default.query('SELECT setting_key, setting_value, setting_type FROM settings WHERE company_id = ?', [company_id]);
        for (const row of rows) {
            let value = row.setting_value;
            if (row.setting_type === 'boolean') {
                value = value === 'true' || value === '1';
            }
            else if (row.setting_type === 'number') {
                value = parseFloat(value);
            }
            else if (row.setting_type === 'json') {
                try {
                    value = JSON.parse(value);
                }
                catch { }
            }
            settings[row.setting_key] = value;
        }
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', `attachment; filename=settings-backup-${new Date().toISOString().split('T')[0]}.json`);
        res.json({ success: true, data: settings, exported_at: new Date().toISOString() });
    }
    catch (error) {
        console.error('Export settings error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});
exports.default = router;
