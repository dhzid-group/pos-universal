import { Router, Request, Response } from 'express';
import pool from '../config/database';
import { AuthRequest, authenticate, requireCompanyUser, requireHRStaff, requireAdminOrManager } from '../middleware/auth';
import { encrypt, decrypt, encryptFields, decryptFields, PAYROLL_ENCRYPTED_FIELDS } from '../utils/encryption';

const router = Router();

// Get all payroll records
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { period_year, period_month, status, user_id } = req.query;
    const company_id = req.user!.company_id;

    let query = `
      SELECT p.*, u.full_name, u.email, u.role, s.name as store_name
      FROM payroll p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN stores s ON u.store_id = s.id
      WHERE p.company_id = ?
    `;
    const params: any[] = [company_id];

    if (period_year) {
      query += ' AND p.period_year = ?';
      params.push(period_year);
    }
    if (period_month) {
      query += ' AND p.period_month = ?';
      params.push(period_month);
    }
    if (status) {
      query += ' AND p.status = ?';
      params.push(status);
    }
    if (user_id) {
      query += ' AND p.user_id = ?';
      params.push(user_id);
    }

    query += ' ORDER BY p.period_year DESC, p.period_month DESC, p.created_at DESC';

    const [payroll] = await pool.query(query, params) as any;
    
    // Decrypt sensitive fields
    const decryptedPayroll = payroll.map((record: any) => decryptFields(record, PAYROLL_ENCRYPTED_FIELDS));
    
    res.json({ success: true, data: decryptedPayroll });
  } catch (error) {
    console.error('Get payroll error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch payroll' });
  }
});

// Get single payroll record
router.get('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const company_id = req.user!.company_id;

    const [payroll] = await pool.query(
      `SELECT p.*, u.full_name, u.email, u.role, s.name as store_name
       FROM payroll p
       JOIN users u ON p.user_id = u.id
       LEFT JOIN stores s ON u.store_id = s.id
       WHERE p.id = ? AND p.company_id = ?`,
      [id, company_id]
    ) as any;

    if (payroll.length === 0) {
      return res.status(404).json({ success: false, message: 'Payroll record not found' });
    }

    // Decrypt sensitive fields
    const decryptedPayroll = decryptFields(payroll[0], PAYROLL_ENCRYPTED_FIELDS);
    
    res.json({ success: true, data: decryptedPayroll });
  } catch (error) {
    console.error('Get payroll error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch payroll' });
  }
});

// Auto-calculate payroll from attendance
router.post('/calculate', authenticate, requireHRStaff, async (req: AuthRequest, res: Response) => {
  try {
    const { user_id, period_month, period_year } = req.body;
    const company_id = req.user!.company_id;

    // Get user's base salary (we'll use a default if not in payroll yet)
    const [users] = await pool.query(
      'SELECT id, full_name, role FROM users WHERE id = ? AND company_id = ?',
      [user_id, company_id]
    ) as any;

    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Default base salary can be set here based on role
    const baseSalaries: Record<string, number> = {
      admin: 5000000,
      manager: 7000000,
      cashier: 3500000,
      warehouse_staff: 4000000,
      hr_staff: 4500000
    };

    const baseSalary = baseSalaries[users[0].role] || 3000000;

    // Calculate attendance for the month
    const [attendance] = await pool.query(
      `SELECT 
        COUNT(*) as total_days,
        SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present_days,
        SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) as late_days,
        SUM(CASE WHEN status = 'leave' THEN 1 ELSE 0 END) as leave_days,
        SUM(CASE WHEN status = 'sick' THEN 1 ELSE 0 END) as sick_days,
        SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent_days
       FROM attendance 
       WHERE user_id = ? AND MONTH(date) = ? AND YEAR(date) = ? AND company_id = ?`,
      [user_id, period_month, period_year, company_id]
    ) as any;

    // Calculate overtime (if present days > working days in month)
    const workingDays = 22; // Assuming 22 working days per month
    const overtimeDays = Math.max(0, (attendance[0].present_days || 0) - workingDays);
    const overtimePay = overtimeDays * (baseSalary / workingDays) * 1.5; // 1.5x daily rate

    // Calculate deductions for absences
    const dailyRate = baseSalary / workingDays;
    const absentDeductions = (attendance[0].absent_days || 0) * dailyRate;

    // Calculate allowances
    const bpjs = baseSalary * 0.02; // 2% BPJS
    const transportAllowance = 500000; // Fixed transport allowance

    const totalGross = baseSalary + overtimePay + transportAllowance;
    const totalNet = totalGross - absentDeductions - bpjs;

    res.json({
      success: true,
      data: {
        base_salary: baseSalary,
        overtime_pay: overtimePay,
        allowances: bpjs + transportAllowance,
        deductions: absentDeductions + bpjs,
        bonus: 0,
        total_gross: totalGross,
        total_net: totalNet,
        attendance_summary: attendance[0]
      }
    });
  } catch (error) {
    console.error('Calculate payroll error:', error);
    res.status(500).json({ success: false, message: 'Failed to calculate payroll' });
  }
});

