import pool from '../config/database';

(async function() {
  try {
    // Get all subscription plans
    const [plans]: any = await pool.query('SELECT id, name, price_monthly, max_users, max_stores FROM subscription_plans ORDER BY id');
    console.log('\n=== Subscription Plans ===');
    plans.forEach((p: any) => {
      console.log(`  ${p.id}: ${p.name} - Rp${Number(p.price_monthly).toLocaleString()}/bulan (max ${p.max_users} users, ${p.max_stores} stores)`);
    });

    // Get plan features for each plan
    console.log('\n=== Plan Features ===');
    for (const plan of plans) {
      const [features]: any = await pool.query(
        'SELECT feature_key, is_enabled FROM plan_features WHERE plan_id = ? ORDER BY feature_key',
        [plan.id]
      );
      console.log(`\n  ${plan.name}:`);
      features.forEach((f: any) => {
        const status = f.is_enabled ? '✅' : '❌';
        console.log(`    ${status} ${f.feature_key}`);
      });
    }

    // Get all companies and their subscriptions
    const [companies]: any = await pool.query(
      `SELECT c.id, c.name, c.company_key, sp.name as plan_name, cs.status, cs.end_date 
       FROM companies c 
       LEFT JOIN company_subscriptions cs ON c.id = cs.company_id 
       LEFT JOIN subscription_plans sp ON cs.plan_id = sp.id 
       WHERE c.company_key != 'superadmin'`
    );
    console.log('\n=== Companies ===');
    companies.forEach((c: any) => {
      console.log(`  ${c.name} (${c.company_key}) - Plan: ${c.plan_name || 'None'} - Status: ${c.status || 'none'} - Expires: ${c.end_date || 'N/A'}`);
    });

    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
})();