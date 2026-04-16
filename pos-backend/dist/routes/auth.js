"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const database_1 = __importDefault(require("../config/database"));
const router = (0, express_1.Router)();
router.post('/register', async (req, res) => {
    const connection = await database_1.default.getConnection();
    try {
        await connection.beginTransaction();
        const { company_key, company_name, username, email, password, full_name, role, store_id } = req.body;
        // Check if company key already exists
        const [existingCompany] = await connection.query('SELECT id FROM companies WHERE company_key = ?', [company_key]);
        let company_id;
        if (existingCompany.length === 0) {
            // Create new company
            const [companyResult] = await connection.query('INSERT INTO companies (company_key, name) VALUES (?, ?)', [company_key, company_name || company_key]);
            company_id = companyResult.insertId;
        }
        else {
            company_id = existingCompany[0].id;
        }
        // Check if user exists
        const [existingUsers] = await connection.query('SELECT id FROM users WHERE email = ?', [email]);
        if (existingUsers.length > 0) {
            await connection.rollback();
            return res.status(400).json({ success: false, message: 'Email already registered' });
        }
        // Hash password
        const hashedPassword = await bcryptjs_1.default.hash(password, 10);
        // Insert user
        const [result] = await connection.query('INSERT INTO users (company_id, username, email, password, full_name, role, store_id) VALUES (?, ?, ?, ?, ?, ?, ?)', [company_id, username, email, hashedPassword, full_name, role || 'admin', store_id || null]);
        await connection.commit();
        res.status(201).json({
            success: true,
            message: 'Registration successful. You can now login.',
            userId: result.insertId
        });
    }
    catch (error) {
        await connection.rollback();
        console.error('Register error:', error);
        res.status(500).json({ success: false, message: 'Registration failed' });
    }
    finally {
        connection.release();
    }
});
router.post('/login', async (req, res) => {
    try {
        const { company_key, email, password } = req.body;
        // Find company by key
        const [companies] = await database_1.default.query('SELECT id FROM companies WHERE company_key = ?', [company_key]);
        if (companies.length === 0) {
            return res.status(404).json({ success: false, message: 'Company not found' });
        }
        const company_id = companies[0].id;
        // Find user
        const [users] = await database_1.default.query('SELECT u.*, s.name as store_name, c.name as company_name FROM users u LEFT JOIN stores s ON u.store_id = s.id JOIN companies c ON u.company_id = c.id WHERE u.email = ? AND u.company_id = ? AND u.is_active = TRUE', [email, company_id]);
        if (users.length === 0) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }
        const user = users[0];
        // Verify password
        const isValidPassword = await bcryptjs_1.default.compare(password, user.password);
        if (!isValidPassword) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }
        // Update last login
        await database_1.default.query('UPDATE users SET last_login = NOW() WHERE id = ?', [user.id]);
        // Generate JWT token
        const token = jsonwebtoken_1.default.sign({
            id: user.id,
            company_id: user.company_id,
            store_id: user.store_id,
            role: user.role,
            email: user.email
        }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN ?? '7d' });
        res.json({
            success: true,
            token,
            user: {
                id: user.id,
                email: user.email,
                full_name: user.full_name,
                role: user.role,
                company_id: user.company_id,
                company_name: user.company_name,
                store_id: user.store_id,
                store_name: user.store_name
            }
        });
    }
    catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ success: false, message: 'Login failed' });
    }
});
exports.default = router;
