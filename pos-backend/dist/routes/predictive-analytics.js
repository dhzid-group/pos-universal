"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const database_1 = __importDefault(require("../config/database"));
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
/**
 * Linear Regression Prediction
 * Formula: y = a + bx
 * where:
 *   b = (n*Σxy - Σx*Σy) / (n*Σx² - (Σx)²)
 *   a = ȳ - b*x̄
 */
function linearRegression(x, y) {
    const n = x.length;
    if (n < 2)
        return { slope: 0, intercept: 0, predict: () => 0 };
    const sumX = x.reduce((a, b) => a + b, 0);
    const sumY = y.reduce((a, b) => a + b, 0);
    const sumXY = x.reduce((sum, xi, i) => sum + xi * y[i], 0);
    const sumX2 = x.reduce((sum, xi) => sum + xi * xi, 0);
    const denominator = n * sumX2 - sumX * sumX;
    if (denominator === 0)
        return { slope: 0, intercept: 0, predict: () => 0 };
    const slope = (n * sumXY - sumX * sumY) / denominator;
    const intercept = (sumY - slope * sumX) / n;
    return {
        slope,
        intercept,
        predict: (xVal) => intercept + slope * xVal
    };
}
/**
 * Simple Moving Average (SMA)
 * Formula: SMA = (P1 + P2 + ... + Pn) / n
 */
function simpleMovingAverage(data, period) {
    if (data.length === 0)
        return 0;
    const sliced = data.slice(-period);
    return sliced.reduce((sum, val) => sum + val, 0) / sliced.length;
}
/**
 * Weighted Moving Average (WMA)
 * More recent data points get higher weights
 * Formula: WMA = Σ(Pi * Wi) / ΣWi
 */
function weightedMovingAverage(data, period) {
    if (data.length === 0)
        return 0;
    const sliced = data.slice(-period);
    const n = sliced.length;
    const weightSum = n * (n + 1) / 2;
    let weightedSum = 0;
    for (let i = 0; i < n; i++) {
        weightedSum += sliced[i] * (i + 1);
    }
    return weightedSum / weightSum;
}
/**
 * Exponential Moving Average (EMA)
 * Formula: EMA_t = (V_t * (2 / (n + 1))) + (EMA_{t-1} * (1 - (2 / (n + 1))))
 */
function exponentialMovingAverage(data, period) {
    if (data.length === 0)
        return 0;
    const multiplier = 2 / (period + 1);
    let ema = data[0];
    for (let i = 1; i < data.length; i++) {
        ema = (data[i] * multiplier) + (ema * (1 - multiplier));
    }
    return ema;
}
/**
 * Economic Order Quantity (EOQ)
 * Formula: EOQ = √(2DS / H)
 * where:
 *   D = Annual demand (units)
 *   S = Order cost per order
 *   H = Holding cost per unit per year
 */
function economicOrderQuantity(demand, orderCost, holdingCost) {
    if (holdingCost <= 0 || orderCost <= 0)
        return 0;
    return Math.sqrt((2 * demand * orderCost) / holdingCost);
}
/**
 * Safety Stock
 * Formula: SS = (Max Daily Use × Max Lead Time) - (Average Daily Use × Average Lead Time)
 */
function calculateSafetyStock(maxDailyUse, maxLeadTime, avgDailyUse, avgLeadTime) {
    return (maxDailyUse * maxLeadTime) - (avgDailyUse * avgLeadTime);
}
/**
 * Reorder Point (ROP)
 * Formula: ROP = (Daily Use × Lead Time) + Safety Stock
 */
function calculateReorderPoint(dailyUse, leadTime, safetyStock) {
    return (dailyUse * leadTime) + safetyStock;
}
/**
 * Inventory Turnover Ratio
 * Formula: ITR = COGS / Average Inventory
 */
function inventoryTurnoverRatio(cogs, avgInventory) {
    if (avgInventory === 0)
        return 0;
    return cogs / avgInventory;
}
/**
 * Coefficient of Determination (R²)
 * Measures how well the regression line fits the data
 */
