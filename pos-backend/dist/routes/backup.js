"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const child_process_1 = require("child_process");
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const router = (0, express_1.Router)();
const BACKUP_DIR = path_1.default.join(__dirname, '../../backups');
if (!fs_1.default.existsSync(BACKUP_DIR)) {
    fs_1.default.mkdirSync(BACKUP_DIR, { recursive: true });
}
// Create manual backup
router.post('/create', auth_1.authenticate, auth_1.requireAdminOrManager, async (req, res) => {
    try {
        const { DB_HOST, DB_USER, DB_PASSWORD, DB_NAME } = process.env;
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const filename = `backup-${DB_NAME}-${timestamp}.sql`;
        const filepath = path_1.default.join(BACKUP_DIR, filename);
        // Create backup using mysqldump
        const command = `mysqldump -h ${DB_HOST} -u ${DB_USER} -p${DB_PASSWORD} ${DB_NAME} > "${filepath}"`;
        (0, child_process_1.exec)(command, (error, stdout, stderr) => {
            if (error) {
                console.error('Backup error:', error);
                return res.status(500).json({ success: false, message: 'Failed to create backup' });
            }
            // Get file size
            const stats = fs_1.default.statSync(filepath);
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
    }
    catch (error) {
        console.error('Backup creation error:', error);
        res.status(500).json({ success: false, message: 'Failed to create backup' });
    }
});
// List all backups
router.get('/list', auth_1.authenticate, auth_1.requireAdminOrManager, async (req, res) => {
    try {
        if (!fs_1.default.existsSync(BACKUP_DIR)) {
            return res.json({ success: true, data: [] });
        }
        const files = fs_1.default.readdirSync(BACKUP_DIR)
            .filter(f => f.endsWith('.sql') || f.endsWith('.sql.gz'))
            .map(file => {
            const stats = fs_1.default.statSync(path_1.default.join(BACKUP_DIR, file));
            return {
                filename: file,
                size: stats.size,
                created_at: stats.birthtime
            };
        })
            .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        res.json({ success: true, data: files });
    }
    catch (error) {
        console.error('List backups error:', error);
        res.status(500).json({ success: false, message: 'Failed to list backups' });
    }
});
// Download backup
router.get('/download/:filename', auth_1.authenticate, auth_1.requireAdminOrManager, async (req, res) => {
    try {
        const { filename } = req.params;
        const filepath = path_1.default.join(BACKUP_DIR, filename);
        if (!fs_1.default.existsSync(filepath)) {
            return res.status(404).json({ success: false, message: 'Backup file not found' });
        }
        res.download(filepath);
    }
    catch (error) {
        console.error('Download backup error:', error);
        res.status(500).json({ success: false, message: 'Failed to download backup' });
    }
});
// Delete backup
router.delete('/:filename', auth_1.authenticate, auth_1.requireAdminOrManager, async (req, res) => {
    try {
        const { filename } = req.params;
        const filepath = path_1.default.join(BACKUP_DIR, filename);
        if (!fs_1.default.existsSync(filepath)) {
            return res.status(404).json({ success: false, message: 'Backup file not found' });
        }
        fs_1.default.unlinkSync(filepath);
        res.json({ success: true, message: 'Backup deleted successfully' });
    }
    catch (error) {
        console.error('Delete backup error:', error);
        res.status(500).json({ success: false, message: 'Failed to delete backup' });
    }
});
// Get backup statistics
router.get('/stats', auth_1.authenticate, auth_1.requireAdminOrManager, async (req, res) => {
    try {
        if (!fs_1.default.existsSync(BACKUP_DIR)) {
            return res.json({ success: true, data: { total: 0, total_size: 0 } });
        }
        const files = fs_1.default.readdirSync(BACKUP_DIR)
            .filter(f => f.endsWith('.sql') || f.endsWith('.sql.gz'));
        let totalSize = 0;
        for (const file of files) {
            const stats = fs_1.default.statSync(path_1.default.join(BACKUP_DIR, file));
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
    }
    catch (error) {
        console.error('Backup stats error:', error);
        res.status(500).json({ success: false, message: 'Failed to get backup stats' });
    }
});
exports.default = router;
