"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PAYROLL_ENCRYPTED_FIELDS = void 0;
exports.encrypt = encrypt;
exports.decrypt = decrypt;
exports.encryptFields = encryptFields;
exports.decryptFields = decryptFields;
exports.hashData = hashData;
exports.generateSecureToken = generateSecureToken;
const crypto_1 = __importDefault(require("crypto"));
// Get encryption key from environment or generate from a base key
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'default-encryption-key-32chars!!';
const ALGORITHM = 'aes-256-cbc';
const IV_LENGTH = 16; // AES block size
/**
 * Derive a 32-byte key from the encryption key using SHA-256
 */
function getKey() {
    return crypto_1.default.createHash('sha256').update(ENCRYPTION_KEY).digest();
}
/**
 * Encrypt data using AES-256-CBC
 * @param text - Plain text to encrypt
 * @returns Encrypted string in format: iv:encryptedData
 */
function encrypt(text) {
    if (!text)
        return '';
    const iv = crypto_1.default.randomBytes(IV_LENGTH);
    const cipher = crypto_1.default.createCipheriv(ALGORITHM, getKey(), iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    // Return iv:encrypted format
    return `${iv.toString('hex')}:${encrypted}`;
}
/**
 * Decrypt data using AES-256-CBC
 * @param text - Encrypted string in format: iv:encryptedData
 * @returns Decrypted plain text
 */
function decrypt(text) {
    if (!text)
        return '';
    const parts = text.split(':');
    if (parts.length !== 2) {
        console.error('Invalid encrypted data format');
        return '';
    }
    const iv = Buffer.from(parts[0], 'hex');
    const encryptedText = parts[1];
    try {
        const decipher = crypto_1.default.createDecipheriv(ALGORITHM, getKey(), iv);
        let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
    }
    catch (error) {
        console.error('Decryption error:', error);
        return '';
    }
}
/**
 * Encrypt an object's specified fields
 * @param obj - Object to encrypt fields from
 * @param fields - Array of field names to encrypt
 * @returns New object with encrypted fields
 */
function encryptFields(obj, fields) {
    const result = { ...obj };
    fields.forEach(field => {
        if (result[field] !== undefined && result[field] !== null) {
            result[field] = encrypt(String(result[field]));
        }
    });
    return result;
}
/**
 * Decrypt an object's specified fields
 * @param obj - Object to decrypt fields from
 * @param fields - Array of field names to decrypt
 * @returns New object with decrypted fields
 */
function decryptFields(obj, fields) {
    const result = { ...obj };
    fields.forEach(field => {
        if (result[field] !== undefined && result[field] !== null) {
            result[field] = decrypt(String(result[field]));
        }
    });
    return result;
}
/**
 * Hash sensitive data for secure storage (one-way)
 * @param data - Data to hash
 * @returns SHA-256 hash
 */
function hashData(data) {
    return crypto_1.default.createHash('sha256').update(data).digest('hex');
}
/**
 * Generate a random secure token
 * @param length - Token length in bytes (default 32)
 * @returns Hex-encoded token
 */
function generateSecureToken(length = 32) {
    return crypto_1.default.randomBytes(length).toString('hex');
}
exports.PAYROLL_ENCRYPTED_FIELDS = [
    'base_salary',
    'allowances',
    'deductions',
    'overtime_pay',
    'bonus',
    'total_gross',
    'total_net'
];