// Create payroll record
router.post('/', authenticate, requireHRStaff, async (req: AuthRequest, res: Response) => {
  try {
    const { user_id, period_month, period_year, base_salary, allowances, deductions, overtime_pay, bonus, notes } = req.body;
    const company_id = req.user!.company_id;

    const totalGross = (base_salary || 0) + (overtime_pay || 0) + (bonus || 0);
    const totalNet = totalGross + (allowances || 0) - (deductions || 0);

    // Encrypt sensitive fields before storing
    const encryptedData = encryptFields({
      base_salary: String(base_salary),
      allowances: String(allowances),
      deductions: String(deductions),
      overtime_pay: String(overtime_pay),
      bonus: String(bonus),
      total_gross: String(totalGross),
      total_net: String(totalNet)
    }, PAYROLL_ENCRYPTED_FIELDS);

    const [result] = await pool.query(
      `INSERT INTO payroll (company_id, user_id, period_month, period_year, base_salary, allowances, deductions, overtime_pay, bonus, total_gross, total_net, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft')
       ON DUPLICATE KEY UPDATE 
         base_salary = VALUES(base_salary),
         allowances = VALUES(allowances),
         deductions = VALUES(deductions),
         overtime_pay = VALUES(overtime_pay),
         bonus = VALUES(bonus),
         total_gross = VALUES(total_gross),
         total_net = VALUES(total_net)`,
      [company_id, user_id, period_month, period_year, 
       encryptedData.base_salary, encryptedData.allowances, encryptedData.deductions, 
       encryptedData.overtime_pay, encryptedData.bonus, encryptedData.total_gross, encryptedData.total_net]
    ) as any;

    res.json({ success: true, id: result.insertId, message: 'Payroll record created' });
  } catch (error: any) {
    console.error('Create payroll error:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ success: false, message: 'Payroll for this period already exists' });
    }
    res.status(500).json({ success: false, message: 'Failed to create payroll record' });
  }
});

// Update payroll record
router.put('/:id', authenticate, requireHRStaff, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { base_salary, allowances, deductions, overtime_pay, bonus, total_gross, total_net, notes } = req.body;
    const company_id = req.user!.company_id;

    // Encrypt sensitive fields before storing
    const encryptedData = encryptFields({
      base_salary: String(base_salary),
      allowances: String(allowances),
      deductions: String(deductions),
      overtime_pay: String(overtime_pay),
      bonus: String(bonus),
      total_gross: String(total_gross),
      total_net: String(total_net)
    }, PAYROLL_ENCRYPTED_FIELDS);

    await pool.query(
      `UPDATE payroll SET 
        base_salary = ?, allowances = ?, deductions = ?, overtime_pay = ?, bonus = ?, 
        total_gross = ?, total_net = ?, notes = ?
       WHERE id = ? AND company_id = ?`,
      [encryptedData.base_salary, encryptedData.allowances, encryptedData.deductions, 
       encryptedData.overtime_pay, encryptedData.bonus, encryptedData.total_gross, 
       encryptedData.total_net, notes, id, company_id]
    ) as any;

    res.json({ success: true, message: 'Payroll record updated' });
  } catch (error) {
    console.error('Update payroll error:', error);
    res.status(500).json({ success: false, message: 'Failed to update payroll record' });
  }
});

