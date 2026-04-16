"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const database_1 = __importDefault(require("../config/database"));
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
// Check-in
router.post('/checkin', auth_1.authenticate, async (req, res) => {
    try {
        const user_id = req.user.id;
        const company_id = req.user.company_id;
        const { location, latitude, longitude } = req.body;
        const now = new Date();
        const date = now.toISOString().split('T')[0];
        const time = now.toTimeString().split(' ')[0];
        // Check if already checked in today
        const [existing] = await database_1.default.query('SELECT id FROM attendance WHERE user_id = ? AND date = ? AND check_out_time IS NULL', [user_id, date]);
        if (existing.length > 0) {
            return res.status(400).json({ message: 'Already checked in today' });
        }
        // Determine status (late if after 08:30)
        const hour = now.getHours();
        const minute = now.getMinutes();
        const isLate = hour > 8 || (hour === 8 && minute > 30);
        const status = isLate ? 'late' : 'present';
        const [result] = await database_1.default.query(`INSERT INTO attendance (company_id, user_id, date, check_in_time, status, location, latitude, longitude)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [company_id, user_id, date, time, status, location || null, latitude || null, longitude || null]);
        res.status(201).json({
            success: true,
            data: {
                id: result.insertId,
                date,
                check_in: time, // Keep as check_in for frontend consistency
                status
            }
        });
    }
    catch (error) {
        console.error('Check-in error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});
// Check-out
router.post('/checkout', auth_1.authenticate, async (req, res) => {
    try {
        const user_id = req.user.id;
        const company_id = req.user.company_id;
        const now = new Date();
        const date = now.toISOString().split('T')[0];
        const time = now.toTimeString().split(' ')[0];
        // Find today's check-in record
        const [records] = await database_1.default.query('SELECT id FROM attendance WHERE user_id = ? AND date = ? AND check_out_time IS NULL', [user_id, date]);
        if (records.length === 0) {
            return res.status(400).json({ message: 'No check-in record found for today' });
        }
        await database_1.default.query('UPDATE attendance SET check_out_time = ? WHERE id = ?', [time, records[0].id]);
        res.json({
            success: true,
            data: {
                date,
                check_out: time // Keep as check_out for frontend consistency
            }
        });
    }
    catch (error) {
        console.error('Check-out error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});
// Get attendance records
router.get('/', auth_1.authenticate, async (req, res) => {
    try {
        const company_id = req.user.company_id;
        const user_id = req.user.id;
        const role = req.user.role;
        const { date, user: userId, page = 1, limit = 20 } = req.query;
        let query = `
      SELECT a.*, u.full_name, u.role as user_role
      FROM attendance a
      JOIN users u ON a.user_id = u.id
      WHERE a.company_id = ?
    `;
        const params = [company_id];
        if (date) {
            query += ' AND a.date = ?';
            params.push(date);
        }
        if (userId) {
            query += ' AND a.user_id = ?';
            params.push(userId);
        }
        // Non-admin can only see their own records
        if (role !== 'admin' && role !== 'super_admin' && role !== 'manager' && role !== 'hr_staff') {
            query += ' AND a.user_id = ?';
            params.push(user_id);
        }
        query += ' ORDER BY a.date DESC, a.check_in_time DESC';
        // Pagination
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        query += ' LIMIT ? OFFSET ?';
        params.push(limitNum, (pageNum - 1) * limitNum);
        const [records] = await database_1.default.query(query, params);
        // Map records to match frontend expectations (check_in, check_out)
        const mappedRecords = records.map((record) => ({
            ...record,
            check_in: record.check_in_time, // Map to check_in
            check_out: record.check_out_time, // Map to check_out
        }));
        // Get total count
        let countQuery = 'SELECT COUNT(*) as total FROM attendance WHERE company_id = ?';
        const countParams = [company_id];
        if (date) {
            countQuery += ' AND date = ?';
            countParams.push(date);
        }
        if (userId) {
            countQuery += ' AND user_id = ?';
            countParams.push(userId);
        }
        const [countResult] = await database_1.default.query(countQuery, countParams);
        const total = countResult[0].total;
        res.json({
            success: true,
            data: mappedRecords,
            pagination: {
                page: pageNum,
                limit: limitNum,
                total,
                totalPages: Math.ceil(total / limitNum)
            }
        });
    }
    catch (error) {
        console.error('Get attendance error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});
// Get attendance summary
router.get('/summary', auth_1.authenticate, async (req, res) => {
    try {
        const { company_id } = req.user;
        const { month, year } = req.query;
        // Get attendance counts
        let query = `
      SELECT 
        COUNT(*) as total_records,
        SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present_count,
        SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) as late_count,
        SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent_count,
        SUM(CASE WHEN status = 'leave' THEN 1 ELSE 0 END) as leave_count,
        SUM(CASE WHEN status = 'sick' THEN 1 ELSE 0 END) as sick_count
      FROM attendance
      WHERE company_id = ?
    `;
        const params = [company_id];
        if (month && year) {
            query += ' AND MONTH(date) = ? AND YEAR(date) = ?';
            params.push(month, year);
        }
        const [summary] = await database_1.default.query(query, params);
        // Get actual total employees for the company
        const [userCountResult] = await database_1.default.query('SELECT COUNT(DISTINCT id) as total FROM users WHERE company_id = ? AND is_active = 1', [company_id]);
        // Ensure all counts are defined, default to 0
        const summaryData = {
            total_employees: userCountResult[0]?.total || 0,
            present_count: summary[0].present_count || 0,
            late_count: summary[0].late_count || 0,
            absent_count: summary[0].absent_count || 0,
            leave_count: summary[0].leave_count || 0,
            sick_count: summary[0].sick_count || 0,
        };
        res.json({
            success: true,
            data: summaryData
        });
    }
    catch (error) {
        console.error('Get summary error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});
// Get user's attendance status for today
router.get('/my-status', auth_1.authenticate, async (req, res) => {
    try {
        const user_id = req.user.id;
        const company_id = req.user.company_id;
        const today = new Date().toISOString().split('T')[0];
        const [records] = await database_1.default.query('SELECT * FROM attendance WHERE user_id = ? AND date = ?', [user_id, today]);
        if (records.length === 0) {
            return res.json({
                success: true,
                data: { checked_in: false, checked_out: false, check_in_time: null, check_out_time: null, status: null }
            });
        }
        const record = records[0];
        res.json({
            success: true,
            data: {
                checked_in: !!record.check_in_time,
                checked_out: !!record.check_out_time,
                check_in_time: record.check_in_time,
                check_out_time: record.check_out_time,
                status: record.status
            }
        });
    }
    catch (error) {
        console.error('Get status error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});
exports.default = router;
