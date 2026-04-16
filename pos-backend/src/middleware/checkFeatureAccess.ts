import { Request, Response, NextFunction } from 'express';
import pool from '../config/database';

// Import the AuthenticatedRequest type from auth middleware or define it here
// For simplicity, we'll define it here with the complete user structure
interface AuthenticatedRequest extends Request {
  user?: {
    id: number;
    company_id: number;
    store_id: number | null;
    role: string;
    email: string;
  };
}

const checkFeatureAccess = (featureKey: string) => {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, message: 'Unauthorized' });
      }

      const { company_id } = req.user;

      // Check company's subscription plan and feature access
      const [result]: any = await pool.query(
        `SELECT pf.is_enabled 
         FROM plan_features pf
         JOIN subscription_plans sp ON pf.plan_id = sp.id
         JOIN companies c ON sp.id = c.subscription_plan_id
         WHERE c.id = ? AND pf.feature_key = ?`,
        [company_id, featureKey]
      );

      if (result.length === 0 || !result[0].is_enabled) {
        return res.status(403).json({ 
          success: false, 
          message: `Access denied. Feature '${featureKey}' is not available in your current subscription plan.` 
        });
      }

      next();
    } catch (error) {
      console.error('Error checking feature access:', error);
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  };
};

export default checkFeatureAccess;