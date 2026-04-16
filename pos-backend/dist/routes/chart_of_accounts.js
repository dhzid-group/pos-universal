"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const database_1 = __importDefault(require("../config/database"));
const router = (0, express_1.Router)();
// Temporarily disable feature check for chart_of_accounts routes
// router.use(checkFeatureAccess('enable_chart_of_accounts'));
// GET /api/chart_of_accounts - Get all accounts for the current company
router.get('/', auth_1.authenticate, async (req, res) => {
    try {
        const { company_id } = req.user;
        const { type, is_active } = req.query;
        let query = `
      SELECT COA.*, COA2.account_name as parent_account_name
      FROM chart_of_accounts COA
      LEFT JOIN chart_of_accounts COA2 ON COA.parent_account_id = COA2.id
      WHERE COA.company_id = ?
    `;
        const params = [company_id];
        if (type) {
            query += ' AND COA.account_type = ?';
            params.push(type);
        }
        if (is_active !== undefined) {
            query += ' AND COA.is_active = ?';
            params.push(is_active === 'true');
        }
        query += ' ORDER BY COA.account_code, COA.account_name';
        const [rows] = await database_1.default.query(query, params);
        res.json({ success: true, data: rows });
    }
    catch (error) {
        console.error('Error fetching chart of accounts:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch chart of accounts' });
    }
});
// GET /api/chart_of_accounts/:id - Get a specific account
router.get('/:id', auth_1.authenticate, async (req, res) => {
    try {
        const { id } = req.params;
        const { company_id } = req.user;
        const [rows] = await database_1.default.query('SELECT * FROM chart_of_accounts WHERE id = ? AND company_id = ?', [id, company_id]);
        if (rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Account not found' });
        }
        res.json({ success: true, data: rows[0] });
    }
    catch (error) {
        console.error('Error fetching account:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch account' });
    }
});
// POST /api/chart_of_accounts - Create a new account
router.post('/', auth_1.authenticate, auth_1.requireAdminOrManager, async (req, res) => {
    const connection = await database_1.default.getConnection();
    try {
        const { company_id } = req.user;
        const { account_code, account_name, account_type, parent_account_id, opening_balance = 0, opening_balance_type = 'debit' } = req.body;
        // Validate required fields
        if (!account_code || !account_name || !account_type) {
            return res.status(400).json({ success: false, message: 'Account code, name, and type are required' });
        }
        // Check if account code already exists for this company
        const [existingAccounts] = await connection.query('SELECT id FROM chart_of_accounts WHERE account_code = ? AND company_id = ?', [account_code, company_id]);
        if (existingAccounts.length > 0) {
            return res.status(409).json({ success: false, message: 'Account code already exists' });
        }
        // If parent_account_id is provided, check if it exists and belongs to the same company
        if (parent_account_id) {
            const [parentAccounts] = await connection.query('SELECT id FROM chart_of_accounts WHERE id = ? AND company_id = ?', [parent_account_id, company_id]);
            if (parentAccounts.length === 0) {
                return res.status(400).json({ success: false, message: 'Parent account not found' });
            }
        }
        await connection.query('INSERT INTO chart_of_accounts (company_id, account_code, account_name, account_type, parent_account_id, opening_balance, opening_balance_type, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [company_id, account_code, account_name, account_type, parent_account_id || null, opening_balance, opening_balance_type, req.user.id]);
        res.status(201).json({ success: true, message: 'Account created successfully' });
    }
    catch (error) {
        console.error('Error creating account:', error);
        res.status(500).json({ success: false, message: 'Failed to create account' });
    }
    finally {
        connection.release();
    }
});
// PUT /api/chart_of_accounts/:id - Update an account
router.put('/:id', auth_1.authenticate, auth_1.requireAdminOrManager, async (req, res) => {
    const connection = await database_1.default.getConnection();
    try {
        const { id } = req.params;
        const { company_id } = req.user;
        const { account_code, account_name, account_type, parent_account_id, is_active, opening_balance, opening_balance_type } = req.body;
        // Check if account exists and belongs to the company
        const [existingAccounts] = await connection.query('SELECT id FROM chart_of_accounts WHERE id = ? AND company_id = ?', [id, company_id]);
        if (existingAccounts.length === 0) {
            return res.status(404).json({ success: false, message: 'Account not found' });
        }
        // If account_code is being updated, check for conflicts
        if (account_code) {
            const [conflictAccounts] = await connection.query('SELECT id FROM chart_of_accounts WHERE account_code = ? AND company_id = ? AND id != ?', [account_code, company_id, id]);
            if (conflictAccounts.length > 0) {
                return res.status(409).json({ success: false, message: 'Account code already exists' });
            }
        }
        // If parent_account_id is provided, check if it exists and is not the same account
        if (parent_account_id) {
            if (parseInt(parent_account_id) === parseInt(id)) {
                return res.status(400).json({ success: false, message: 'An account cannot be its own parent' });
            }
            const [parentAccounts] = await connection.query('SELECT id FROM chart_of_accounts WHERE id = ? AND company_id = ?', [parent_account_id, company_id]);
            if (parentAccounts.length === 0) {
                return res.status(400).json({ success: false, message: 'Parent account not found' });
            }
        }
        const updateFields = [];
        const updateValues = [];
        if (account_code) {
            updateFields.push('account_code = ?');
            updateValues.push(account_code);
        }
        if (account_name) {
            updateFields.push('account_name = ?');
            updateValues.push(account_name);
        }
        if (account_type) {
            updateFields.push('account_type = ?');
            updateValues.push(account_type);
        }
        if (parent_account_id !== undefined) {
            updateFields.push('parent_account_id = ?');
            updateValues.push(parent_account_id);
        }
        if (is_active !== undefined) {
            updateFields.push('is_active = ?');
            updateValues.push(is_active);
        }
        if (opening_balance !== undefined) {
            updateFields.push('opening_balance = ?');
            updateValues.push(opening_balance);
        }
        if (opening_balance_type !== undefined) {
            updateFields.push('opening_balance_type = ?');
            updateValues.push(opening_balance_type);
        }
        if (updateFields.length === 0) {
            return res.status(400).json({ success: false, message: 'No fields to update' });
        }
        updateValues.push(id);
        await connection.query(`UPDATE chart_of_accounts SET ${updateFields.join(', ')} WHERE id = ? AND company_id = ?`, updateValues.concat(company_id));
        res.json({ success: true, message: 'Account updated successfully' });
    }
    catch (error) {
        console.error('Error updating account:', error);
        res.status(500).json({ success: false, message: 'Failed to update account' });
    }
    finally {
        connection.release();
    }
});
// DELETE /api/chart_of_accounts/:id - Delete an account
router.delete('/:id', auth_1.authenticate, auth_1.requireAdminOrManager, async (req, res) => {
    const connection = await database_1.default.getConnection();
    try {
        const { id } = req.params;
        const { company_id } = req.user;
        // Check if account exists and belongs to the company
        const [existingAccounts] = await connection.query('SELECT id FROM chart_of_accounts WHERE id = ? AND company_id = ?', [id, company_id]);
        if (existingAccounts.length === 0) {
            return res.status(404).json({ success: false, message: 'Account not found' });
        }
        // Check if this account has any child accounts
        const [childAccounts] = await connection.query('SELECT id FROM chart_of_accounts WHERE parent_account_id = ?', [id]);
        if (childAccounts.length > 0) {
            return res.status(400).json({ success: false, message: 'Cannot delete account with child accounts' });
        }
        // Check if this account has been used in journal entries
        const [journalLines] = await connection.query('SELECT id FROM journal_entry_lines WHERE account_code = (SELECT account_code FROM chart_of_accounts WHERE id = ?)', [id]);
        if (journalLines.length > 0) {
            return res.status(400).json({ success: false, message: 'Cannot delete account that has been used in journal entries' });
        }
        await connection.query('DELETE FROM chart_of_accounts WHERE id = ? AND company_id = ?', [id, company_id]);
        res.json({ success: true, message: 'Account deleted successfully' });
    }
    catch (error) {
        console.error('Error deleting account:', error);
        res.status(500).json({ success: false, message: 'Failed to delete account' });
    }
    finally {
        connection.release();
    }
});
exports.default = router;
