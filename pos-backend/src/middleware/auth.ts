import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthRequest extends Request {
  user?: {
    id: number;
    company_id: number;
    store_id: number | null;
    role: string;
    email: string;
  };
}

export const authenticate = (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Access token required' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'default-secret') as any;
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(403).json({ success: false, message: 'Invalid or expired token' });
  }
};

export const authorize = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Insufficient permissions' });
    }

    next();
  };
};

export const verifyCompanyAccess = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }

  const requestCompanyId = req.body.company_id || req.query.company_id;
  
  if (requestCompanyId && parseInt(requestCompanyId as string) !== req.user.company_id) {
    return res.status(403).json({ success: false, message: 'Access denied to this company data' });
  }

  next();
};

// ============================================
// ROLE-BASED MIDDLEWARE
// ============================================

// Block super_admin from accessing company-specific routes
export const requireCompanyUser = (req: AuthRequest, res: Response, next: NextFunction) => {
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

// Block non-super_admin from accessing superadmin routes
export const requireSuperAdmin = (req: AuthRequest, res: Response, next: NextFunction) => {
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

// Role-specific access
export const requireRole = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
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

// Admin or Manager access only
export const requireAdminOrManager = requireRole('admin', 'manager');

// Cashier access only
export const requireCashier = requireRole('cashier');

// Warehouse staff access only
export const requireWarehouseStaff = requireRole('warehouse_staff');

// HR staff access only
export const requireHRStaff = requireRole('hr_staff');
