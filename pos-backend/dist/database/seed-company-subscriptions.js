"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = __importDefault(require("../config/database"));
(async () => {
    try {
        // Get all companies that don't have a subscription
        const [companies] = await database_1.default.query('SELECT id FROM companies WHERE company_key != "superadmin"');
        console.log(`Found ${companies.length} companies without subscriptions`);
        for (const company of companies) {
            // Assign Starter plan (plan_id = 2) to existing companies for testing
            await database_1.default.query(`INSERT INTO company_subscriptions (company_id, plan_id, status, start_date, end_date, auto_renew) 
         VALUES (?, 2, 'active', CURDATE(), DATE_ADD(CURDATE(), INTERVAL 1 YEAR), TRUE)
         ON DUPLICATE KEY UPDATE status = 'active', end_date = DATE_ADD(CURDATE(), INTERVAL 1 YEAR)`, [company.id]);
            console.log(`Added Starter subscription to company ${company.id}`);
        }
        // Also assign Free Trial plan (plan_id = 1) to second company for testing different plans
        if (companies.length >= 2) {
            await database_1.default.query(`UPDATE company_subscriptions 
         SET plan_id = 1, status = 'active', end_date = DATE_ADD(CURDATE(), INTERVAL 14 DAY)
         WHERE company_id = ?`, [companies[1].id]);
            console.log(`Changed company ${companies[1].id} to Free Trial plan`);
        }
        // Verify
        const [subscriptions] = await database_1.default.query(`SELECT cs.company_id, c.name, sp.name as plan_name, cs.status, cs.end_date 
       FROM company_subscriptions cs
       JOIN companies c ON cs.company_id = c.id
       JOIN subscription_plans sp ON cs.plan_id = sp.id`);
        console.log('\nCurrent subscriptions:');
        subscriptions.forEach((s) => {
            console.log(`  - ${s.name}: ${s.plan_name} (${s.status}, expires: ${s.end_date})`);
        });
        process.exit(0);
    }
    catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
})();
