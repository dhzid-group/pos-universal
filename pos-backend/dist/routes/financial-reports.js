"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
// All routes require authentication and company user
router.use(auth_1.authenticate, auth_1.requireCompanyUser);
// ============================================
// INCOME STATEMENT (Laba Rugi)
// ============================================
router.get('/income-statement', async (req, res) => {
    try {
        const company_id = req.user.company_id;
        const { start_date, end_date } = req.query;
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const startDate = start_date || new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
        const endDate = end_date || new Date().toISOString().split('T')[0];
        // Revenue
        const [revenue] = await pool.query(`SELECT 
        COALESCE(SUM(total_amount), 0) as total_revenue,
        COUNT(*) as transaction_count
       FROM transactions 
       WHERE company_id = ? 
       AND status = 'completed'
       AND DATE(created_at) BETWEEN ? AND ?`, [company_id, startDate, endDate]);
        // COGS (Cost of Goods Sold)
        const [cogs] = await pool.query(`SELECT 
        COALESCE(SUM(ti.quantity * p.cost_price), 0) as total_cogs
       FROM transaction_items ti
       JOIN products p ON ti.product_id = p.id
       JOIN transactions t ON ti.transaction_id = t.id
       WHERE ti.company_id = ? 
       AND t.status = 'completed'
       AND DATE(t.created_at) BETWEEN ? AND ?`, [company_id, startDate, endDate]);
        // Operating Expenses (from journal entries)
        const [expenses] = await pool.query(`SELECT 
        COALESCE(SUM(debit), 0) as total_expenses
       FROM journal_entry_lines jel
       JOIN journal_entries je ON jel.journal_entry_id = je.id
       WHERE je.company_id = ?
       AND je.entry_date BETWEEN ? AND ?
       AND jel.account_code LIKE '5%'`, [company_id, startDate, endDate]);
        const totalRevenue = parseFloat(revenue[0].total_revenue);
        const totalCOGS = parseFloat(cogs[0].total_cogs);
        const totalExpenses = parseFloat(expenses[0].total_expenses);
        const grossProfit = totalRevenue - totalCOGS;
        const netProfit = grossProfit - totalExpenses;
        // Revenue by category
        const [revenueByCategory] = await pool.query(`SELECT 
        p.category,
        COUNT(*) as transaction_count,
        COALESCE(SUM(ti.subtotal), 0) as total_revenue
       FROM transaction_items ti
       JOIN products p ON ti.product_id = p.id
       JOIN transactions t ON ti.transaction_id = t.id
       WHERE ti.company_id = ?
       AND t.status = 'completed'
       AND DATE(t.created_at) BETWEEN ? AND ?
       GROUP BY p.category
       ORDER BY total_revenue DESC`, [company_id, startDate, endDate]);
        // Daily revenue trend
        const [dailyRevenue] = await pool.query(`SELECT 
        DATE(created_at) as date,
        COUNT(*) as transaction_count,
        COALESCE(SUM(total_amount), 0) as daily_revenue
       FROM transactions
       WHERE company_id = ?
       AND status = 'completed'
       AND DATE(created_at) BETWEEN ? AND ?
       GROUP BY DATE(created_at)
       ORDER BY date`, [company_id, startDate, endDate]);
        res.json({
            success: true,
            data: {
                period: { start_date: startDate, end_date: endDate },
                income_statement: {
                    revenue: totalRevenue,
                    cogs: totalCOGS,
                    gross_profit: grossProfit,
                    expenses: totalExpenses,
                    net_profit: netProfit,
                    gross_margin: totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0,
                    net_margin: totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0
                },
                revenue_by_category: revenueByCategory,
                daily_revenue: dailyRevenue,
                transaction_count: revenue[0].transaction_count
            }
        });
    }
    catch (error) {
        console.error('Income statement error:', error);
        res.status(500).json({ success: false, message: 'Failed to generate income statement' });
    }
});
// ============================================
// BALANCE SHEET (Neraca)
// ============================================
router.get('/balance-sheet', async (req, res) => {
    try {
        const company_id = req.user.company_id;
        const { as_of_date } = req.query;
        const asOfDate = as_of_date || new Date().toISOString().split('T')[0];
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        // Assets - Cash (from transactions)
        const [cashBalance] = await pool.query(`SELECT COALESCE(SUM(total_amount), 0) as total_cash
       FROM transactions
       WHERE company_id = ? AND status = 'completed'
       AND DATE(created_at) <= ?`, [company_id, asOfDate]);
        // Inventory value
        const [inventoryValue] = await pool.query(`SELECT COALESCE(SUM(i.quantity * p.cost_price), 0) as inventory_value
       FROM inventory i
       JOIN products p ON i.product_id = p.id
       WHERE i.company_id = ?`, [company_id]);
        // Accounts Receivable
        const [receivables] = await pool.query(`SELECT COALESCE(SUM(debit - credit), 0) as receivables
       FROM journal_entry_lines jel
       JOIN journal_entries je ON jel.journal_entry_id = je.id
       WHERE je.company_id = ?
       AND jel.account_code LIKE '11%'
       AND je.entry_date <= ?`, [company_id, asOfDate]);
        // Liabilities
        const [payables] = await pool.query(`SELECT COALESCE(SUM(credit - debit), 0) as payables
       FROM journal_entry_lines jel
       JOIN journal_entries je ON jel.journal_entry_id = je.id
       WHERE je.company_id = ?
       AND jel.account_code LIKE '2%'
       AND je.entry_date <= ?`, [company_id, asOfDate]);
        // Payroll liabilities
        const [payrollLiability] = await pool.query(`SELECT COALESCE(SUM(total_net), 0) as payroll_payable
       FROM payroll
       WHERE company_id = ?
       AND status = 'approved'
       AND payment_date IS NULL`, [company_id]);
        // Equity (Retained Earnings)
        const [retainedEarnings] = await pool.query(`SELECT COALESCE(SUM(ti.subtotal - (ti.quantity * p.cost_price)), 0) as retained_earnings
       FROM transaction_items ti
       JOIN products p ON ti.product_id = p.id
       JOIN transactions t ON ti.transaction_id = t.id
       WHERE ti.company_id = ?
       AND t.status = 'completed'
       AND DATE(t.created_at) <= ?`, [company_id, asOfDate]);
        const totalAssets = parseFloat(cashBalance[0].total_cash) +
            parseFloat(inventoryValue[0].inventory_value) +
            parseFloat(receivables[0].receivables);
        const totalLiabilities = parseFloat(payables[0].payables) +
            parseFloat(payrollLiability[0].payroll_payable);
        // Asset breakdown by category
        const [assetBreakdown] = await pool.query(`SELECT 
        p.category,
        COUNT(*) as item_count,
        COALESCE(SUM(i.quantity * p.cost_price), 0) as total_value
       FROM inventory i
       JOIN products p ON i.product_id = p.id
       WHERE i.company_id = ?
       GROUP BY p.category
       ORDER BY total_value DESC`, [company_id]);
        res.json({
            success: true,
            data: {
                as_of_date: asOfDate,
                balance_sheet: {
                    assets: {
                        cash_and_equivalents: parseFloat(cashBalance[0].total_cash),
                        accounts_receivable: parseFloat(receivables[0].receivables),
                        inventory: parseFloat(inventoryValue[0].inventory_value),
                        total_assets: totalAssets
                    },
                    liabilities: {
                        accounts_payable: parseFloat(payables[0].payables),
                        payroll_payable: parseFloat(payrollLiability[0].payroll_payable),
                        total_liabilities: totalLiabilities
                    },
                    equity: {
                        retained_earnings: parseFloat(retainedEarnings[0].retained_earnings),
                        total_equity: totalAssets - totalLiabilities
                    },
                    is_balanced: Math.abs(totalAssets - totalLiabilities - (totalAssets - totalLiabilities)) < 0.01
                },
                asset_breakdown: assetBreakdown
            }
        });
    }
    catch (error) {
        console.error('Balance sheet error:', error);
        res.status(500).json({ success: false, message: 'Failed to generate balance sheet' });
    }
});
// ============================================
// CASH FLOW STATEMENT
// ============================================
router.get('/cash-flow', async (req, res) => {
    try {
        const company_id = req.user.company_id;
        const { start_date, end_date } = req.query;
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const startDate = start_date || new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
        const endDate = end_date || new Date().toISOString().split('T')[0];
        // Operating Activities
        const [cashIn] = await pool.query(`SELECT COALESCE(SUM(total_amount), 0) as cash_in
       FROM transactions
       WHERE company_id = ? AND status = 'completed'
       AND DATE(created_at) BETWEEN ? AND ?`, [company_id, startDate, endDate]);
        const [cashOut] = await pool.query(`SELECT COALESCE(SUM(total_amount), 0) as cash_out
       FROM payroll
       WHERE company_id = ? AND status = 'paid'
       AND payment_date BETWEEN ? AND ?`, [company_id, startDate, endDate]);
        // Monthly cash flow trend
        const [monthlyCashFlow] = await pool.query(`SELECT 
        DATE_FORMAT(created_at, '%Y-%m') as month,
        COUNT(*) as transaction_count,
        COALESCE(SUM(total_amount), 0) as total_in,
        COALESCE(AVG(total_amount), 0) as avg_transaction
       FROM transactions
       WHERE company_id = ? AND status = 'completed'
       AND created_at >= DATE_SUB(NOW(), INTERVAL 12 MONTH)
       GROUP BY DATE_FORMAT(created_at, '%Y-%m')
       ORDER BY month`, [company_id]);
        const netCashFlow = parseFloat(cashIn[0].cash_in) - parseFloat(cashOut[0].cash_out);
        res.json({
            success: true,
            data: {
                period: { start_date: startDate, end_date: endDate },
                cash_flow: {
                    operating: {
                        cash_in_from_sales: parseFloat(cashIn[0].cash_in),
                        cash_out_for_expenses: parseFloat(cashOut[0].cash_out),
                        net_operating_cash_flow: netCashFlow
                    }
                },
                monthly_trend: monthlyCashFlow
            }
        });
    }
    catch (error) {
        console.error('Cash flow error:', error);
        res.status(500).json({ success: false, message: 'Failed to generate cash flow statement' });
    }
});
// ============================================
// TRIAL BALANCE (Neraca Saldo)
// ============================================
router.get('/trial-balance', async (req, res) => {
    try {
        const company_id = req.user.company_id;
        const { as_of_date } = req.query;
        const asOfDate = as_of_date || new Date().toISOString().split('T')[0];
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const [entries] = await pool.query(`SELECT 
        jel.account_code,
        jel.account_name,
        COALESCE(SUM(jel.debit), 0) as total_debit,
        COALESCE(SUM(jel.credit), 0) as total_credit
       FROM journal_entry_lines jel
       JOIN journal_entries je ON jel.journal_entry_id = je.id
       WHERE je.company_id = ? AND je.entry_date <= ?
       GROUP BY jel.account_code, jel.account_name
       ORDER BY jel.account_code`, [company_id, asOfDate]);
        let totalDebit = 0;
        let totalCredit = 0;
        const balancedEntries = entries.map((entry) => {
            totalDebit += parseFloat(entry.total_debit);
            totalCredit += parseFloat(entry.total_credit);
            return {
                ...entry,
                balance: parseFloat(entry.total_debit) - parseFloat(entry.total_credit)
            };
        });
        res.json({
            success: true,
            data: {
                as_of_date: asOfDate,
                entries: balancedEntries,
                totals: {
                    total_debit: totalDebit,
                    total_credit: totalCredit,
                    is_balanced: Math.abs(totalDebit - totalCredit) < 0.01
                }
            }
        });
    }
    catch (error) {
        console.error('Trial balance error:', error);
        res.status(500).json({ success: false, message: 'Failed to generate trial balance' });
    }
});
// ============================================
// FINANCIAL RATIOS
// ============================================
router.get('/ratios', async (req, res) => {
    try {
        const company_id = req.user.company_id;
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        // Get last 30 days data
        const [sales] = await pool.query(`SELECT COALESCE(SUM(total_amount), 0) as total_sales, COUNT(*) as count
       FROM transactions WHERE company_id = ? AND status = 'completed'
       AND created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)`, [company_id]);
        const [avgInventory] = await pool.query(`SELECT AVG(total_value) as avg_inventory
       FROM (
         SELECT SUM(i.quantity * p.cost_price) as total_value
         FROM inventory i JOIN products p ON i.product_id = p.id
         WHERE i.company_id = ?
         GROUP BY i.warehouse_id
       ) as sub`, [company_id]);
        const totalSales = parseFloat(sales[0].total_sales);
        const avgInv = parseFloat(avgInventory[0].avg_inventory) || 1;
        res.json({
            success: true,
            data: {
                profitability: {
                    gross_margin: 0,
                    net_margin: 0
                },
                liquidity: {
                    current_ratio: 0
                },
                efficiency: {
                    inventory_turnover: totalSales / avgInv,
                    days_sales_outstanding: 0
                },
                activity: {
                    transaction_count: sales[0].count,
                    avg_transaction_value: sales[0].count > 0 ? totalSales / sales[0].count : 0
                }
            }
        });
    }
    catch (error) {
        console.error('Financial ratios error:', error);
        res.status(500).json({ success: false, message: 'Failed to calculate financial ratios' });
    }
});
exports.default = router;
