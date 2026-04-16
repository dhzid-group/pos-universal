import pool from '../config/database';

async function addStoresFeature() {
  try {
    // Check if enable_stores feature already exists in plan_features
    const [existingFeatures]: any = await pool.query(
      `SELECT * FROM plan_features WHERE feature_key = 'enable_stores'`
    );

    if (existingFeatures.length > 0) {
      console.log('enable_stores feature already exists in plan_features');
      process.exit(0);
    }

    // Add enable_stores feature to all subscription plans
    const [plans]: any = await pool.query('SELECT id FROM subscription_plans');
    
    for (const plan of plans) {
      await pool.query(
        `INSERT INTO plan_features (plan_id, feature_key, feature_name, is_enabled) 
         VALUES (?, 'enable_stores', 'Enable Store Management', TRUE)`,
        [plan.id]
      );
    }

    console.log('Successfully added enable_stores feature to all subscription plans');
    process.exit(0);
  } catch (error) {
    console.error('Error adding enable_stores feature:', error);
    process.exit(1);
  }
}

addStoresFeature();