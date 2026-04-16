"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
router.use(auth_1.authenticate, auth_1.requireCompanyUser);
// Get user notifications
router.get('/', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const { unread_only, type, page = 1, limit = 50 } = req.query;
        let query = `
      SELECT n.*, u.full_name as sender_name
      FROM company_notifications n
      LEFT JOIN users u ON n.sender_id = u.id
      WHERE n.company_id = ? AND (n.user_id = ? OR n.user_id IS NULL)
    `;
        const params = [company_id, req.user.id];
        if (unread_only === 'true') {
            query += ' AND n.is_read = FALSE';
        }
        if (type) {
            query += ' AND n.type = ?';
            params.push(type);
        }
        query += ' ORDER BY n.created_at DESC';
        if (page && limit) {
            const offset = (parseInt(page) - 1) * parseInt(limit);
            query += ` LIMIT ${limit} OFFSET ${offset}`;
        }
        const [notifications] = await pool.query(query, params);
        const [unreadCount] = await pool.query(`SELECT COUNT(*) as count FROM company_notifications WHERE company_id = ? AND user_id = ? AND is_read = FALSE`, [company_id, req.user.id]);
        res.json({
            success: true,
            data: notifications,
            unread_count: unreadCount[0].count
        });
    }
    catch (error) {
        console.error('Get notifications error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch notifications' });
    }
});
// Mark notification as read
router.put('/:id/read', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const notificationId = parseInt(req.params.id);
        await pool.query(`UPDATE company_notifications SET is_read = TRUE, read_at = NOW() WHERE id = ? AND company_id = ?`, [notificationId, company_id]);
        res.json({ success: true, message: 'Notification marked as read' });
    }
    catch (error) {
        console.error('Mark notification read error:', error);
        res.status(500).json({ success: false, message: 'Failed to mark notification as read' });
    }
});
// Mark all as read
router.put('/mark-all-read', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        await pool.query(`UPDATE company_notifications SET is_read = TRUE, read_at = NOW() WHERE company_id = ? AND user_id = ?`, [company_id, req.user.id]);
        res.json({ success: true, message: 'All notifications marked as read' });
    }
    catch (error) {
        console.error('Mark all read error:', error);
        res.status(500).json({ success: false, message: 'Failed to mark all as read' });
    }
});
// Create notification (internal use)
router.post('/', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const { user_id, type, title, message, data, sender_id } = req.body;
        const [result] = await pool.query(`INSERT INTO company_notifications (company_id, user_id, type, title, message, data, sender_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`, [company_id, user_id || null, type, title, message, JSON.stringify(data || {}), sender_id || req.user.id]);
        // Broadcast via WebSocket
        const io = (await Promise.resolve().then(() => __importStar(require('../index')))).io;
        io.to(`company-${company_id}`).emit('notification', {
            id: result.insertId,
            user_id,
            type,
            title,
            message,
            created_at: new Date().toISOString()
        });
        res.json({ success: true, data: { notification_id: result.insertId } });
    }
    catch (error) {
        console.error('Create notification error:', error);
        res.status(500).json({ success: false, message: 'Failed to create notification' });
    }
});
// Get notification preferences
router.get('/preferences', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const user_id = req.user.id;
        const [prefs] = await pool.query(`SELECT * FROM user_notification_preferences WHERE company_id = ? AND user_id = ?`, [company_id, user_id]);
        const preferences = prefs.length > 0 ? prefs[0] : {
            notify_low_stock: true,
            notify_transfer: true,
            notify_returns: true,
            notify_attendance: true,
            notify_daily_report: false,
            notify_sales_target: true
        };
        res.json({ success: true, data: preferences });
    }
    catch (error) {
        console.error('Get notification preferences error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch preferences' });
    }
});
// Update notification preferences
router.put('/preferences', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const user_id = req.user.id;
        const prefs = req.body;
        await pool.query(`INSERT INTO user_notification_preferences 
       (company_id, user_id, notify_low_stock, notify_transfer, notify_returns, notify_attendance, notify_daily_report, notify_sales_target)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
       notify_low_stock = VALUES(notify_low_stock),
       notify_transfer = VALUES(notify_transfer),
       notify_returns = VALUES(notify_returns),
       notify_attendance = VALUES(notify_attendance),
       notify_daily_report = VALUES(notify_daily_report),
       notify_sales_target = VALUES(notify_sales_target)`, [company_id, user_id, prefs.notify_low_stock, prefs.notify_transfer, prefs.notify_returns, prefs.notify_attendance, prefs.notify_daily_report, prefs.notify_sales_target]);
        res.json({ success: true, message: 'Preferences updated' });
    }
    catch (error) {
        console.error('Update preferences error:', error);
        res.status(500).json({ success: false, message: 'Failed to update preferences' });
    }
});
exports.default = router;
