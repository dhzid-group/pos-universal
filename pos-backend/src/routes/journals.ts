import { Router, Request, Response } from 'express';
import pool from '../config/database';
import { AuthRequest, authenticate, requireAdminOrManager, requireCompanyUser } from '../middleware/auth';

const router = Router();

// Get all journals
router.get('/', authenticate, requireCompanyUser, async (req: AuthRequest, res: Response) => {
  try {
    const company_id = req.user!.company_id;
    const [journals]: any = await pool.query(
      'SELECT * FROM journal_entries WHERE company_id = ? ORDER BY entry_date DESC',
      [company_id]
    );

    // Get lines for each journal
    for (const journal of journals) {
      const [lines]: any = await pool.query(
        'SELECT * FROM journal_entry_lines WHERE journal_entry_id = ?',
        [journal.id]
      );
      journal.lines = lines;
    }

    res.json({ success: true, data: journals });
  } catch (error) {
    console.error('Get journals error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch journals' });
  }
});

// Create journal entry
router.post('/', authenticate, requireAdminOrManager, async (req: AuthRequest, res: Response) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const { entry_date, description, reference_type, reference_id, lines } = req.body;
    const company_id = req.user!.company_id;
    const created_by = req.user!.id;

    if (!entry_date || !lines || lines.length < 2) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'Entry date and at least 2 lines required' });
    }

    // Validate balance
    const totalDebit = lines.reduce((sum: number, l: any) => sum + (parseFloat(l.debit) || 0), 0);
    const totalCredit = lines.reduce((sum: number, l: any) => sum + (parseFloat(l.credit) || 0), 0);

    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'Debit and credit must be equal' });
    }

    // Insert journal entry
    const [result]: any = await connection.query(
      'INSERT INTO journal_entries (company_id, reference_type, reference_id, entry_date, description, created_by) VALUES (?, ?, ?, ?, ?, ?)',
      [company_id, reference_type || null, reference_id || null, entry_date, description || null, created_by]
    );

    const journalId = result.insertId;

    // Insert lines
    for (const line of lines) {
      await connection.query(
        'INSERT INTO journal_entry_lines (journal_entry_id, account_code, account_name, debit, credit) VALUES (?, ?, ?, ?, ?)',
        [journalId, line.account_code, line.account_name, line.debit || 0, line.credit || 0]
      );
    }

    await connection.commit();
    res.status(201).json({ success: true, id: journalId, message: 'Journal entry created' });
  } catch (error) {
    await connection.rollback();
    console.error('Create journal error:', error);
    res.status(500).json({ success: false, message: 'Failed to create journal entry' });
  } finally {
    connection.release();
  }
});

// Delete journal
router.delete('/:id', authenticate, requireAdminOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const company_id = req.user!.company_id;

    await pool.query('DELETE FROM journal_entries WHERE id = ? AND company_id = ?', [id, company_id]);
    res.json({ success: true, message: 'Journal deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete journal' });
  }
});

export default router;