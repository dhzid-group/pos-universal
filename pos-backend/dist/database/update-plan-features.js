"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = __importDefault(require("../config/database"));
const updatePlanFeatures = async () => {
    try {
        // Define all features including new ones
        const allFeatures = [
            { key: 'enable_pos', name: 'Point of Sale' },
            { key: 'enable_inventory', name: 'Inventory Management' },
            { key: 'enable_attendance', name: 'Attendance Tracking' },
            { key: 'enable_members', name: 'Membership System' },
            { key: 'enable_reports', name: 'Reports & Analytics' },
            { key: 'enable_schedule', name: 'Schedule Management' },
            { key: 'enable_employee_schedules', name: 'Employee Schedules' },
            { key: 'enable_qr_attendance', name: 'QR Attendance' },
            { key: 'enable_multi_shift', name: 'Multi-Shift Support' },
            { key: 'enable_warehouse', name: 'Warehouse Management' },
            { key: 'enable_promotions', name: 'Promotions & Discounts' },
            { key: 'enable_payroll', name: 'Payroll System' },
            { key: 'enable_journals', name: 'Journal Accounting' },
            { key: 'enable_websocket', name: 'Real-time Updates' },
            { key: 'enable_stores', name: 'Store Management' },
            { key: 'enable_transfers', name: 'Inventory Transfers' },
            { key: 'enable_returns', name: 'Returns & Refunds' },
            { key: 'enable_financial_reports', name: 'Financial Reports' },
            { key: 'enable_notifications', name: 'Notification System' },
            { key: 'enable_tax', name: 'Tax Management' },
            { key: 'enable_receipt_templates', name: 'Receipt Templates' },
        ];
        // Plan feature mapping - updated with new features
        const planFeatures = {
            1: ['enable_pos', 'enable_inventory', 'enable_stores'], // Free Trial - basic features
            2: ['enable_pos', 'enable_inventory', 'enable_attendance', 'enable_reports', 'enable_stores', 'enable_transfers', 'enable_notifications', 'enable_financial_reports'], // Starter - with financial reports
            3: ['enable_pos', 'enable_inventory', 'enable_attendance', 'enable_members', 'enable_reports', 'enable_schedule', 'enable_employee_schedules', 'enable_qr_attendance', 'enable_multi_shift', 'enable_websocket', 'enable_stores', 'enable_transfers', 'enable_returns', 'enable_notifications', 'enable_tax', 'enable_receipt_templates', 'enable_financial_reports'], // Professional - no journals, payroll, warehouse, promotions
            4: allFeatures.map(f => f.key), // Enterprise - all features
        };
        // Insert/update features for each plan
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
           ON DUPLICATE KEY UPDATE feature_name = VALUES(feature_name), is_enabled = VALUES(is_enabled)`, [feature.plan_id, feature.feature_key, feature.feature_name, feature.is_enabled]);
            }
        }
        console.log('Plan features updated successfully!');
        // Verify
        const [features] = await database_1.default.query(`SELECT sp.name as plan_name, pf.feature_key, pf.feature_name, pf.is_enabled 
       FROM plan_features pf
       JOIN subscription_plans sp ON pf.plan_id = sp.id
       ORDER BY pf.plan_id, pf.feature_key`);
        console.log('\nUpdated Plan Features:');
        let currentPlan = '';
        features.forEach((f) => {
            if (f.plan_name !== currentPlan) {
                currentPlan = f.plan_name;
                console.log(`\n${currentPlan}:`);
            }
            console.log(`  ${f.is_enabled ? '✓' : '✗'} ${f.feature_name}`);
        });
        process.exit(0);
    }
    catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
};
updatePlanFeatures();
