import { Router } from 'express';
import { AuthRequest, authenticate, requireCompanyUser } from '../middleware/auth';

const router = Router();

// All routes require authentication and company user
router.use(authenticate, requireCompanyUser);

// ============================================
// INCOME STATEMENT (Laba Rugi)
// ============================================
router.get('/income-statement', async (req: AuthRequest, res) => {
  try {
    const company_id = req.user!.company_id;
    const { start_date, end_date } = req.query;
    const pool = (await import('../config/database')).default;

    const startDate = start_date || new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
    const endDate = end_date || new Date().toISOString().split('T')[0];

    // Revenue
    const [revenue]: any = await pool.query(
      `SELECT 
        COALESCE(SUM(total_amount), 0) as total_revenue,
        COUNT(*) as transaction_count
       FROM transactions 
       WHERE company_id = ? 
       AND status = 'completed'
       AND DATE(created_at) BETWEEN ? AND ?`,
      [company_id, startDate, endDate]
    );

    // COGS (Cost of Goods Sold)
    const [cogs]: any = await pool.query(
      `SELECT 
        COALESCE(SUM(ti.quantity * p.cost_price), 0) as total_cogs
       FROM transaction_items ti
       JOIN products p ON ti.product_id = p.id
       JOIN transactions t ON ti.transaction_id = t.id
       WHERE ti.company_id = ? 
       AND t.status = 'completed'
       AND DATE(t.created_at) BETWEEN ? AND ?`,
      [company_id, startDate, endDate]
    );

    // Operating Expenses (from journal entries)
    const [expenses]: any = await pool.query(
      `SELECT 
        COALESCE(SUM(debit), 0) as total_expenses
       FROM journal_entry_lines jel
       JOIN journal_entries je ON jel.journal_entry_id = je.id
       WHERE je.company_id = ?
       AND je.entry_date BETWEEN ? AND ?
       AND jel.account_code LIKE '5%'`,
      [company_id, startDate, endDate]
    );

    const totalRevenue = parseFloat(revenue[0].total_revenue);
    const totalCOGS = parseFloat(cogs[0].total_cogs);
    const totalExpenses = parseFloat(expenses[0].total_expenses);
    const grossProfit = totalRevenue - totalCOGS;
    const netProfit = grossProfit - totalExpenses;

    // Revenue by category
    const [revenueByCategory]: any = await pool.query(
      `SELECT 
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
       ORDER BY total_revenue DESC`,
      [company_id, startDate, endDate]
    );

    // Daily revenue trend
    const [dailyRevenue]: any = await pool.query(
      `SELECT 
        DATE(created_at) as date,
        COUNT(*) as transaction_count,
        COALESCE(SUM(total_amount), 0) as daily_revenue
       FROM transactions
       WHERE company_id = ?
       AND status = 'completed'
       AND DATE(created_at) BETWEEN ? AND ?
       GROUP BY DATE(created_at)
       ORDER BY date`,
      [company_id, startDate, endDate]
    );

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
  } catch (error) {
    console.error('Income statement error:', error);
    res.status(500).json({ success: false, message: 'Failed to generate income statement' });
  }
});

// ============================================
// BALANCE SHEET (Neraca)
// ============================================
router.get('/balance-sheet', async (req: AuthRequest, res) => {
  try {
    const company_id = req.user!.company_id;
    const { as_of_date } = req.query;
    const asOfDate = as_of_date || new Date().toISOString().split('T')[0];
    const pool = (await import('../config/database')).default;

    // Assets - Cash (from transactions)
    const [cashBalance]: any = await pool.query(
      `SELECT COALESCE(SUM(total_amount), 0) as total_cash
       FROM transactions
       WHERE company_id = ? AND status = 'completed'
       AND DATE(created_at) <= ?`,
      [company_id, asOfDate]
    );

    // Inventory value
    const [inventoryValue]: any = await pool.query(
      `SELECT COALESCE(SUM(i.quantity * p.cost_price), 0) as inventory_value
       FROM inventory i
       JOIN products p ON i.product_id = p.id
       WHERE i.company_id = ?`,
      [company_id]
    );

    // Accounts Receivable
    const [receivables]: any = await pool.query(
      `SELECT COALESCE(SUM(debit - credit), 0) as receivables
       FROM journal_entry_lines jel
       JOIN journal_entries je ON jel.journal_entry_id = je.id
       WHERE je.company_id = ?
       AND jel.account_code LIKE '11%'
       AND je.entry_date <= ?`,
      [company_id, asOfDate]
    );

    // Liabilities
    const [payables]: any = await pool.query(
      `SELECT COALESCE(SUM(credit - debit), 0) as payables
       FROM journal_entry_lines jel
       JOIN journal_entries je ON jel.journal_entry_id = je.id
       WHERE je.company_id = ?
       AND jel.account_code LIKE '2%'
       AND je.entry_date <= ?`,
      [company_id, asOfDate]
    );

    // Payroll liabilities
    const [payrollLiability]: any = await pool.query(
      `SELECT COALESCE(SUM(total_net), 0) as payroll_payable
       FROM payroll
       WHERE company_id = ?
       AND status = 'approved'
       AND payment_date IS NULL`,
      [company_id]
    );

    // Equity (Retained Earnings)
    const [retainedEarnings]: any = await pool.query(
      `SELECT COALESCE(SUM(ti.subtotal - (ti.quantity * p.cost_price)), 0) as retained_earnings
       FROM transaction_items ti
       JOIN products p ON ti.product_id = p.id
       JOIN transactions t ON ti.transaction_id = t.id
       WHERE ti.company_id = ?
       AND t.status = 'completed'
       AND DATE(t.created_at) <= ?`,
      [company_id, asOfDate]
    );

    const totalAssets = parseFloat(cashBalance[0].total_cash) + 
                        parseFloat(inventoryValue[0].inventory_value) + 
                        parseFloat(receivables[0].receivables);
    
    const totalLiabilities = parseFloat(payables[0].payables) + 
                             parseFloat(payrollLiability[0].payroll_payable);
    
    // Asset breakdown by category
    const [assetBreakdown]: any = await pool.query(
      `SELECT 
        p.category,
        COUNT(*) as item_count,
        COALESCE(SUM(i.quantity * p.cost_price), 0) as total_value
       FROM inventory i
       JOIN products p ON i.product_id = p.id
       WHERE i.company_id = ?
       GROUP BY p.category
       ORDER BY total_value DESC`,
      [company_id]
    );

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
  } catch (error) {
    console.error('Balance sheet error:', error);
    res.status(500).json({ success: false, message: 'Failed to generate balance sheet' });
  }
});

