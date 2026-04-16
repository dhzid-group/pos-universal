import { Router, Request, Response } from 'express';
import pool from '../config/database';
import { authenticate, requireCompanyUser, AuthRequest } from '../middleware/auth';

const router = Router();

// Get all schedules for a company, optionally filtered by user_id or day_of_week
router.get('/', authenticate, requireCompanyUser, async (req: AuthRequest, res) => {
  try {
    const company_id = req.user!.company_id;
    const { user_id, day_of_week } = req.query;

    let query = `
      SELECT es.*, u.full_name as employee_name
      FROM employee_schedules es
      JOIN users u ON es.user_id = u.id
      WHERE es.company_id = ?
    `;
    const params: any[] = [company_id];

    if (user_id) {
      query += ' AND es.user_id = ?';
      params.push(user_id);
    }

    if (day_of_week) {
      query += ' AND es.day_of_week = ?';
      params.push(day_of_week);
    }

    query += ' ORDER BY es.day_of_week ASC, es.shift_start ASC, u.full_name ASC';

    const [schedules]: any = await pool.query(query, params);

    res.json({ success: true, data: schedules });
  } catch (error) {
    console.error('Get employee schedules error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch employee schedules' });
  }
});

// Get a single schedule by ID
router.get('/:id', authenticate, requireCompanyUser, async (req: AuthRequest, res) => {
  try {
    const company_id = req.user!.company_id;
    const scheduleId = req.params.id;

    const [schedules]: any = await pool.query(
      'SELECT es.*, u.full_name as employee_name FROM employee_schedules es JOIN users u ON es.user_id = u.id WHERE es.id = ? AND es.company_id = ?',
      [scheduleId, company_id]
    );

    if (schedules.length === 0) {
      return res.status(404).json({ success: false, message: 'Schedule not found' });
    }

    res.json({ success: true, data: schedules[0] });
  } catch (error) {
    console.error('Get employee schedule error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch employee schedule' });
  }
});

// Create a new employee schedule
router.post('/', authenticate, requireCompanyUser, async (req: AuthRequest, res) => {
  try {
    const company_id = req.user!.company_id;
    const { user_id, day_of_week, shift_start, shift_end } = req.body;

    if (!user_id || !day_of_week || !shift_start || !shift_end) {
      return res.status(400).json({ success: false, message: 'User ID, day of week, shift start, and shift end are required' });
    }

    // Check if a schedule for this user and day already exists
    const [existingSchedules]: any = await pool.query(
      'SELECT id FROM employee_schedules WHERE company_id = ? AND user_id = ? AND day_of_week = ?',
      [company_id, user_id, day_of_week]
    );

    if (existingSchedules.length > 0) {
      return res.status(400).json({ success: false, message: 'A schedule for this employee on this day already exists. Please update the existing one.' });
    }

    const [result]: any = await pool.query(
      `INSERT INTO employee_schedules (company_id, user_id, day_of_week, shift_start, shift_end)
       VALUES (?, ?, ?, ?, ?)`,
      [company_id, user_id, day_of_week, shift_start, shift_end]
    );

    res.status(201).json({
      success: true,
      data: { id: result.insertId, user_id, day_of_week, shift_start, shift_end }
    });
  } catch (error) {
    console.error('Create employee schedule error:', error);
    res.status(500).json({ success: false, message: 'Failed to create employee schedule' });
  }
});

// Update an employee schedule
router.put('/:id', authenticate, requireCompanyUser, async (req: AuthRequest, res) => {
  try {
    const company_id = req.user!.company_id;
    const scheduleId = req.params.id;
    const { user_id, day_of_week, shift_start, shift_end } = req.body;

    if (!user_id || !day_of_week || !shift_start || !shift_end) {
      return res.status(400).json({ success: false, message: 'User ID, day of week, shift start, and shift end are required' });
    }

    // Check if the schedule belongs to the company
    const [existingScheduleCheck]: any = await pool.query(
      'SELECT id FROM employee_schedules WHERE id = ? AND company_id = ?',
      [scheduleId, company_id]
    );

    if (existingScheduleCheck.length === 0) {
      return res.status(404).json({ success: false, message: 'Schedule not found or does not belong to your company' });
    }

    // Check for conflicting schedule (excluding the current one being updated)
    const [conflictingSchedules]: any = await pool.query(
      'SELECT id FROM employee_schedules WHERE company_id = ? AND user_id = ? AND day_of_week = ? AND id != ?',
      [company_id, user_id, day_of_week, scheduleId]
    );

    if (conflictingSchedules.length > 0) {
        return res.status(400).json({ success: false, message: 'Another schedule for this employee on this day already exists.' });
    }


    const [result]: any = await pool.query(
      `UPDATE employee_schedules 
       SET user_id = ?, day_of_week = ?, shift_start = ?, shift_end = ?
       WHERE id = ? AND company_id = ?`,
      [user_id, day_of_week, shift_start, shift_end, scheduleId, company_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Schedule not found or no changes made' });
    }

    res.json({ success: true, message: 'Employee schedule updated successfully' });
  } catch (error) {
    console.error('Update employee schedule error:', error);
    res.status(500).json({ success: false, message: 'Failed to update employee schedule' });
  }
});

// Delete an employee schedule
router.delete('/:id', authenticate, requireCompanyUser, async (req: AuthRequest, res) => {
  try {
    const company_id = req.user!.company_id;
    const scheduleId = req.params.id;

    const [result]: any = await pool.query(
      'DELETE FROM employee_schedules WHERE id = ? AND company_id = ?',
      [scheduleId, company_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Schedule not found or does not belong to your company' });
    }

    res.json({ success: true, message: 'Employee schedule deleted successfully' });
  } catch (error) {
    console.error('Delete employee schedule error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete employee schedule' });
  }
});

export default router;