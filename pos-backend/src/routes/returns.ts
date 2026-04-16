import { Router } from 'express';
import { AuthRequest, authenticate, requireCompanyUser } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireCompanyUser);

// Create a return request
router.post('/', async (req: AuthRequest, res) => {
  try {
    const pool = (await import('../config/database')).default;
    const company_id = req.user!.company_id;
    const { transaction_id, items, reason, notes } = req.body;

    if (!transaction_id || !items || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Missing required fields' });
    }

    // Verify transaction belongs to company
    const [transactions]: any = await pool.query(
      `SELECT * FROM transactions WHERE id = ? AND company_id = ? AND status = 'completed'`,
      [transaction_id, company_id]
    );

    if (transactions.length === 0) {
      return res.status(404).json({ success: false, message: 'Transaction not found or already refunded' });
    }

    const transaction = transactions[0];

    // Begin transaction
    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      // Create return record
      const [returnResult]: any = await connection.query(
        `INSERT INTO returns 
         (company_id, transaction_id, reason, notes, total_refund_amount, requested_by, status)
         VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
        [company_id, transaction_id, reason, notes, 0, req.user!.id]
      );

      const returnId = returnResult.insertId;
      let totalRefundAmount = 0;

      // Process each item
      for (const item of items) {
        const { transaction_item_id, quantity, refund_amount } = item;

        await connection.query(
          `INSERT INTO return_items 
           (return_id, company_id, transaction_item_id, quantity, refund_amount)
           VALUES (?, ?, ?, ?, ?)`,
          [returnId, company_id, transaction_item_id, quantity, refund_amount]
        );

        totalRefundAmount += parseFloat(refund_amount);
      }

      // Update return with total
      await connection.query(
        `UPDATE returns SET total_refund_amount = ? WHERE id = ?`,
        [totalRefundAmount, returnId]
      );

      await connection.commit();

      res.json({ success: true, data: { return_id: returnId, total_refund: totalRefundAmount } });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error: any) {
    console.error('Return creation error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to create return' });
  }
});

// Get returns
router.get('/', async (req: AuthRequest, res) => {
  try {
    const pool = (await import('../config/database')).default;
    const company_id = req.user!.company_id;
    const { status, page = 1, limit = 20 } = req.query;

    let query = `
      SELECT r.*, t.transaction_number, u.full_name as requested_by_name
      FROM returns r
      JOIN transactions t ON r.transaction_id = t.id
      LEFT JOIN users u ON r.requested_by = u.id
      WHERE r.company_id = ?
    `;
    const params: any[] = [company_id];

    if (status) {
      query += ' AND r.status = ?';
      params.push(status);
    }

    query += ' ORDER BY r.created_at DESC';

    if (page && limit) {
      const offset = (parseInt(page as string) - 1) * parseInt(limit as string);
      query += ` LIMIT ${limit} OFFSET ${offset}`;
    }

    const [returns]: any = await pool.query(query, params);

    const [countResult]: any = await pool.query(
      `SELECT COUNT(*) as total FROM returns WHERE company_id = ?`,
      [company_id]
    );

    res.json({
      success: true,
      data: returns,
      pagination: { page: parseInt(page as string), limit: parseInt(limit as string), total: countResult[0].total }
    });
  } catch (error) {
    console.error('Get returns error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch returns' });
  }
});

// Get return details
router.get('/:id', async (req: AuthRequest, res) => {
  try {
    const pool = (await import('../config/database')).default;
    const company_id = req.user!.company_id;
    const returnId = parseInt(req.params.id);

    const [returns]: any = await pool.query(
      `SELECT r.*, t.transaction_number, t.total_amount as original_total, u.full_name as requested_by_name
       FROM returns r
       JOIN transactions t ON r.transaction_id = t.id
       LEFT JOIN users u ON r.requested_by = u.id
       WHERE r.id = ? AND r.company_id = ?`,
      [returnId, company_id]
    );

    if (returns.length === 0) {
      return res.status(404).json({ success: false, message: 'Return not found' });
    }

    const [items]: any = await pool.query(
      `SELECT ri.*, ti.product_id, p.name as product_name, p.sku
       FROM return_items ri
       JOIN transaction_items ti ON ri.transaction_item_id = ti.id
       JOIN products p ON ti.product_id = p.id
       WHERE ri.return_id = ?`,
      [returnId]
    );

    res.json({ success: true, data: { ...returns[0], items } });
  } catch (error) {
    console.error('Get return details error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch return details' });
  }
});

// Approve return and process refund
router.post('/:id/approve', async (req: AuthRequest, res) => {
  try {
    const pool = (await import('../config/database')).default;
    const company_id = req.user!.company_id;
    const returnId = parseInt(req.params.id);
    const { refund_method } = req.body;
    const approvedBy = req.user!.id;

    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      // Get return details
      const [returns]: any = await connection.query(
        `SELECT * FROM returns WHERE id = ? AND company_id = ? AND status = 'pending'`,
        [returnId, company_id]
      );

      if (returns.length === 0) {
        throw new Error('Return not found or already processed');
      }

      const returnData = returns[0];

      // Restore inventory for returned items
      const [items]: any = await connection.query(
        `SELECT ri.*, ti.product_id, ti.quantity as original_quantity
         FROM return_items ri
         JOIN transaction_items ti ON ri.transaction_item_id = ti.id
         WHERE ri.return_id = ?`,
        [returnId]
      );

      for (const item of items) {
        // Add back to inventory (using original transaction's store warehouse)
        const [warehouse]: any = await connection.query(
          `SELECT w.id FROM warehouses w 
           JOIN stores s ON w.store_id = s.id
           JOIN transactions t ON t.store_id = s.id
           WHERE t.id = ? LIMIT 1`,
          [returnData.transaction_id]
        );

        if (warehouse.length > 0) {
          await connection.query(
            `INSERT INTO inventory (company_id, product_id, warehouse_id, quantity)
             VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE quantity = quantity + ?`,
            [company_id, item.product_id, warehouse[0].id, item.quantity, item.quantity]
          );
        }
      }

      // Update return status
      await connection.query(
        `UPDATE returns SET status = 'approved', approved_by = ?, approved_at = NOW(), refund_method = ? WHERE id = ?`,
        [approvedBy, refund_method || 'original', returnId]
      );

      // Update original transaction status if full return
      const [returnItems]: any = await connection.query(
        `SELECT COUNT(*) as item_count FROM return_items WHERE return_id = ?`,
        [returnId]
      );

      const [originalItems]: any = await connection.query(
        `SELECT COUNT(*) as item_count FROM transaction_items WHERE transaction_id = ?`,
        [returnData.transaction_id]
      );

      if (returnItems[0].item_count === originalItems[0].item_count) {
        await connection.query(
          `UPDATE transactions SET status = 'refunded' WHERE id = ?`,
          [returnData.transaction_id]
        );
      }

      await connection.commit();

      // Broadcast notification
      const io = (await import('../index')).io;
      io.to(`company-${company_id}`).emit('return-approved', { return_id: returnId });

      res.json({ success: true, message: 'Return approved and inventory restored' });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error: any) {
    console.error('Return approval error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to approve return' });
  }
});

// Reject return
router.post('/:id/reject', async (req: AuthRequest, res) => {
  try {
    const pool = (await import('../config/database')).default;
    const company_id = req.user!.company_id;
    const returnId = parseInt(req.params.id);
    const { rejection_reason } = req.body;

    await pool.query(
      `UPDATE returns SET status = 'rejected', rejection_reason = ? WHERE id = ? AND company_id = ?`,
      [rejection_reason, returnId, company_id]
    );

    res.json({ success: true, message: 'Return rejected' });
  } catch (error) {
    console.error('Return rejection error:', error);
    res.status(500).json({ success: false, message: 'Failed to reject return' });
  }
});

// Get return statistics
router.get('/stats/summary', async (req: AuthRequest, res) => {
  try {
    const pool = (await import('../config/database')).default;
    const company_id = req.user!.company_id;

    const [pending]: any = await pool.query(
      `SELECT COUNT(*) as count, COALESCE(SUM(total_refund_amount), 0) as total_amount 
       FROM returns WHERE company_id = ? AND status = 'pending'`,
      [company_id]
    );

    const [approved]: any = await pool.query(
      `SELECT COUNT(*) as count, COALESCE(SUM(total_refund_amount), 0) as total_amount 
       FROM returns WHERE company_id = ? AND status = 'approved'`,
      [company_id]
    );

    const [returnRate]: any = await pool.query(
      `SELECT 
        (SELECT COUNT(*) FROM returns WHERE company_id = ? AND status = 'approved') as total_returns,
        (SELECT COUNT(*) FROM transactions WHERE company_id = ? AND status = 'completed') as total_transactions`,
      [company_id, company_id]
    );

    res.json({
      success: true,
      data: {
        pending: { count: pending[0].count, total_amount: parseFloat(pending[0].total_amount) },
        approved: { count: approved[0].count, total_amount: parseFloat(approved[0].total_amount) },
        return_rate: returnRate[0].total_transactions > 0 
          ? (returnRate[0].total_returns / returnRate[0].total_transactions * 100).toFixed(2) 
          : 0
      }
    });
  } catch (error) {
    console.error('Return stats error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch return stats' });
  }
});

export default router;