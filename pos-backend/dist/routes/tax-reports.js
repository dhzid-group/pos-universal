"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const database_1 = __importDefault(require("../config/database"));
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
// Get tax summary for a period
router.get('/summary', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const company_id = req.user.company_id;
        const { start_date, end_date } = req.query;
        // Get tax settings
        const [taxSettings] = await database_1.default.query('SELECT * FROM company_tax_settings WHERE company_id = ?', [company_id]);
        const taxRate = taxSettings.length > 0 ? Number(taxSettings[0].tax_rate) : 11;
        // Get transactions with tax
        const [transactions] = await database_1.default.query(`SELECT 
        COUNT(*) as total_transactions,
        COALESCE(SUM(subtotal), 0) as total_subtotal,
        COALESCE(SUM(tax_amount), 0) as total_tax,
        COALESCE(SUM(total_amount), 0) as total_revenue,
        COALESCE(SUM(discount_amount), 0) as total_discounts
       FROM transactions
       WHERE company_id = ? AND status = 'completed'
         AND DATE(created_at) BETWEEN ? AND ?`, [company_id, start_date || '2024-01-01', end_date || new Date().toISOString().split('T')[0]]);
        // Get tax by product category
        const [taxByCategory] = await database_1.default.query(`SELECT p.category,
              COUNT(DISTINCT t.id) as transaction_count,
              SUM(ti.quantity) as items_sold,
              COALESCE(SUM(ti.subtotal), 0) as subtotal,
              COALESCE(SUM(t.tax_amount) * (ti.subtotal / t.subtotal), 0) as tax_amount
       FROM transaction_items ti
       JOIN transactions t ON t.id = ti.transaction_id
       JOIN products p ON p.id = ti.product_id
       WHERE t.company_id = ? AND t.status = 'completed'
         AND DATE(t.created_at) BETWEEN ? AND ?
       GROUP BY p.category
       ORDER BY tax_amount DESC`, [company_id, start_date || '2024-01-01', end_date || new Date().toISOString().split('T')[0]]);
        res.json({
            success: true,
            data: {
                summary: transactions[0],
                tax_rate: taxRate,
                by_category: taxByCategory,
                period: { start_date, end_date }
            }
        });
    }
    catch (error) {
        console.error('Tax summary error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch tax summary' });
    }
});
// Get monthly tax breakdown
router.get('/monthly-breakdown', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const company_id = req.user.company_id;
        const { year } = req.query;
        const taxYear = year || new Date().getFullYear();
        const [monthlyData] = await database_1.default.query(`SELECT 
        MONTH(created_at) as month,
        COUNT(*) as transaction_count,
        COALESCE(SUM(subtotal), 0) as subtotal,
        COALESCE(SUM(tax_amount), 0) as tax_amount,
        COALESCE(SUM(total_amount), 0) as total_amount
       FROM transactions
       WHERE company_id = ? AND status = 'completed' AND YEAR(created_at) = ?
       GROUP BY MONTH(created_at)
       ORDER BY month ASC`, [company_id, taxYear]);
        const monthNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
            'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        const monthlyBreakdown = monthlyData.map((row) => ({
            month: monthNames[Number(row.month) - 1],
            month_number: row.month,
            transaction_count: Number(row.transaction_count),
            subtotal: Number(row.subtotal),
            tax_amount: Number(row.tax_amount),
            total_amount: Number(row.total_amount)
        }));
        res.json({
            success: true,
            data: {
                year: taxYear,
                months: monthlyBreakdown,
                totals: {
                    transactions: monthlyBreakdown.reduce((sum, m) => sum + m.transaction_count, 0),
                    subtotal: monthlyBreakdown.reduce((sum, m) => sum + m.subtotal, 0),
                    tax: monthlyBreakdown.reduce((sum, m) => sum + m.tax_amount, 0),
                    total: monthlyBreakdown.reduce((sum, m) => sum + m.total_amount, 0)
                }
            }
        });
    }
    catch (error) {
        console.error('Monthly tax breakdown error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch monthly breakdown' });
    }
});
// Export tax report data (for accountant)
router.get('/export', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const company_id = req.user.company_id;
        const { start_date, end_date, format } = req.query;
        const startDate = start_date || '2024-01-01';
        const endDate = end_date || new Date().toISOString().split('T')[0];
        // Get company info
        const [company] = await database_1.default.query('SELECT * FROM companies WHERE id = ?', [company_id]);
        // Get tax settings
        const [taxSettings] = await database_1.default.query('SELECT * FROM company_tax_settings WHERE company_id = ?', [company_id]);
        // Get all taxable transactions
        const [transactions] = await database_1.default.query(`SELECT t.transaction_number as invoice,
              t.created_at as date,
              t.subtotal,
              t.discount_amount,
              t.tax_amount,
              t.total_amount,
              t.payment_method,
              u.full_name as cashier,
              GROUP_CONCAT(CONCAT(p.name, ' x', ti.quantity) SEPARATOR ', ') as items
       FROM transactions t
       JOIN users u ON u.id = t.cashier_id
       LEFT JOIN transaction_items ti ON ti.transaction_id = t.id
       LEFT JOIN products p ON p.id = ti.product_id
       WHERE t.company_id = ? AND t.status = 'completed'
         AND DATE(t.created_at) BETWEEN ? AND ?
       GROUP BY t.id
       ORDER BY t.created_at ASC`, [company_id, startDate, endDate]);
        if (format === 'csv') {
            // Generate CSV
            const headers = ['Invoice', 'Tanggal', 'Subtotal', 'Diskon', 'Pajak', 'Total', 'Metode Bayar', 'Kasir', 'Item'];
            const csvRows = [headers.join(',')];
            transactions.forEach((t) => {
                const row = [
                    t.invoice,
                    new Date(t.date).toISOString().split('T')[0],
                    Number(t.subtotal).toFixed(2),
                    Number(t.discount_amount).toFixed(2),
                    Number(t.tax_amount).toFixed(2),
                    Number(t.total_amount).toFixed(2),
                    t.payment_method,
                    t.cashier,
                    `"${t.items}"`
                ];
                csvRows.push(row.join(','));
            });
            const csvContent = csvRows.join('\n');
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename=tax-report-${startDate}-${endDate}.csv`);
            res.send(csvContent);
        }
        else {
            // Return JSON
            res.json({
                success: true,
                data: {
                    company: company[0],
                    tax_settings: taxSettings[0] || { tax_rate: 11 },
                    period: { start_date: startDate, end_date: endDate },
                    transactions,
                    summary: {
                        total_transactions: transactions.length,
                        total_subtotal: transactions.reduce((sum, t) => sum + Number(t.subtotal), 0),
                        total_discounts: transactions.reduce((sum, t) => sum + Number(t.discount_amount), 0),
                        total_tax: transactions.reduce((sum, t) => sum + Number(t.tax_amount), 0),
                        total_revenue: transactions.reduce((sum, t) => sum + Number(t.total_amount), 0)
                    }
                }
            });
        }
    }
    catch (error) {
        console.error('Tax export error:', error);
        res.status(500).json({ success: false, message: 'Failed to export tax report' });
    }
});
// VAT/GST calculation
router.get('/vat-calculation', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const company_id = req.user.company_id;
        const { month, year } = req.query;
        const taxMonth = parseInt(month) || new Date().getMonth() + 1;
        const taxYear = parseInt(year) || new Date().getFullYear();
        // Output Tax (Tax collected from customers)
        const [outputTax] = await database_1.default.query(`SELECT COALESCE(SUM(tax_amount), 0) as output_tax
       FROM transactions
       WHERE company_id = ? AND status = 'completed'
         AND MONTH(created_at) = ? AND YEAR(created_at) = ?`, [company_id, taxMonth, taxYear]);
        // Get tax returns (input tax credit)
        const [inputTax] = await database_1.default.query(`SELECT COALESCE(SUM(refund_amount), 0) as input_tax
       FROM returns r
       JOIN return_items ri ON ri.return_id = r.id
       WHERE r.company_id = ? 
         AND r.status = 'approved'
         AND MONTH(r.created_at) = ? AND YEAR(r.created_at) = ?`, [company_id, taxMonth, taxYear]);
        const outputTaxTotal = Number(outputTax[0].output_tax);
        const inputTaxTotal = Number(inputTax[0].input_tax);
        const taxPayable = outputTaxTotal - inputTaxTotal;
        res.json({
            success: true,
            data: {
                period: { month: taxMonth, year: taxYear },
                output_tax: outputTaxTotal,
                input_tax_credit: inputTaxTotal,
                tax_payable: Math.max(0, taxPayable),
                tax_refundable: Math.max(0, -taxPayable),
                is_payable: taxPayable > 0
            }
        });
    }
    catch (error) {
        console.error('VAT calculation error:', error);
        res.status(500).json({ success: false, message: 'Failed to calculate VAT' });
    }
});
exports.default = router;
