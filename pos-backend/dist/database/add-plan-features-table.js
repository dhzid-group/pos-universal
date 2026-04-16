"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = __importDefault(require("../config/database"));
const addPlanFeaturesTable = async () => {
    try {
        // Create plan_features table
        await database_1.default.query(`
      CREATE TABLE IF NOT EXISTS plan_features (
        id INT AUTO_INCREMENT PRIMARY KEY,
        plan_id INT NOT NULL,
        feature_key VARCHAR(50) NOT NULL,
        feature_name VARCHAR(100) NOT NULL,
        is_enabled BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (plan_id) REFERENCES subscription_plans(id) ON DELETE CASCADE,
        UNIQUE KEY unique_plan_feature (plan_id, feature_key)
      )
    `);
        console.log('plan_features table created');
        // Define features for each plan
        const allFeatures = [
            { key: 'enable_pos', name: 'Point of Sale' },
            { key: 'enable_inventory', name: 'Inventory Management' },
            { key: 'enable_attendance', name: 'Attendance Tracking' },
            { key: 'enable_members', name: 'Membership System' },
            { key: 'enable_reports', name: 'Reports & Analytics' },
            { key: 'enable_schedule', name: 'Schedule Management' },
            { key: 'enable_qr_attendance', name: 'QR Attendance' },
            { key: 'enable_multi_shift', name: 'Multi-Shift Support' },
        ];
        // Plan feature mapping (which features each plan has)
        const planFeatures = {
            1: ['enable_pos', 'enable_inventory'], // Free Trial - basic features
            2: ['enable_pos', 'enable_inventory', 'enable_attendance', 'enable_reports'], // Starter
            3: ['enable_pos', 'enable_inventory', 'enable_attendance', 'enable_members', 'enable_reports', 'enable_schedule', 'enable_qr_attendance', 'enable_multi_shift'], // Professional - all features
            4: ['enable_pos', 'enable_inventory', 'enable_attendance', 'enable_members', 'enable_reports', 'enable_schedule', 'enable_qr_attendance', 'enable_multi_shift'], // Enterprise - all features
        };
        // Insert features for each plan
        for (const planId of [1, 2, 3, 4]) {
            const features = allFeatures.map(f => ({
                plan_id: planId,
                feature_key: f.key,
                feature_name: f.name,
                is_enabled: planFeatures[planId]?.includes(f.key) ? true : false,
            }));
            for (const feature of features) {
                await database_1.default.query(`INSERT INTO plan_features (plan_id, feature_key, feature_name, is_enabled) 
           VALUES (?, ?, ?, ?) 
           ON DUPLICATE KEY UPDATE is_enabled = VALUES(is_enabled)`, [feature.plan_id, feature.feature_key, feature.feature_name, feature.is_enabled]);
            }
        }
        console.log('Plan features inserted for all plans');
        // Add subscription info to settings table if not exists
        await database_1.default.query(`
      INSERT INTO settings (company_id, setting_key, setting_value, setting_type)
      SELECT c.id, 'subscription_plan', 'Free Trial', 'string'
      FROM companies c
      WHERE c.company_key != 'superadmin'
      AND NOT EXISTS (
        SELECT 1 FROM settings s WHERE s.company_id = c.id AND s.setting_key = 'subscription_plan'
      )
    `);
        console.log('Settings updated with subscription plan info');
        console.log('Plan features migration completed');
        process.exit(0);
    }
    catch (error) {
        console.error('Plan features migration error:', error);
        process.exit(1);
    }
};
addPlanFeaturesTable();
