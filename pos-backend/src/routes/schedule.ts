import { Router } from 'express';
import { AuthRequest, authenticate, requireCompanyUser } from '../middleware/auth';

const router = Router();

// Get all schedule events
router.get('/', authenticate, requireCompanyUser, async (req: AuthRequest, res) => {
  try {
    const pool = (await import('../config/database')).default;
    const company_id = req.user!.company_id;
    const { type, status, search, start_date, end_date } = req.query;

    let query = `
      SELECT * FROM schedule_events 
      WHERE company_id = ?
    `;
    const params: any[] = [company_id];

    if (type && type !== 'all') {
      query += ' AND type = ?';
      params.push(type);
    }

    if (status && status !== 'all') {
      query += ' AND status = ?';
      params.push(status);
    }

    if (search) {
      query += ' AND (title LIKE ? OR customer_name LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    if (start_date) {
      query += ' AND event_date >= ?';
      params.push(start_date);
    }

    if (end_date) {
      query += ' AND event_date <= ?';
      params.push(end_date);
    }

    query += ' ORDER BY event_date ASC, start_time ASC';

    const [events]: any = await pool.query(query, params);

    // Parse products JSON and format event_date
    const parsedEvents = events.map((event: any) => {
      // Ensure event_date is a string in YYYY-MM-DD format
      let eventDate = event.event_date;
      if (eventDate instanceof Date) {
        eventDate = eventDate.toISOString().split('T')[0];
      } else if (eventDate) {
        eventDate = String(eventDate).split(' ')[0]; // Handle any datetime string
      }
      
      return {
        ...event,
        event_date: eventDate,
        products: event.products ? JSON.parse(event.products) : []
      };
    });

    res.json({ success: true, data: parsedEvents });
  } catch (error) {
    console.error('Get schedule error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch schedule' });
  }
});

// Get single event
router.get('/:id', authenticate, requireCompanyUser, async (req: AuthRequest, res) => {
  try {
    const pool = (await import('../config/database')).default;
    const company_id = req.user!.company_id;
    const eventId = req.params.id;

    const [events]: any = await pool.query(
      'SELECT * FROM schedule_events WHERE id = ? AND company_id = ?',
      [eventId, company_id]
    );

    if (events.length === 0) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    const event = events[0];
    event.products = event.products ? JSON.parse(event.products) : [];
    
    // Ensure event_date is a string in YYYY-MM-DD format
    if (event.event_date instanceof Date) {
      event.event_date = event.event_date.toISOString().split('T')[0];
    } else if (event.event_date) {
      event.event_date = String(event.event_date).split(' ')[0];
    }

    res.json({ success: true, data: event });
  } catch (error) {
    console.error('Get event error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch event' });
  }
});

// Create event
router.post('/', authenticate, requireCompanyUser, async (req: AuthRequest, res) => {
  try {
    const pool = (await import('../config/database')).default;
    const company_id = req.user!.company_id;
    const { title, type, event_date, start_time, end_time, customer_name, customer_phone, customer_email, location, notes, status, products } = req.body;

    if (!title || !type || !event_date) {
      return res.status(400).json({ success: false, message: 'Title, type, and date are required' });
    }

    const [result]: any = await pool.query(
      `INSERT INTO schedule_events (company_id, title, type, event_date, start_time, end_time, 
        customer_name, customer_phone, customer_email, location, notes, status, products)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [company_id, title, type, event_date, start_time || null, end_time || null,
        customer_name || null, customer_phone || null, customer_email || null,
        location || null, notes || null, status || 'pending',
        products ? JSON.stringify(products) : null]
    );

    res.status(201).json({ success: true, data: { id: result.insertId } });
  } catch (error) {
    console.error('Create event error:', error);
    res.status(500).json({ success: false, message: 'Failed to create event' });
  }
});

// Update event
router.put('/:id', authenticate, requireCompanyUser, async (req: AuthRequest, res) => {
  try {
    const pool = (await import('../config/database')).default;
    const company_id = req.user!.company_id;
    const eventId = req.params.id;
    const { title, type, event_date, start_time, end_time, customer_name, customer_phone, customer_email, location, notes, status, products } = req.body;

    const [result]: any = await pool.query(
      `UPDATE schedule_events SET 
        title = COALESCE(?, title), type = COALESCE(?, type), event_date = COALESCE(?, event_date),
        start_time = COALESCE(?, start_time), end_time = COALESCE(?, end_time),
        customer_name = COALESCE(?, customer_name), customer_phone = COALESCE(?, customer_phone),
        customer_email = COALESCE(?, customer_email), location = COALESCE(?, location),
        notes = COALESCE(?, notes), status = COALESCE(?, status),
        products = COALESCE(?, products)
      WHERE id = ? AND company_id = ?`,
      [title, type, event_date, start_time, end_time, customer_name, customer_phone,
        customer_email, location, notes, status, products ? JSON.stringify(products) : null,
        eventId, company_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    res.json({ success: true, message: 'Event updated successfully' });
  } catch (error) {
    console.error('Update event error:', error);
    res.status(500).json({ success: false, message: 'Failed to update event' });
  }
});

// Delete event
router.delete('/:id', authenticate, requireCompanyUser, async (req: AuthRequest, res) => {
  try {
    const pool = (await import('../config/database')).default;
    const company_id = req.user!.company_id;
    const eventId = req.params.id;

    const [result]: any = await pool.query(
      'DELETE FROM schedule_events WHERE id = ? AND company_id = ?',
      [eventId, company_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    res.json({ success: true, message: 'Event deleted successfully' });
  } catch (error) {
    console.error('Delete event error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete event' });
  }
});

export default router;