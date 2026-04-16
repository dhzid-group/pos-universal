"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = __importDefault(require("../config/database"));
(async function () {
    try {
        // Get all subscription plans
        const [plans] = await database_1.default.query('SELECT id, name, price_monthly, max_users, max_stores FROM subscription_plans ORDER BY id');
        console.log('\n=== Subscription Plans ===');
        plans.forEach((p) => {
            console.log(`  ${p.id}: ${p.name} - Rp${Number(p.price_monthly).toLocaleString()}/bulan (max ${p.max_users} users, ${p.max_stores} stores)`);
        });
        // Get plan features for each plan
        console.log('\n=== Plan Features ===');
        for (const plan of plans) {
            const [features] = await database_1.default.query('SELECT feature_key, is_enabled FROM plan_features WHERE plan_id = ? ORDER BY feature_key', [plan.id]);
            console.log(`\n  ${plan.name}:`);
            features.forEach((f) => {
                const status = f.is_enabled ? '✅' : '❌';
                console.log(`    ${status} ${f.feature_key}`);
            });
        }
        // Get all companies and their subscriptions
        const [companies] = await database_1.default.query(`SELECT c.id, c.name, c.company_key, sp.name as plan_name, cs.status, cs.end_date 
       FROM companies c 
       LEFT JOIN company_subscriptions cs ON c.id = cs.company_id 
       LEFT JOIN subscription_plans sp ON cs.plan_id = sp.id 
       WHERE c.company_key != 'superadmin'`);
        console.log('\n=== Companies ===');
        companies.forEach((c) => {
            console.log(`  ${c.name} (${c.company_key}) - Plan: ${c.plan_name || 'None'} - Status: ${c.status || 'none'} - Expires: ${c.end_date || 'N/A'}`);
        });
        process.exit(0);
    }
    catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
})();
