"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = __importDefault(require("../config/database"));
const fixPlanFeatures = async () => {
    try {
        // Define all available features
        const allFeatures = [
            { key: 'enable_pos', name: 'Point of Sale' },
            { key: 'enable_inventory', name: 'Inventory Management' },
            { key: 'enable_attendance', name: 'Attendance Tracking' },
            { key: 'enable_members', name: 'Membership System' },
            { key: 'enable_reports', name: 'Reports & Analytics' },
            { key: 'enable_schedule', name: 'Schedule Management' },
            { key: 'enable_qr_attendance', name: 'QR Attendance' },
            { key: 'enable_multi_shift', name: 'Multi-Shift Support' },
            { key: 'enable_warehouse', name: 'Warehouse Management' },
            { key: 'enable_promotions', name: 'Promotions & Discounts' },
            { key: 'enable_payroll', name: 'Payroll System' },
            { key: 'enable_journals', name: 'Journal Accounting' },
            { key: 'enable_websocket', name: 'Real-time Updates' },
        ];
        // Define which features each plan should have enabled
        // Plan hierarchy (by ID): 1=Free Trial, 2=Starter, 3=Professional, 4=Enterprise
        const planFeatures = {
            // Free Trial - ALL features enabled for testing
            1: [
                'enable_pos',
                'enable_inventory',
                'enable_attendance',
                'enable_members',
                'enable_reports',
                'enable_schedule',
                'enable_qr_attendance',
                'enable_multi_shift',
                'enable_warehouse',
                'enable_promotions',
                'enable_payroll',
                'enable_journals',
                'enable_websocket',
            ],
            // Starter - POS, Inventory, Reports, and WebSocket
            2: [
                'enable_pos',
                'enable_inventory',
                'enable_reports',
                'enable_websocket',
            ],
            // Professional - Core features only (no Members, Payroll, Journals, Warehouse)
            3: [
                'enable_pos',
                'enable_inventory',
                'enable_attendance',
                'enable_reports',
                'enable_schedule',
                'enable_qr_attendance',
                'enable_promotions',
                'enable_websocket',
            ],
            // Enterprise - ALL features
            4: [
                'enable_pos',
                'enable_inventory',
                'enable_attendance',
                'enable_members',
                'enable_reports',
                'enable_schedule',
                'enable_qr_attendance',
                'enable_multi_shift',
                'enable_warehouse',
                'enable_promotions',
                'enable_payroll',
                'enable_journals',
                'enable_websocket',
            ],
        };
        // Plan names for display
        const planNames = {
            1: 'Free Trial',
            2: 'Starter',
            3: 'Professional',
            4: 'Enterprise',
        };
        console.log('Fixing plan features...\n');
        // Update features for each plan
        for (const planId of [1, 2, 3, 4]) {
            console.log(`\nUpdating ${planNames[planId]} plan (ID: ${planId}):`);
            // Delete existing features for this plan
            await database_1.default.query('DELETE FROM plan_features WHERE plan_id = ?', [planId]);
            // Insert all features with correct enabled status
            const enabledFeatures = planFeatures[planId] || [];
            for (const feature of allFeatures) {
                const isEnabled = enabledFeatures.includes(feature.key);
                await database_1.default.query(`INSERT INTO plan_features (plan_id, feature_key, feature_name, is_enabled) 
           VALUES (?, ?, ?, ?)`, [planId, feature.key, feature.name, isEnabled]);
                const status = isEnabled ? '✓ ENABLED' : '✗ DISABLED';
                console.log(`  ${status}: ${feature.name}`);
            }
        }
        console.log('\n✅ Plan features updated successfully!');
        console.log('\nSummary:');
        console.log('  Free Trial: ALL features enabled');
        console.log('  Starter: POS, Inventory, Reports only');
        console.log('  Professional: All except Multi-Shift');
        console.log('  Enterprise: ALL features enabled (including Warehouse, Promotions, Payroll, Journals, WebSocket)');
        process.exit(0);
    }
    catch (error) {
        console.error('Error fixing plan features:', error);
        process.exit(1);
    }
};
fixPlanFeatures();
