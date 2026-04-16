import { Router, Request, Response } from 'express';
import pool from '../config/database';
import { AuthRequest, authenticate, requireCompanyUser } from '../middleware/auth';
import { sendWebSocketNotification, sendCompanyNotification } from '../services/notificationService';

const router = Router();

// Register device/endpoint for Web Push
router.post('/register-device', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { push_endpoint, push_keys } = req.body;
    const user_id = req.user!.id;
    const company_id = req.user!.company_id;

    if (!push_endpoint) {
      return res.status(400).json({ success: false, message: 'Push endpoint is required' });
    }

    const [result]: any = await pool.query(
      `INSERT INTO user_device_tokens (user_id, company_id, device_token, device_type)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE device_token = VALUES(device_token), updated_at = NOW()`,
      [user_id, company_id, JSON.stringify({ endpoint: push_endpoint, keys: push_keys }), 'web_push']
    );

    res.json({ success: true, message: 'Push device registered' });
  } catch (error) {
    console.error('Register device error:', error);
    res.status(500).json({ success: false, message: 'Failed to register device' });
  }
});

// Send WebSocket notification to specific user
router.post('/send-to-user', authenticate, requireCompanyUser, async (req: AuthRequest, res: Response) => {
  try {
    const { user_id, title, message, type, data } = req.body;
    const company_id = req.user!.company_id;

    if (!user_id || !title || !message) {
      return res.status(400).json({ success: false, message: 'User ID, title, and message are required' });
    }

    // Save notification to database
    await pool.query(
      `INSERT INTO company_notifications (company_id, user_id, type, title, message)
       VALUES (?, ?, ?, ?, ?)`,
      [company_id, user_id, type || 'system', title, message]
    );

    // Send via WebSocket
    await sendWebSocketNotification(user_id, {
      id: Date.now(),
      title,
      message,
      type: type || 'system',
      data: data || {},
      timestamp: new Date().toISOString()
    });

    res.json({ success: true, message: 'Notification sent via WebSocket' });
  } catch (error) {
    console.error('Send to user error:', error);
    res.status(500).json({ success: false, message: 'Failed to send notification' });
  }
});

// Send notification to all users in company
router.post('/send-to-company', authenticate, requireCompanyUser, async (req: AuthRequest, res: Response) => {
  try {
    const { title, message, type, data } = req.body;
    const company_id = req.user!.company_id;

    if (!title || !message) {
      return res.status(400).json({ success: false, message: 'Title and message are required' });
    }

    // Save notification
    await pool.query(
      `INSERT INTO company_notifications (company_id, type, title, message)
       VALUES (?, ?, ?, ?)`,
      [company_id, type || 'system', title, message]
    );

    // Send via WebSocket to company room
    await sendCompanyNotification(company_id, {
      id: Date.now(),
      title,
      message,
      type: type || 'system',
      data: data || {},
      timestamp: new Date().toISOString()
    });

    res.json({ success: true, message: 'Notification sent to company via WebSocket' });
  } catch (error) {
    console.error('Send to company error:', error);
    res.status(500).json({ success: false, message: 'Failed to send notification' });
  }
});

// Get unread notification count
router.get('/unread-count', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const user_id = req.user!.id;
    const company_id = req.user!.company_id;

    const [count]: any = await pool.query(
      `SELECT COUNT(*) as unread FROM company_notifications 
       WHERE company_id = ? AND (user_id = ? OR user_id IS NULL) AND is_read = FALSE`,
      [company_id, user_id]
    );

    res.json({ success: true, data: { unread: count[0].unread } });
  } catch (error) {
    console.error('Get unread count error:', error);
    res.status(500).json({ success: false, message: 'Failed to get unread count' });
  }
});

// Mark notification as read
router.put('/:id/read', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const company_id = req.user!.company_id;

    await pool.query(
      'UPDATE company_notifications SET is_read = TRUE, read_at = NOW() WHERE id = ? AND company_id = ?',
      [id, company_id]
    );

    res.json({ success: true, message: 'Notification marked as read' });
  } catch (error) {
    console.error('Mark read error:', error);
    res.status(500).json({ success: false, message: 'Failed to mark notification as read' });
  }
});

// Mark all notifications as read
router.post('/mark-all-read', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const user_id = req.user!.id;
    const company_id = req.user!.company_id;

    await pool.query(
      `UPDATE company_notifications 
       SET is_read = TRUE, read_at = NOW() 
       WHERE company_id = ? AND (user_id = ? OR user_id IS NULL) AND is_read = FALSE`,
      [company_id, user_id]
    );

    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    console.error('Mark all read error:', error);
    res.status(500).json({ success: false, message: 'Failed to mark all as read' });
  }
});

// Get notifications list
router.get('/list', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const user_id = req.user!.id;
    const company_id = req.user!.company_id;
    const { page = 1, limit = 20 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const [notifications]: any = await pool.query(
      `SELECT * FROM company_notifications 
       WHERE company_id = ? AND (user_id = ? OR user_id IS NULL)
       ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [company_id, user_id, Number(limit), offset]
    );

    const [countResult]: any = await pool.query(
      `SELECT COUNT(*) as total FROM company_notifications 
       WHERE company_id = ? AND (user_id = ? OR user_id IS NULL)`,
      [company_id, user_id]
    );

    res.json({
      success: true,
      data: notifications,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: countResult[0].total,
        totalPages: Math.ceil(countResult[0].total / Number(limit))
      }
    });
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({ success: false, message: 'Failed to get notifications' });
  }
});

// Test WebSocket notification
router.post('/test', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const user_id = req.user!.id;
    
    await sendWebSocketNotification(user_id, {
      id: Date.now(),
      title: 'Test Notification',
      message: 'This is a test notification from Universal POS (Open Source - WebSocket)',
      type: 'test',
      data: {},
      timestamp: new Date().toISOString()
    });

    res.json({ success: true, message: 'Test WebSocket notification sent' });
  } catch (error) {
    console.error('Test notification error:', error);
    res.status(500).json({ success: false, message: 'Failed to send test notification' });
  }
});

export default router;