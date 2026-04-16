"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAuditLogs = exports.auditLog = void 0;
const database_1 = __importDefault(require("../config/database"));
const auditLog = async (req, res, next) => {
    const originalJson = res.json.bind(res);
    res.json = function (body) {
        // Log after response is sent
        setImmediate(async () => {
            try {
                const userId = req.user?.id || null;
                const companyId = req.user?.company_id || null;
                const method = req.method;
                const path = req.path;
                const statusCode = res.statusCode;
                const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';
                const userAgent = req.get('user-agent') || 'unknown';
                // Only log write operations (POST, PUT, DELETE)
                if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
                    await database_1.default.query(`INSERT INTO audit_logs (user_id, company_id, action, resource, ip_address, user_agent, status_code, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`, [userId, companyId, method, path, ipAddress, userAgent, statusCode]);
                }
            }
            catch (error) {
                console.error('Audit log error:', error);
            }
        });
        return originalJson(body);
    };
    next();
};
exports.auditLog = auditLog;
// Get audit logs endpoint
const getAuditLogs = async (req, res) => {
    try {
        const { page = 1, limit = 50, user_id, start_date, end_date } = req.query;
        const company_id = req.user.company_id;
        const offset = (Number(page) - 1) * Number(limit);
        let query = `
      SELECT al.*, u.full_name as user_name, u.email as user_email
      FROM audit_logs al
      LEFT JOIN users u ON al.user_id = u.id
      WHERE al.company_id = ?
    `;
        const params = [company_id];
        if (user_id) {
            query += ' AND al.user_id = ?';
            params.push(user_id);
        }
        if (start_date) {
            query += ' AND DATE(al.created_at) >= ?';
            params.push(start_date);
        }
        if (end_date) {
            query += ' AND DATE(al.created_at) <= ?';
            params.push(end_date);
        }
        query += ' ORDER BY al.created_at DESC LIMIT ? OFFSET ?';
        params.push(Number(limit), offset);
        const [logs] = await database_1.default.query(query, params);
        const [countResult] = await database_1.default.query('SELECT COUNT(*) as total FROM audit_logs WHERE company_id = ?', [company_id]);
        res.json({
            success: true,
            data: logs,
            pagination: {
                page: Number(page),
                limit: Number(limit),
                total: countResult[0].total,
                totalPages: Math.ceil(countResult[0].total / Number(limit))
            }
        });
    }
    catch (error) {
        console.error('Get audit logs error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch audit logs' });
    }
};
exports.getAuditLogs = getAuditLogs;
