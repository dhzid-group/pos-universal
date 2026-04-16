"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = __importDefault(require("../config/database"));
(async () => {
    try {
        // Test for company 6 (Toko Sejahtera - Free Trial)
        const companyId = 6;
        console.log(`\n=== Testing for company ${companyId} ===\n`);
        // Get company subscription
        const [subs] = await database_1.default.query(`SELECT cs.*, sp.name as plan_name 
       FROM company_subscriptions cs
       JOIN subscription_plans sp ON cs.plan_id = sp.id
       WHERE cs.company_id = ? AND cs.status = 'active'
       AND cs.end_date >= CURDATE()
       ORDER BY cs.id DESC
       LIMIT 1`, [companyId]);
        console.log('Subscription:', subs[0] || 'No active subscription');
        if (subs.length > 0) {
            // Get plan features
            const [features] = await database_1.default.query(`SELECT pf.feature_key, pf.is_enabled 
         FROM plan_features pf
         WHERE pf.plan_id = ?`, [subs[0].plan_id]);
            console.log('\nPlan Features:');
            const planFeaturesMap = {};
            for (const feature of features) {
                planFeaturesMap[feature.feature_key] = feature.is_enabled === true || feature.is_enabled === 1;
                console.log(`  ${feature.feature_key}: ${planFeaturesMap[feature.feature_key]}`);
            }
        }
        process.exit(0);
    }
    catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
})();
