import pool from '../config/database';

async function addCheckOutColumn() {
  try {
    // Add check_out column
    try {
      await pool.query(`ALTER TABLE attendance ADD COLUMN check_out TIME NULL AFTER check_in`);
      console.log('✓ Added check_out column');
    } catch (e: any) {
      if (e.code === 'ER_DUP_FIELDNAME') {
        console.log('  check_out column already exists');
      } else {
        throw e;
      }
    }

    console.log('\n✓ check_out column added successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error adding check_out column:', error);
    process.exit(1);
  }
}

addCheckOutColumn();