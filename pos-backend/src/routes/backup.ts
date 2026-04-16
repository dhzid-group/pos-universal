import { Router, Request, Response } from 'express';
import { AuthRequest, authenticate, requireAdminOrManager } from '../middleware/auth';
import { exec } from 'child_process';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

const router = Router();

const BACKUP_DIR = path.join(__dirname, '../../backups');
if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

// Create manual backup
router.post('/create', authenticate, requireAdminOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const { DB_HOST, DB_USER, DB_PASSWORD, DB_NAME } = process.env;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `backup-${DB_NAME}-${timestamp}.sql`;
    const filepath = path.join(BACKUP_DIR, filename);

    // Create backup using mysqldump
    const command = `mysqldump -h ${DB_HOST} -u ${DB_USER} -p${DB_PASSWORD} ${DB_NAME} > "${filepath}"`;

    exec(command, (error, stdout, stderr) => {
      if (error) {
        console.error('Backup error:', error);
        return res.status(500).json({ success: false, message: 'Failed to create backup' });
      }

      // Get file size
      const stats = fs.statSync(filepath);
      const fileSize = stats.size;

      res.json({
        success: true,
        message: 'Backup created successfully',
        data: {
          filename,
          filepath,
          size: fileSize,
          created_at: new Date().toISOString()
        }
      });
    });
  } catch (error) {
    console.error('Backup creation error:', error);
    res.status(500).json({ success: false, message: 'Failed to create backup' });
  }
});

// List all backups
router.get('/list', authenticate, requireAdminOrManager, async (req: AuthRequest, res: Response) => {
  try {
    if (!fs.existsSync(BACKUP_DIR)) {
      return res.json({ success: true, data: [] });
    }

    const files = fs.readdirSync(BACKUP_DIR)
      .filter(f => f.endsWith('.sql') || f.endsWith('.sql.gz'))
      .map(file => {
        const stats = fs.statSync(path.join(BACKUP_DIR, file));
        return {
          filename: file,
          size: stats.size,
          created_at: stats.birthtime
        };
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    res.json({ success: true, data: files });
  } catch (error) {
    console.error('List backups error:', error);
    res.status(500).json({ success: false, message: 'Failed to list backups' });
  }
});

// Download backup
router.get('/download/:filename', authenticate, requireAdminOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const { filename } = req.params;
    const filepath = path.join(BACKUP_DIR, filename);

    if (!fs.existsSync(filepath)) {
      return res.status(404).json({ success: false, message: 'Backup file not found' });
    }

    res.download(filepath);
  } catch (error) {
    console.error('Download backup error:', error);
    res.status(500).json({ success: false, message: 'Failed to download backup' });
  }
});

// Delete backup
router.delete('/:filename', authenticate, requireAdminOrManager, async (req: AuthRequest, res: Response) => {
  try {
    const { filename } = req.params;
    const filepath = path.join(BACKUP_DIR, filename);

    if (!fs.existsSync(filepath)) {
      return res.status(404).json({ success: false, message: 'Backup file not found' });
    }

    fs.unlinkSync(filepath);
    res.json({ success: true, message: 'Backup deleted successfully' });
  } catch (error) {
    console.error('Delete backup error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete backup' });
  }
});

// Get backup statistics
router.get('/stats', authenticate, requireAdminOrManager, async (req: AuthRequest, res: Response) => {
  try {
    if (!fs.existsSync(BACKUP_DIR)) {
      return res.json({ success: true, data: { total: 0, total_size: 0 } });
    }

    const files = fs.readdirSync(BACKUP_DIR)
      .filter(f => f.endsWith('.sql') || f.endsWith('.sql.gz'));

    let totalSize = 0;
    for (const file of files) {
      const stats = fs.statSync(path.join(BACKUP_DIR, file));
      totalSize += stats.size;
    }

    res.json({
      success: true,
      data: {
        total: files.length,
        total_size: totalSize,
        oldest: files.length > 0 ? files[files.length - 1] : null,
        newest: files.length > 0 ? files[0] : null
      }
    });
  } catch (error) {
    console.error('Backup stats error:', error);
    res.status(500).json({ success: false, message: 'Failed to get backup stats' });
  }
});

export default router;