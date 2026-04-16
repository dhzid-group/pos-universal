"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = __importDefault(require("../config/database"));
const addChartOfAccountsToPlanFeatures = async () => {
    try {
        // Define the chart_of_accounts feature
        const chartOfAccountsFeature = {
            key: 'enable_chart_of_accounts',
            name: 'Chart of Accounts'
        };
        // Insert the feature into plan_features table for all plans
        // We'll add it to Starter, Professional, and Enterprise plans
        const plansToAddTo = [2, 3, 4]; // Starter, Professional, Enterprise
        for (const planId of plansToAddTo) {
            await database_1.default.query(`INSERT INTO plan_features (plan_id, feature_key, feature_name, is_enabled) 
         VALUES (?, ?, ?, ?) 
         ON DUPLICATE KEY UPDATE is_enabled = VALUES(is_enabled)`, [planId, chartOfAccountsFeature.key, chartOfAccountsFeature.name, true]);
        }
        console.log('Chart of Accounts feature added to plan_features table');
        // Check if any companies need to have this feature enabled in their settings
        // This is more complex and might require a different approach
        // For now, we'll just update the plan features
        console.log('Chart of Accounts plan features migration completed');
        process.exit(0);
    }
    catch (error) {
        console.error('Error adding Chart of Accounts to plan features:', error);
        process.exit(1);
    }
};
addChartOfAccountsToPlanFeatures();