// Approve payroll
router.put('/:id/approve', authenticate, requireAdminOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const company_id = req.user!.company_id;

    await pool.query(
      'UPDATE payroll SET status = ? WHERE id = ? AND company_id = ? AND status = ?',
      ['approved', id, company_id, 'draft']
    ) as any;

    res.json({ success: true, message: 'Payroll approved' });
  } catch (error) {
    console.error('Approve payroll error:', error);
    res.status(500).json({ success: false, message: 'Failed to approve payroll' });
  }
});

// Mark payroll as paid
router.put('/:id/paid', authenticate, requireAdminOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const company_id = req.user!.company_id;
    const { payment_date } = req.body;

    await pool.query(
      'UPDATE payroll SET status = ?, payment_date = ? WHERE id = ? AND company_id = ?',
      ['paid', payment_date || new Date(), id, company_id]
    ) as any;

    res.json({ success: true, message: 'Payroll marked as paid' });
  } catch (error) {
    console.error('Mark paid error:', error);
    res.status(500).json({ success: false, message: 'Failed to mark payroll as paid' });
  }
});

// Delete payroll record
router.delete('/:id', authenticate, requireHRStaff, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const company_id = req.user!.company_id;

    await pool.query(
      'DELETE FROM payroll WHERE id = ? AND company_id = ? AND status = ?',
      [id, company_id, 'draft']
    ) as any;

    res.json({ success: true, message: 'Payroll record deleted' });
  } catch (error) {
    console.error('Delete payroll error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete payroll record' });
  }
});

// Get payroll summary
router.get('/summary/overview', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const company_id = req.user!.company_id;
    const { period_month, period_year } = req.query;

    // Get counts only (encrypted fields can't be summed in DB)
    const [summary] = await pool.query(
      `SELECT 
        COUNT(*) as total_payroll,
        SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as draft_count,
        SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved_count,
        SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) as paid_count
       FROM payroll 
       WHERE company_id = ?
       ${period_month ? 'AND period_month = ?' : ''}
       ${period_year ? 'AND period_year = ?' : ''}`,
      [company_id, ...(period_month ? [period_month] : []), ...(period_year ? [period_year] : [])]
    ) as any;

    // Get all records and decrypt for totals
    const [allPayroll] = await pool.query(
      `SELECT base_salary, total_gross, total_net, allowances, deductions, overtime_pay, bonus 
       FROM payroll WHERE company_id = ?
       ${period_month ? 'AND period_month = ?' : ''}
       ${period_year ? 'AND period_year = ?' : ''}`,
      [company_id, ...(period_month ? [period_month] : []), ...(period_year ? [period_year] : [])]
    ) as any;

    // Decrypt and sum
    let totals = { total_base_salary: 0, total_gross: 0, total_net: 0, total_allowances: 0, total_deductions: 0, total_overtime: 0, total_bonus: 0 };
    allPayroll.forEach((record: any) => {
      const decrypted = decryptFields(record, PAYROLL_ENCRYPTED_FIELDS);
      totals.total_base_salary += Number(decrypted.base_salary) || 0;
      totals.total_gross += Number(decrypted.total_gross) || 0;
      totals.total_net += Number(decrypted.total_net) || 0;
      totals.total_allowances += Number(decrypted.allowances) || 0;
      totals.total_deductions += Number(decrypted.deductions) || 0;
      totals.total_overtime += Number(decrypted.overtime_pay) || 0;
      totals.total_bonus += Number(decrypted.bonus) || 0;
    });

    res.json({ success: true, data: { ...summary[0], ...totals } });
  } catch (error) {
    console.error('Payroll summary error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch payroll summary' });
  }
});

export default router;