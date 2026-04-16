"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireHRStaff = exports.requireWarehouseStaff = exports.requireCashier = exports.requireAdminOrManager = exports.requireRole = exports.requireSuperAdmin = exports.requireCompanyUser = exports.verifyCompanyAccess = exports.authorize = exports.authenticate = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const authenticate = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, message: 'Access token required' });
    }
    const token = authHeader.split(' ')[1];
    try {
        const decoded = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET || 'default-secret');
        req.user = decoded;
        next();
    }
    catch (error) {
        return res.status(403).json({ success: false, message: 'Invalid or expired token' });
    }
};
exports.authenticate = authenticate;
const authorize = (...roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ success: false, message: 'Authentication required' });
        }
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({ success: false, message: 'Insufficient permissions' });
        }
        next();
    };
};
exports.authorize = authorize;
const verifyCompanyAccess = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    const requestCompanyId = req.body.company_id || req.query.company_id;
    if (requestCompanyId && parseInt(requestCompanyId) !== req.user.company_id) {
        return res.status(403).json({ success: false, message: 'Access denied to this company data' });
    }
    next();
};
exports.verifyCompanyAccess = verifyCompanyAccess;
// ============================================
// ROLE-BASED MIDDLEWARE
// ============================================
// Block super_admin from accessing company-specific routes
const requireCompanyUser = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    if (req.user.role === 'super_admin') {
        return res.status(403).json({
            success: false,
            message: 'Super admin cannot access company-specific routes. Use /api/superadmin endpoints.'
        });
    }
    next();
};
exports.requireCompanyUser = requireCompanyUser;
// Block non-super_admin from accessing superadmin routes
const requireSuperAdmin = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    if (req.user.role !== 'super_admin') {
        return res.status(403).json({
            success: false,
            message: 'Access denied. Super admin role required.'
        });
    }
    next();
};
exports.requireSuperAdmin = requireSuperAdmin;
// Role-specific access
const requireRole = (...roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ success: false, message: 'Authentication required' });
        }
        // Super admin is blocked from company routes
        if (req.user.role === 'super_admin' && !roles.includes('super_admin')) {
            return res.status(403).json({
                success: false,
                message: 'Super admin cannot access this endpoint. Use /api/superadmin endpoints.'
            });
        }
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: `Access denied. Required roles: ${roles.join(', ')}`
            });
        }
        next();
    };
};
exports.requireRole = requireRole;
// Admin or Manager access only
exports.requireAdminOrManager = (0, exports.requireRole)('admin', 'manager');
// Cashier access only
exports.requireCashier = (0, exports.requireRole)('cashier');
// Warehouse staff access only
exports.requireWarehouseStaff = (0, exports.requireRole)('warehouse_staff');
// HR staff access only
exports.requireHRStaff = (0, exports.requireRole)('hr_staff');
