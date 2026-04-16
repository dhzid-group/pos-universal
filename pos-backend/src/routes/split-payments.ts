import { Router, Request, Response } from 'express';
import pool from '../config/database';
import { AuthRequest, authenticate, requireCompanyUser } from '../middleware/auth';

const router = Router();

// Get split payments for a transaction
router.get('/transaction/:transactionId', authenticate, requireCompanyUser, async (req: AuthRequest, res: Response) => {
  try {
    const { transactionId } = req.params;
    const company_id = req.user!.company_id;

    const [payments]: any = await pool.query(
      `SELECT sp.*, 
        CASE sp.payment_method
          WHEN 'cash' THEN 'Cash'
          WHEN 'card' THEN 'Card'
          WHEN 'qris' THEN 'QRIS'
          WHEN 'ewallet' THEN 'E-Wallet'
          ELSE sp.payment_method
        END as payment_method_name
       FROM split_payments sp
       JOIN transactions t ON sp.transaction_id = t.id
       WHERE sp.transaction_id = ? AND sp.company_id = ?`,
      [transactionId, company_id]
    );

    const totalPaid = payments.reduce((sum: number, p: { amount: number }) => sum + Number(p.amount), 0);

    res.json({
      success: true,
      data: payments,
      summary: {
        total_paid: totalPaid,
        payment_count: payments.length
      }
    });
  } catch (error) {
    console.error('Get split payments error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch split payments' });
  }
});

// Add split payment to a transaction
router.post('/', authenticate, requireCompanyUser, async (req: AuthRequest, res: Response) => {
  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();

    const { transaction_id, payment_method, amount, reference_number } = req.body;
    const company_id = req.user!.company_id;

    if (!transaction_id || !payment_method || !amount) {
      return res.status(400).json({ success: false, message: 'Transaction ID, payment method, and amount are required' });
    }

    // Get transaction details
    const [transactions]: any = await connection.query(
      'SELECT * FROM transactions WHERE id = ? AND company_id = ?',
      [transaction_id, company_id]
    );

    if (transactions.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Transaction not found' });
    }

    const transaction = transactions[0];

    if (transaction.status === 'cancelled') {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'Cannot add payment to cancelled transaction' });
    }

    // Get existing split payments total
    const [existingPayments]: any = await connection.query(
      'SELECT COALESCE(SUM(amount), 0) as total_paid FROM split_payments WHERE transaction_id = ? AND company_id = ?',
      [transaction_id, company_id]
    );

    const currentTotalPaid = Number(existingPayments[0].total_paid) + Number(amount);
    const transactionTotal = Number(transaction.total_amount);

    if (currentTotalPaid > transactionTotal) {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: `Total split payments (${currentTotalPaid}) exceeds transaction total (${transactionTotal})` 
      });
    }

    // Insert split payment
    const [result]: any = await connection.query(
      `INSERT INTO split_payments (company_id, transaction_id, payment_method, amount, reference_number)
       VALUES (?, ?, ?, ?, ?)`,
      [company_id, transaction_id, payment_method, amount, reference_number || null]
    );

    // Update transaction if fully paid
    if (currentTotalPaid >= transactionTotal) {
      await connection.query(
        'UPDATE transactions SET payment_amount = ?, change_amount = ?, status = "completed" WHERE id = ?',
        [currentTotalPaid, currentTotalPaid - transactionTotal, transaction_id]
      );
    } else {
      await connection.query(
        'UPDATE transactions SET payment_amount = ? WHERE id = ?',
        [currentTotalPaid, transaction_id]
      );
    }

    await connection.commit();

    res.status(201).json({
      success: true,
      data: {
        id: result.insertId,
        transaction_id,
        payment_method,
        amount,
        total_paid: currentTotalPaid,
        remaining: transactionTotal - currentTotalPaid
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Create split payment error:', error);
    res.status(500).json({ success: false, message: 'Failed to add split payment' });
  } finally {
    connection.release();
  }
});

// Delete split payment
router.delete('/:id', authenticate, requireCompanyUser, async (req: AuthRequest, res: Response) => {
  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();

    const { id } = req.params;
    const company_id = req.user!.company_id;

    // Get split payment
    const [payments]: any = await connection.query(
      'SELECT * FROM split_payments WHERE id = ? AND company_id = ?',
      [id, company_id]
    );

    if (payments.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Split payment not found' });
    }

    const payment = payments[0];
    const transactionId = payment.transaction_id;

    // Delete the split payment
    await connection.query('DELETE FROM split_payments WHERE id = ? AND company_id = ?', [id, company_id]);

    // Recalculate remaining payments
    const [remainingPayments]: any = await connection.query(
      'SELECT COALESCE(SUM(amount), 0) as total_paid FROM split_payments WHERE transaction_id = ? AND company_id = ?',
      [transactionId, company_id]
    );

    const newTotalPaid = Number(remainingPayments[0].total_paid);

    // Get transaction total
    const [transactions]: any = await connection.query(
      'SELECT total_amount FROM transactions WHERE id = ?',
      [transactionId]
    );

    const transactionTotal = Number(transactions[0].total_amount);

    // Update transaction
    if (newTotalPaid >= transactionTotal) {
      await connection.query(
        'UPDATE transactions SET payment_amount = ?, change_amount = ?, status = "completed" WHERE id = ?',
        [newTotalPaid, newTotalPaid - transactionTotal, transactionId]
      );
    } else {
      await connection.query(
        'UPDATE transactions SET payment_amount = ?, change_amount = 0, status = "pending" WHERE id = ?',
        [newTotalPaid, transactionId]
      );
    }

    await connection.commit();

    res.json({
      success: true,
      message: 'Split payment deleted',
      data: {
        remaining_paid: newTotalPaid,
        remaining_amount: transactionTotal - newTotalPaid
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Delete split payment error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete split payment' });
  } finally {
    connection.release();
  }
});

// Get split payment summary for a transaction
router.get('/summary/:transactionId', authenticate, requireCompanyUser, async (req: AuthRequest, res: Response) => {
  try {
    const { transactionId } = req.params;
    const company_id = req.user!.company_id;

    // Get transaction
    const [transactions]: any = await pool.query(
      'SELECT id, total_amount, payment_amount, change_amount, status FROM transactions WHERE id = ? AND company_id = ?',
      [transactionId, company_id]
    );

    if (transactions.length === 0) {
      return res.status(404).json({ success: false, message: 'Transaction not found' });
    }

    const transaction = transactions[0];

    // Get split payments
    const [payments]: any = await pool.query(
      `SELECT payment_method, COUNT(*) as count, SUM(amount) as total
       FROM split_payments 
       WHERE transaction_id = ? AND company_id = ?
       GROUP BY payment_method`,
      [transactionId, company_id]
    );

    const totalPaid = Number(transaction.payment_amount);
    const totalAmount = Number(transaction.total_amount);
    const remaining = Math.max(0, totalAmount - totalPaid);

    res.json({
      success: true,
      data: {
        transaction: {
          id: transaction.id,
          total_amount: totalAmount,
          payment_amount: totalPaid,
          change_amount: Math.max(0, totalPaid - totalAmount),
          status: transaction.status
        },
        payments: payments,
        summary: {
          total_amount: totalAmount,
          total_paid: totalPaid,
          remaining: remaining,
          is_fully_paid: remaining <= 0,
          payment_methods_count: payments.length
        }
      }
    });
  } catch (error) {
    console.error('Get split payment summary error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch split payment summary' });
  }
});

export default router;