"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = __importDefault(require("../config/database"));
(async () => {
    try {
        const [rows] = await database_1.default.query('SHOW TABLES LIKE "settings"');
        console.log('Settings table exists:', rows.length > 0);
        if (rows.length > 0) {
            const [cols] = await database_1.default.query('DESCRIBE settings');
            console.log('Columns:', cols.map((c) => c.Field));
            // Check plan_features
            const [pfRows] = await database_1.default.query('SHOW TABLES LIKE "plan_features"');
            console.log('plan_features table exists:', pfRows.length > 0);
            if (pfRows.length > 0) {
                const [pfData] = await database_1.default.query('SELECT * FROM plan_features LIMIT 5');
                console.log('Sample plan_features:', pfData);
            }
            // Check company_subscriptions
            const [csRows] = await database_1.default.query('SELECT * FROM company_subscriptions LIMIT 5');
            console.log('Sample company_subscriptions:', csRows);
        }
        process.exit(0);
    }
    catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
})();