function rSquared(actual, predicted) {
    const n = actual.length;
    if (n === 0)
        return 0;
    const mean = actual.reduce((sum, v) => sum + v, 0) / n;
    const ssTotal = actual.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0);
    const ssResidual = actual.reduce((sum, v, i) => sum + Math.pow(v - predicted[i], 2), 0);
    if (ssTotal === 0)
        return 0;
    return 1 - (ssResidual / ssTotal);
}
// Get predictive analytics dashboard data
router.get('/overview', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const company_id = req.user.company_id;
        // Get last 90 days daily sales
        const [dailySales] = await database_1.default.query(`SELECT DATE(created_at) as date, COUNT(*) as transactions, COALESCE(SUM(total_amount), 0) as revenue
       FROM transactions 
       WHERE company_id = ? AND status = 'completed' AND created_at >= DATE_SUB(CURDATE(), INTERVAL 90 DAY)
       GROUP BY DATE(created_at)
       ORDER BY date ASC`, [company_id]);
        const revenues = dailySales.map((d) => Number(d.revenue));
        const dates = dailySales.map((d) => new Date(d.date).getTime());
        // Linear regression for sales trend
        const regression = linearRegression(dates.map((d, i) => i + 1), // x = day index
        revenues // y = revenue
        );
        const lastDate = dates.length;
        const next7DaysPrediction = [];
        for (let i = 1; i <= 7; i++) {
            next7DaysPrediction.push({
                days_ahead: i,
                predicted_revenue: regression.predict(lastDate + i)
            });
        }
        // Moving averages
        const sma7 = revenues.length >= 7 ? simpleMovingAverage(revenues, 7) : revenues.length > 0 ? revenues[revenues.length - 1] : 0;
        const sma30 = revenues.length >= 30 ? simpleMovingAverage(revenues, 30) : revenues.length > 0 ? revenues[revenues.length - 1] : 0;
        const wma7 = revenues.length >= 7 ? weightedMovingAverage(revenues, 7) : revenues.length > 0 ? revenues[revenues.length - 1] : 0;
        const ema7 = revenues.length >= 7 ? exponentialMovingAverage(revenues, 7) : revenues.length > 0 ? revenues[revenues.length - 1] : 0;
        // Trend direction
        let trendDirection = 'stable';
        if (regression.slope > 0)
            trendDirection = 'upward';
        else if (regression.slope < 0)
            trendDirection = 'downward';
        res.json({
            success: true,
            data: {
                trend: {
                    direction: trendDirection,
                    slope: regression.slope,
                    r_squared: rSquared(revenues, revenues.map((_, i) => regression.predict(i + 1))),
                    strength: Math.abs(regression.slope) > 100000 ? 'strong' : Math.abs(regression.slope) > 10000 ? 'moderate' : 'weak'
                },
                moving_averages: {
                    sma_7: Math.max(0, sma7),
                    sma_30: Math.max(0, sma30),
                    wma_7: Math.max(0, wma7),
                    ema_7: Math.max(0, ema7)
                },
                predictions: {
                    next_7_days: next7DaysPrediction,
                    next_month: regression.predict(lastDate + 30)
                },
                summary: {
                    current_avg_daily: revenues.length > 0 ? revenues.reduce((a, b) => a + b, 0) / revenues.length : 0,
                    data_points: revenues.length
                }
            }
        });
    }
    catch (error) {
        console.error('Predictive overview error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch predictive analytics' });
    }
});
// Get stock recommendations
router.get('/stock-recommendations', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const company_id = req.user.company_id;
        // Get products with inventory data
        const [products] = await database_1.default.query(`SELECT p.id, p.name, p.sku, i.quantity, i.min_stock,
              COALESCE(SUM(ti.quantity), 0) as total_sold_30d,
              COUNT(DISTINCT DATE(t.created_at)) as selling_days
       FROM products p
       JOIN inventory i ON i.product_id = p.id
       LEFT JOIN transaction_items ti ON ti.product_id = p.id 
         AND DATE(ti.created_at) >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
       LEFT JOIN transactions t ON t.id = ti.transaction_id AND t.company_id = i.company_id
       WHERE p.company_id = ? AND NOT p.is_service
       GROUP BY p.id, i.quantity, i.min_stock
       ORDER BY total_sold_30d DESC`, [company_id]);
        const ORDER_COST = 50000; // Fixed order cost (Rp)
        const HOLDING_COST_RATE = 0.02; // 2% of product price per month
        const recommendations = products.map((product) => {
            const totalSold = Number(product.total_sold_30d);
            const sellingDays = Math.max(1, Number(product.selling_days));
            const quantity = Number(product.quantity);
            const minStock = Number(product.min_stock);
            // Calculate daily usage statistics
            const dailyUse = totalSold / 30;
            const maxDailyUse = dailyUse * 1.5; // Assume 50% variance
            const avgLeadTime = 7; // Days
            const maxLeadTime = 10;
            // Safety Stock
            const safetyStock = calculateSafetyStock(maxDailyUse, maxLeadTime, dailyUse, avgLeadTime);
            // Reorder Point
            const reorderPoint = calculateReorderPoint(dailyUse, avgLeadTime, Math.max(0, safetyStock));
            // EOQ (annual demand, order cost, holding cost)
            const annualDemand = totalSold * 12;
            const avgPrice = 1; // Default if price not available
            const holdingCost = HOLDING_COST_RATE * avgPrice * 12; // Annual holding cost
            const eoq = Math.max(1, Math.round(economicOrderQuantity(Math.max(annualDemand, 1), ORDER_COST, Math.max(holdingCost, 1))));
            // Inventory Turnover
            const avgInventory = (quantity + minStock) / 2;
            const turnoverRatio = inventoryTurnoverRatio(totalSold, avgInventory);
            // Should reorder?
            const shouldReorder = quantity <= reorderPoint;
            const shouldRestock = quantity <= minStock;
            return {
                product_id: product.id,
                name: product.name,
                sku: product.sku,
                current_stock: quantity,
                min_stock: minStock,
                daily_usage: roundTo(dailyUse, 2),
                safety_stock: roundTo(safetyStock, 0),
                reorder_point: roundTo(reorderPoint, 0),
                eoq: eoq,
                turnover_ratio: roundTo(turnoverRatio, 2),
                should_reorder: shouldReorder,
                should_restock: shouldRestock,
                recommended_order: shouldRestock ? eoq : (shouldReorder ? Math.max(eoq, reorderPoint - quantity) : 0)
            };
        });
        // Sort by urgency: restock items first, then reorder items
        recommendations.sort((a, b) => {
            if (a.should_restock && !b.should_restock)
                return -1;
            if (!a.should_restock && b.should_restock)
                return 1;
            if (a.should_reorder && !b.should_reorder)
                return -1;
            if (!a.should_reorder && b.should_reorder)
                return 1;
            return 0;
        });
        res.json({
            success: true,
            data: {
                recommendations,
                urgent_count: recommendations.filter((r) => r.should_restock).length,
                reorder_count: recommendations.filter((r) => r.should_reorder).length,
                total_products: recommendations.length
            }
        });
    }
    catch (error) {
        console.error('Stock recommendations error:', error);
        res.status(500).json({ success: false, message: 'Failed to get stock recommendations' });
    }
});
// Get ABC Analysis
router.get('/abc-analysis', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const company_id = req.user.company_id;
        // Get product revenue for last 30 days
        const [productRevenue] = await database_1.default.query(`SELECT p.id, p.name, p.sku, 
              COALESCE(SUM(ti.quantity * ti.unit_price), 0) as total_revenue,
              SUM(ti.quantity) as total_sold
       FROM products p
       LEFT JOIN transaction_items ti ON ti.product_id = p.id
         AND DATE(ti.created_at) >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
       LEFT JOIN transactions t ON t.id = ti.transaction_id AND t.status = 'completed'
       WHERE p.company_id = ?
       GROUP BY p.id, p.name, p.sku
       HAVING total_revenue > 0
       ORDER BY total_revenue DESC`, [company_id]);
        const totalRevenue = productRevenue.reduce((sum, p) => sum + Number(p.total_revenue), 0);
        // Calculate cumulative percentage and assign ABC category
        let cumulativeRevenue = 0;
        const analysis = productRevenue.map((product, index) => {
            const revenue = Number(product.total_revenue);
            const revenuePercent = totalRevenue > 0 ? (revenue / totalRevenue) * 100 : 0;
            cumulativeRevenue += revenuePercent;
            // ABC classification
            let category = 'C';
            if (cumulativeRevenue <= 80)
                category = 'A'; // Top 80% revenue
            else if (cumulativeRevenue <= 95)
                category = 'B'; // Next 15% revenue
            // else 'C' - Bottom 5% revenue
            return {
                product_id: product.id,
                name: product.name,
                sku: product.sku,
                total_revenue: revenue,
                total_sold: Number(product.total_sold),
                revenue_percentage: roundTo(revenuePercent, 2),
                cumulative_percentage: roundTo(cumulativeRevenue, 2),
                category
            };
        });
        const categoryCount = { a: 0, b: 0, c: 0 };
        analysis.forEach((item) => {
            if (item.category === 'A')
                categoryCount.a++;
            else if (item.category === 'B')
                categoryCount.b++;
            else
                categoryCount.c++;
        });
        res.json({
            success: true,
            data: {
                products: analysis,
                summary: {
                    total_revenue: totalRevenue,
                    category_a: { count: categoryCount.a, description: 'Top 80% revenue' },
                    category_b: { count: categoryCount.b, description: 'Next 15% revenue' },
                    category_c: { count: categoryCount.c, description: 'Bottom 5% revenue' }
                }
            }
        });
    }
    catch (error) {
        console.error('ABC analysis error:', error);
        res.status(500).json({ success: false, message: 'Failed to perform ABC analysis' });
    }
});
// Get sales forecast by date range
router.post('/forecast', auth_1.authenticate, auth_1.requireCompanyUser, async (req, res) => {
    try {
        const company_id = req.user.company_id;
        const { forecast_days = 30 } = req.body;
        // Get last 90 days data
        const [dailyData] = await database_1.default.query(`SELECT DATE(created_at) as date, 
              COUNT(*) as transactions, 
              COALESCE(SUM(total_amount), 0) as revenue,
              COUNT(DISTINCT customer_id) as unique_customers
       FROM transactions 
       WHERE company_id = ? AND status = 'completed' 
         AND created_at >= DATE_SUB(CURDATE(), INTERVAL 90 DAY)
       GROUP BY DATE(created_at)
       ORDER BY date ASC`, [company_id]);
        if (dailyData.length < 7) {
            return res.json({
                success: true,
                data: {
                    message: 'Insufficient data for accurate forecast. Need at least 7 days.',
                    forecast: [],
                    confidence: 'low'
                }
            });
        }
        const revenues = dailyData.map((d) => Number(d.revenue));
        const x = dailyData.map((_, i) => i + 1);
        // Multiple methods for comparison
        const regression = linearRegression(x, revenues);
        const sma = simpleMovingAverage(revenues, Math.min(14, revenues.length));
        const wma = weightedMovingAverage(revenues, Math.min(14, revenues.length));
        const ema = exponentialMovingAverage(revenues, Math.min(14, revenues.length));
        const lastX = x.length;
        const forecast = [];
        for (let i = 1; i <= forecast_days; i++) {
            const pred = regression.predict(lastX + i);
            forecast.push({
                day: i,
                date: new Date(Date.now() + i * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                linear_regression: Math.max(0, pred),
                moving_average_ema: Math.max(0, ema)
            });
        }
        res.json({
            success: true,
            data: {
                forecast,
                methods_used: {
                    linear_regression: { slope: regression.slope, intercept: regression.intercept },
                    sma_14: sma,
                    wma_14: wma,
                    ema_14: ema
                },
                confidence: dailyData.length >= 30 ? 'high' : dailyData.length >= 14 ? 'medium' : 'low'
            }
        });
    }
    catch (error) {
        console.error('Sales forecast error:', error);
        res.status(500).json({ success: false, message: 'Failed to generate forecast' });
    }
});
function roundTo(num, decimals) {
    return Math.round(num * Math.pow(10, decimals)) / Math.pow(10, decimals);
}
exports.default = router;
