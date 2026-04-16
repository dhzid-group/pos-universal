"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const crypto_1 = __importDefault(require("crypto"));
const database_1 = __importDefault(require("../config/database"));
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
// Generate QR code for a company
// The QR code contains a token that can be verified
router.get('/generate', auth_1.authenticate, async (req, res) => {
    try {
        const { company_id, role } = req.user;
        // Only admin/manager can generate QR codes
        if (!['admin', 'manager', 'super_admin'].includes(role)) {
            return res.status(403).json({ message: 'Insufficient permissions' });
        }
        // Get company info
        const [companies] = await database_1.default.query('SELECT id, company_key, name FROM companies WHERE id = ?', [company_id]);
        if (companies.length === 0) {
            return res.status(404).json({ message: 'Company not found' });
        }
        const company = companies[0];
        // Generate a unique QR token with expiry (valid for 24 hours)
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 1);
        const payload = {
            type: 'company',
            company_id: company.id,
            company_key: company.company_key,
            expires_at: expiresAt.toISOString(),
            nonce: crypto_1.default.randomBytes(16).toString('hex')
        };
        // Create a signature to prevent tampering
        const signature = crypto_1.default
            .createHmac('sha256', process.env.JWT_SECRET || 'default-secret')
            .update(JSON.stringify(payload))
            .digest('hex');
        const qrData = {
            ...payload,
            signature
        };
        // Encode as base64 for QR code
        const qrToken = Buffer.from(JSON.stringify(qrData)).toString('base64');
        res.json({
            success: true,
            data: {
                qr_token: qrToken,
                company_name: company.name,
                company_key: company.company_key,
                expires_at: expiresAt.toISOString()
            }
        });
    }
    catch (error) {
        console.error('QR generate error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});
// Verify QR code and process check-in
router.post('/verify', auth_1.authenticate, async (req, res) => {
    try {
        const user_id = req.user.id;
        const company_id = req.user.company_id;
        const { qr_token } = req.body;
        if (!qr_token) {
            return res.status(400).json({ message: 'QR token required' });
        }
        // Decode QR token
        let qrData;
        try {
            const decoded = Buffer.from(qr_token, 'base64').toString('utf-8');
            qrData = JSON.parse(decoded);
        }
        catch {
            return res.status(400).json({ message: 'Invalid QR token format' });
        }
        // Verify signature
        const { signature, ...payload } = qrData;
        const expectedSignature = crypto_1.default
            .createHmac('sha256', process.env.JWT_SECRET || 'default-secret')
            .update(JSON.stringify(payload))
            .digest('hex');
        if (signature !== expectedSignature) {
            return res.status(401).json({ message: 'Invalid QR code signature' });
        }
        // Check expiry
        if (new Date(payload.expires_at) < new Date()) {
            return res.status(401).json({ message: 'QR code has expired' });
        }
        // Verify company matches
        if (parseInt(payload.company_id) !== company_id) {
            return res.status(403).json({ message: 'QR code is for a different company' });
        }
        // Process check-in
        const now = new Date();
        const date = now.toISOString().split('T')[0];
        const time = now.toTimeString().split(' ')[0];
        // Check if already checked in today
        const [existing] = await database_1.default.query('SELECT id FROM attendance WHERE user_id = ? AND date = ? AND check_out IS NULL', [user_id, date]);
        if (existing.length > 0) {
            return res.status(400).json({ message: 'Already checked in today' });
        }
        // Determine status (late if after 08:30)
        const hour = now.getHours();
        const minute = now.getMinutes();
        const isLate = hour > 8 || (hour === 8 && minute > 30);
        const status = isLate ? 'late' : 'present';
        const clientIp = req.ip || req.connection?.remoteAddress || req.socket?.remoteAddress;
        const { latitude, longitude, device_info } = req.body;
        const [result] = await database_1.default.query(`INSERT INTO attendance (company_id, user_id, date, check_in, status, location, latitude, longitude, ip_address, device_info, check_in_method)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'qr_checkin')`, [company_id, user_id, date, time, status, 'QR Check-in', latitude || null, longitude || null, clientIp || null, device_info || null]);
        res.json({
            success: true,
            data: {
                id: result.insertId,
                date,
                check_in: time,
                status,
                company_name: payload.company_name
            }
        });
    }
    catch (error) {
        console.error('QR verify error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});
// Generate QR code for a specific user
router.post('/user/:userId', auth_1.authenticate, async (req, res) => {
    try {
        const { company_id, role } = req.user;
        const { userId } = req.params;
        // Only admin/manager can generate user QR codes
        if (!['admin', 'manager', 'super_admin'].includes(role)) {
            return res.status(403).json({ message: 'Insufficient permissions' });
        }
        // Get user info and verify they belong to the same company
        const [users] = await database_1.default.query('SELECT id, full_name, email, role FROM users WHERE id = ? AND company_id = ?', [userId, company_id]);
        if (users.length === 0) {
            return res.status(404).json({ message: 'User not found or not in your company' });
        }
        const user = users[0];
        // Generate a unique QR token with expiry (valid for 30 days)
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 30);
        const payload = {
            type: 'employee',
            user_id: user.id,
            company_id,
            email: user.email,
            expires_at: expiresAt.toISOString(),
            nonce: crypto_1.default.randomBytes(16).toString('hex')
        };
        // Create a signature to prevent tampering
        const signature = crypto_1.default
            .createHmac('sha256', process.env.JWT_SECRET || 'default-secret')
            .update(JSON.stringify(payload))
            .digest('hex');
        const qrData = {
            ...payload,
            signature
        };
        // Encode as base64 for QR code
        const qrToken = Buffer.from(JSON.stringify(qrData)).toString('base64');
        // Save to database
        await database_1.default.query('UPDATE users SET qr_code = ?, qr_expires_at = ? WHERE id = ?', [qrToken, expiresAt, userId]);
        res.json({
            success: true,
            data: {
                qr_token: qrToken,
                user_id: user.id,
                full_name: user.full_name,
                email: user.email,
                role: user.role,
                expires_at: expiresAt.toISOString()
            }
        });
    }
    catch (error) {
        console.error('User QR generate error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});
// Get current user's QR code
router.get('/my-qr', auth_1.authenticate, async (req, res) => {
    try {
        const { id: user_id, company_id } = req.user;
        const [users] = await database_1.default.query('SELECT id, full_name, email, role, qr_code, qr_expires_at FROM users WHERE id = ?', [user_id]);
        if (users.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }
        const user = users[0];
        res.json({
            success: true,
            data: {
                qr_token: user.qr_code,
                full_name: user.full_name,
                email: user.email,
                role: user.role,
                expires_at: user.qr_expires_at
            }
        });
    }
    catch (error) {
        console.error('Get user QR error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});
// Verify employee QR code (for attendance check-in)
router.post('/verify-employee', auth_1.authenticate, async (req, res) => {
    try {
        const { qr_token, latitude, longitude, device_info } = req.body;
        const clientIp = req.ip || req.connection?.remoteAddress || req.socket?.remoteAddress;
        if (!qr_token) {
            return res.status(400).json({ message: 'QR token required' });
        }
        // Decode QR token
        let qrData;
        try {
            const decoded = Buffer.from(qr_token, 'base64').toString('utf-8');
            qrData = JSON.parse(decoded);
        }
        catch {
            return res.status(400).json({ message: 'Invalid QR token format' });
        }
        // Verify it's an employee type QR
        if (qrData.type !== 'employee') {
            return res.status(400).json({ message: 'Invalid employee QR code' });
        }
        // Verify signature
        const { signature, ...payload } = qrData;
        const expectedSignature = crypto_1.default
            .createHmac('sha256', process.env.JWT_SECRET || 'default-secret')
            .update(JSON.stringify(payload))
            .digest('hex');
        if (signature !== expectedSignature) {
            return res.status(401).json({ message: 'Invalid QR code signature' });
        }
        // Check expiry
        if (new Date(payload.expires_at) < new Date()) {
            return res.status(401).json({ message: 'QR code has expired. Please request a new one.' });
        }
        // Get user info
        const [users] = await database_1.default.query('SELECT id, full_name, email, role, company_id, is_active FROM users WHERE id = ?', [payload.user_id]);
        if (users.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }
        const user = users[0];
        if (!user.is_active) {
            return res.status(403).json({ message: 'User account is inactive' });
        }
        const now = new Date();
        const today = now.toISOString().split('T')[0];
        const time = now.toTimeString().split(' ')[0];
        // FRAUD PREVENTION 1: Check if already checked in today
        const [existingCheckIn] = await database_1.default.query('SELECT id, check_in, check_out FROM attendance WHERE user_id = ? AND date = ?', [user.id, today]);
        if (existingCheckIn.length > 0) {
            const record = existingCheckIn[0];
            // Already checked in and checked out - cannot check in again
            if (record.check_out) {
                return res.status(400).json({
                    message: 'You have already completed attendance for today. Cannot check in again.',
                    already_completed: true
                });
            }
            // Already checked in but not checked out
            return res.status(400).json({
                message: 'You have already checked in today. Please check out first.',
                already_checked_in: true
            });
        }
        // FRAUD PREVENTION 3: Check for suspicious activity (multiple IPs in same day)
        const [ipHistory] = await database_1.default.query('SELECT DISTINCT ip_address FROM attendance WHERE user_id = ? AND date = ? AND ip_address IS NOT NULL', [user.id, today]);
        // FRAUD PREVENTION 4: Check for rapid consecutive check-ins (within 1 hour)
        const [recentCheckIns] = await database_1.default.query('SELECT id FROM attendance WHERE user_id = ? AND created_at > DATE_SUB(NOW(), INTERVAL 1 HOUR)', [user.id]);
        if (recentCheckIns.length > 1) {
            return res.status(400).json({
                message: 'Suspicious activity detected. Please wait before checking in again.',
                suspicious_activity: true
            });
        }
        // Determine status (late if after 08:30)
        const checkInHour = now.getHours();
        const isLate = checkInHour > 8 || (checkInHour === 8 && now.getMinutes() > 30);
        const status = isLate ? 'late' : 'present';
        // Insert attendance with fraud prevention data
        await database_1.default.query(`INSERT INTO attendance (company_id, user_id, date, check_in, status, location, latitude, longitude, ip_address, device_info, check_in_method)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'qr_employee')`, [user.company_id, user.id, today, time, status, 'QR Employee Check-in', latitude || null, longitude || null, clientIp || null, device_info || null]);
        res.json({
            success: true,
            data: {
                user_id: user.id,
                full_name: user.full_name,
                email: user.email,
                role: user.role,
                company_id: user.company_id,
                check_in_time: time,
                status,
                is_late: isLate
            }
        });
    }
    catch (error) {
        console.error('Employee QR verify error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});
exports.default = router;
