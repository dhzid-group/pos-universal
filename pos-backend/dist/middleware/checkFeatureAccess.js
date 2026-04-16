"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = __importDefault(require("../config/database"));
const checkFeatureAccess = (featureKey) => {
    return async (req, res, next) => {
        try {
            if (!req.user) {
                return res.status(401).json({ success: false, message: 'Unauthorized' });
            }
            const { company_id } = req.user;
            // Check company's subscription plan and feature access
            const [result] = await database_1.default.query(`SELECT pf.is_enabled 
         FROM plan_features pf
         JOIN subscription_plans sp ON pf.plan_id = sp.id
         JOIN companies c ON sp.id = c.subscription_plan_id
         WHERE c.id = ? AND pf.feature_key = ?`, [company_id, featureKey]);
            if (result.length === 0 || !result[0].is_enabled) {
                return res.status(403).json({
                    success: false,
                    message: `Access denied. Feature '${featureKey}' is not available in your current subscription plan.`
                });
            }
            next();
        }
        catch (error) {
            console.error('Error checking feature access:', error);
            res.status(500).json({ success: false, message: 'Internal server error' });
        }
    };
};
exports.default = checkFeatureAccess;