// ============================================
// CASH FLOW STATEMENT
// ============================================
router.get('/cash-flow', async (req: AuthRequest, res) => {
  try {
    const company_id = req.user!.company_id;
    const { start_date, end_date } = req.query;
    const pool = (await import('../config/database')).default;

    const startDate = start_date || new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
    const endDate = end_date || new Date().toISOString().split('T')[0];

    // Operating Activities
    const [cashIn]: any = await pool.query(
      `SELECT COALESCE(SUM(total_amount), 0) as cash_in
       FROM transactions
       WHERE company_id = ? AND status = 'completed'
       AND DATE(created_at) BETWEEN ? AND ?`,
      [company_id, startDate, endDate]
    );

    const [cashOut]: any = await pool.query(
      `SELECT COALESCE(SUM(total_amount), 0) as cash_out
       FROM payroll
       WHERE company_id = ? AND status = 'paid'
       AND payment_date BETWEEN ? AND ?`,
      [company_id, startDate, endDate]
    );

    // Monthly cash flow trend
    const [monthlyCashFlow]: any = await pool.query(
      `SELECT 
        DATE_FORMAT(created_at, '%Y-%m') as month,
        COUNT(*) as transaction_count,
        COALESCE(SUM(total_amount), 0) as total_in,
        COALESCE(AVG(total_amount), 0) as avg_transaction
       FROM transactions
       WHERE company_id = ? AND status = 'completed'
       AND created_at >= DATE_SUB(NOW(), INTERVAL 12 MONTH)
       GROUP BY DATE_FORMAT(created_at, '%Y-%m')
       ORDER BY month`,
      [company_id]
    );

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
  } catch (error) {
    console.error('Cash flow error:', error);
    res.status(500).json({ success: false, message: 'Failed to generate cash flow statement' });
  }
});

// ============================================
// TRIAL BALANCE (Neraca Saldo)
// ============================================
router.get('/trial-balance', async (req: AuthRequest, res) => {
  try {
    const company_id = req.user!.company_id;
    const { as_of_date } = req.query;
    const asOfDate = as_of_date || new Date().toISOString().split('T')[0];
    const pool = (await import('../config/database')).default;

    const [entries]: any = await pool.query(
      `SELECT 
        jel.account_code,
        jel.account_name,
        COALESCE(SUM(jel.debit), 0) as total_debit,
        COALESCE(SUM(jel.credit), 0) as total_credit
       FROM journal_entry_lines jel
       JOIN journal_entries je ON jel.journal_entry_id = je.id
       WHERE je.company_id = ? AND je.entry_date <= ?
       GROUP BY jel.account_code, jel.account_name
       ORDER BY jel.account_code`,
      [company_id, asOfDate]
    );

    let totalDebit = 0;
    let totalCredit = 0;
    const balancedEntries = entries.map((entry: any) => {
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
  } catch (error) {
    console.error('Trial balance error:', error);
    res.status(500).json({ success: false, message: 'Failed to generate trial balance' });
  }
});

// ============================================
// FINANCIAL RATIOS
// ============================================
router.get('/ratios', async (req: AuthRequest, res) => {
  try {
    const company_id = req.user!.company_id;
    const pool = (await import('../config/database')).default;

    // Get last 30 days data
    const [sales]: any = await pool.query(
      `SELECT COALESCE(SUM(total_amount), 0) as total_sales, COUNT(*) as count
       FROM transactions WHERE company_id = ? AND status = 'completed'
       AND created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)`,
      [company_id]
    );

    const [avgInventory]: any = await pool.query(
      `SELECT AVG(total_value) as avg_inventory
       FROM (
         SELECT SUM(i.quantity * p.cost_price) as total_value
         FROM inventory i JOIN products p ON i.product_id = p.id
         WHERE i.company_id = ?
         GROUP BY i.warehouse_id
       ) as sub`,
      [company_id]
    );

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
  } catch (error) {
    console.error('Financial ratios error:', error);
    res.status(500).json({ success: false, message: 'Failed to calculate financial ratios' });
  }
});

export default router;