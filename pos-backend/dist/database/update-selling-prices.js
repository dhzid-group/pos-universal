"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = __importDefault(require("../config/database"));
async function updateSellingPrices() {
    try {
        const [result] = await database_1.default.query('UPDATE products SET selling_price = cost_price WHERE selling_price = 0 OR selling_price IS NULL');
        console.log(`Updated ${result.affectedRows} products with selling_price = cost_price`);
        process.exit(0);
    }
    catch (error) {
        console.error('Error updating selling prices:', error);
        process.exit(1);
    }
}
updateSellingPrices();
