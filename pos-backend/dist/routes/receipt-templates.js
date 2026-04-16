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
const receiptTemplateRenderer_1 = require("../utils/receiptTemplateRenderer");
const router = (0, express_1.Router)();
router.use(auth_1.authenticate, auth_1.requireCompanyUser);
// Get receipt templates for company
router.get('/', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const [templates] = await pool.query(`SELECT * FROM receipt_templates WHERE company_id = ? ORDER BY is_default DESC, created_at DESC`, [company_id]);
        console.log('=== DEBUG GET templates ===');
        console.log('Template count:', templates.length);
        if (templates.length > 0) {
            console.log('First template raw elements:', templates[0].elements);
            console.log('First template elements type:', typeof templates[0].elements);
        }
        // Parse elements JSON for each template (mysql2 may auto-parse JSON columns)
        const parsedTemplates = templates.map((t) => {
            try {
                let parsed = [];
                if (t.elements) {
                    if (typeof t.elements === 'string') {
                        parsed = JSON.parse(t.elements);
                    }
                    else if (Array.isArray(t.elements)) {
                        parsed = t.elements;
                    }
                    else if (typeof t.elements === 'object') {
                        parsed = [t.elements]; // single object, wrap in array
                    }
                }
                return {
                    ...t,
                    elements: parsed
                };
            }
            catch (e) {
                console.error('Parse error for template', t.id, ':', e);
                return { ...t, elements: [] };
            }
        });
        res.json({ success: true, data: parsedTemplates });
    }
    catch (error) {
        console.error('Get receipt templates error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch receipt templates' });
    }
});
// Create receipt template
router.post('/', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const { name, header_text, footer_text, show_company_logo, show_company_name, show_company_address, show_cashier, show_tax_number, show_transaction_date, show_thank_you_message, custom_css, paper_width, is_default, elements } = req.body;
        if (is_default) {
            await pool.query(`UPDATE receipt_templates SET is_default = FALSE WHERE company_id = ?`, [company_id]);
        }
        const elementsJson = elements ? JSON.stringify(elements) : '[]';
        const [result] = await pool.query(`INSERT INTO receipt_templates 
       (company_id, name, header_text, footer_text, show_company_logo, show_company_name, show_company_address, show_cashier, show_tax_number, show_transaction_date, show_thank_you_message, custom_css, paper_width, is_default, elements)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [company_id, name, header_text || '', footer_text || '', show_company_logo !== false, show_company_name !== false, show_company_address !== false, show_cashier !== false, show_tax_number !== false, show_transaction_date !== false, show_thank_you_message !== false, custom_css || '', paper_width || 80, is_default || false, elementsJson]);
        res.json({ success: true, data: { template_id: result.insertId } });
    }
    catch (error) {
        console.error('Create receipt template error:', error);
        res.status(500).json({ success: false, message: 'Failed to create receipt template' });
    }
});
// Update receipt template
router.put('/:id', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const templateId = parseInt(req.params.id);
        const { name, header_text, footer_text, show_company_logo, show_company_name, show_company_address, show_cashier, show_tax_number, show_transaction_date, show_thank_you_message, custom_css, paper_width, is_default, elements } = req.body;
        if (is_default) {
            await pool.query(`UPDATE receipt_templates SET is_default = FALSE WHERE company_id = ? AND id != ?`, [company_id, templateId]);
        }
        const elementsJson = elements ? JSON.stringify(elements) : '[]';
        await pool.query(`UPDATE receipt_templates SET 
       name = ?, header_text = ?, footer_text = ?, show_company_logo = ?, show_company_name = ?, 
       show_company_address = ?, show_cashier = ?, show_tax_number = ?, show_transaction_date = ?, 
       show_thank_you_message = ?, custom_css = ?, paper_width = ?, is_default = ?, elements = ?
       WHERE id = ? AND company_id = ?`, [name, header_text, footer_text, show_company_logo, show_company_name, show_company_address, show_cashier, show_tax_number, show_transaction_date, show_thank_you_message, custom_css, paper_width, is_default, elementsJson, templateId, company_id]);
        res.json({ success: true, message: 'Template updated' });
    }
    catch (error) {
        console.error('Update receipt template error:', error);
        res.status(500).json({ success: false, message: 'Failed to update template' });
    }
});
// Delete receipt template
router.delete('/:id', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const templateId = parseInt(req.params.id);
        const [result] = await pool.query(`DELETE FROM receipt_templates WHERE id = ? AND company_id = ?`, [templateId, company_id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, message: 'Template not found' });
        }
        res.json({ success: true, message: 'Template deleted' });
    }
    catch (error) {
        console.error('Delete receipt template error:', error);
        res.status(500).json({ success: false, message: 'Failed to delete template' });
    }
});
// Render receipt as text for RawBT printing
router.post('/render/:transactionId', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const transactionId = parseInt(req.params.transactionId);
        const { template_id: requestedTemplateId } = req.body;
        // Get transaction
        const [transactions] = await pool.query(`SELECT t.*, s.name as store_name, s.address as store_address, s.phone as store_phone,
              u.full_name as cashier_name, c.name as customer_name
       FROM transactions t
       JOIN stores s ON t.store_id = s.id
       LEFT JOIN users u ON t.cashier_id = u.id
       LEFT JOIN customers c ON t.customer_id = c.id
       WHERE t.id = ? AND t.company_id = ?`, [transactionId, company_id]);
        if (transactions.length === 0) {
            return res.status(404).json({ success: false, message: 'Transaction not found' });
        }
        const transaction = transactions[0];
        // Get items
        const [items] = await pool.query(`SELECT ti.*, p.name as product_name, p.sku
       FROM transaction_items ti
       JOIN products p ON ti.product_id = p.id
       WHERE ti.transaction_id = ?`, [transactionId]);
        // Get company
        const [companies] = await pool.query(`SELECT * FROM companies WHERE id = ?`, [company_id]);
        const company = companies[0];
        // Get template - use requested or default
        let template = null;
        if (requestedTemplateId) {
            const [templates] = await pool.query(`SELECT * FROM receipt_templates WHERE id = ? AND company_id = ?`, [requestedTemplateId, company_id]);
            template = templates.length > 0 ? templates[0] : null;
        }
        else {
            const [templates] = await pool.query(`SELECT * FROM receipt_templates WHERE company_id = ? AND is_default = TRUE LIMIT 1`, [company_id]);
            template = templates.length > 0 ? templates[0] : null;
        }
        // Parse template elements
        let elements = [];
        if (template?.elements) {
            try {
                elements = typeof template.elements === 'string'
                    ? JSON.parse(template.elements)
                    : template.elements;
            }
            catch (e) {
                console.error('Error parsing template elements:', e);
            }
        }
        const paperWidth = template?.paper_width || 80;
        // Build context
        const context = {
            company: {
                name: company.name,
                email: company.email,
                phone: company.phone,
                address: company.address,
                tax_number: company.tax_number,
                logo_url: company.logo_url,
            },
            store: {
                name: transaction.store_name,
                address: transaction.store_address,
                phone: transaction.store_phone,
                email: undefined,
            },
            transaction: {
                transaction_number: transaction.transaction_number,
                created_at: transaction.created_at,
                cashier_name: transaction.cashier_name,
                customer_name: transaction.customer_name,
                subtotal: parseFloat(transaction.subtotal) || 0,
                discount_amount: parseFloat(transaction.discount_amount) || 0,
                tax_amount: parseFloat(transaction.tax_amount) || 0,
                total_amount: parseFloat(transaction.total_amount) || 0,
                payment_method: transaction.payment_method,
                payment_amount: parseFloat(transaction.payment_amount) || 0,
                change_amount: parseFloat(transaction.change_amount) || 0,
                status: transaction.status,
                notes: transaction.notes,
            },
            items: items.map((item) => ({
                product_name: item.product_name,
                name: item.product_name,
                sku: item.sku,
                quantity: parseFloat(item.quantity) || 0,
                unit_price: parseFloat(item.unit_price) || 0,
                price: parseFloat(item.unit_price) || 0,
                discount_amount: parseFloat(item.discount_amount) || 0,
                subtotal: parseFloat(item.subtotal) || 0,
            })),
            template: {
                name: template?.name || 'Default',
                header_text: template?.header_text || '',
                footer_text: template?.footer_text || 'Terima kasih atas kunjungan Anda!',
                paper_width: paperWidth,
            },
        };
        const receiptText = (0, receiptTemplateRenderer_1.renderFullReceipt)(elements, context, paperWidth);
        console.log('=== DEBUG: Receipt render for transactionId:', transactionId);
        console.log('Context transaction number:', context.transaction.transaction_number);
        console.log('Context subtotal:', context.transaction.subtotal);
        console.log('Context total:', context.transaction.total_amount);
        console.log('Context items count:', context.items.length);
        console.log('Elements count:', elements.length);
        console.log('Paper width:', paperWidth);
        console.log('Template:', template?.name || 'Default');
        console.log('Receipt text preview:', receiptText.substring(0, 200));
        console.log('=== END DEBUG ===');
        res.json({
            success: true,
            data: {
                receipt_text: receiptText,
                paper_width: paperWidth,
                template_name: template?.name || 'Default',
                template
            }
        });
    }
    catch (error) {
        console.error('Render receipt error:', error);
        res.status(500).json({ success: false, message: 'Failed to render receipt', error: error.message });
    }
});
// Get receipt data for a transaction (legacy endpoint)
router.get('/receipt/:transactionId', async (req, res) => {
    try {
        const pool = (await Promise.resolve().then(() => __importStar(require('../config/database')))).default;
        const company_id = req.user.company_id;
        const transactionId = parseInt(req.params.transactionId);
        // Get transaction
        const [transactions] = await pool.query(`SELECT t.*, s.name as store_name, s.address as store_address, s.phone as store_phone
       FROM transactions t
       JOIN stores s ON t.store_id = s.id
       WHERE t.id = ? AND t.company_id = ?`, [transactionId, company_id]);
        if (transactions.length === 0) {
            return res.status(404).json({ success: false, message: 'Transaction not found' });
        }
        const transaction = transactions[0];
        // Get items
        const [items] = await pool.query(`SELECT ti.*, p.name as product_name, p.sku
       FROM transaction_items ti
       JOIN products p ON ti.product_id = p.id
       WHERE ti.transaction_id = ?`, [transactionId]);
        // Get template
        const [templates] = await pool.query(`SELECT * FROM receipt_templates WHERE company_id = ? AND is_default = TRUE LIMIT 1`, [company_id]);
        const template = templates.length > 0 ? templates[0] : {
            show_company_logo: true,
            show_company_name: true,
            show_company_address: true,
            show_cashier: true,
            show_tax_number: false,
            show_transaction_date: true,
            show_thank_you_message: true,
            header_text: '',
            footer_text: 'Terima kasih atas kunjungan Anda!',
            paper_width: 80
        };
        // Get company info
        const [companies] = await pool.query(`SELECT * FROM companies WHERE id = ?`, [company_id]);
        res.json({
            success: true,
            data: {
                company: companies[0],
                store: {
                    name: transaction.store_name,
                    address: transaction.store_address,
                    phone: transaction.store_phone
                },
                transaction: {
                    number: transaction.transaction_number,
                    date: transaction.created_at,
                    cashier: transaction.cashier_id,
                    subtotal: transaction.subtotal,
                    discount: transaction.discount_amount,
                    tax: transaction.tax_amount,
                    total: transaction.total_amount,
                    payment_method: transaction.payment_method,
                    payment_amount: transaction.payment_amount,
                    change: transaction.change_amount,
                    status: transaction.status
                },
                items,
                template
            }
        });
    }
    catch (error) {
        console.error('Get receipt data error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch receipt data' });
    }
});
exports.default = router;
