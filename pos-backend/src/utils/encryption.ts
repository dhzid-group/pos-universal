import crypto from 'crypto';

// Get encryption key from environment or generate from a base key
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'default-encryption-key-32chars!!';
const ALGORITHM = 'aes-256-cbc';
const IV_LENGTH = 16; // AES block size

/**
 * Derive a 32-byte key from the encryption key using SHA-256
 */
function getKey(): Buffer {
  return crypto.createHash('sha256').update(ENCRYPTION_KEY).digest();
}

/**
 * Encrypt data using AES-256-CBC
 * @param text - Plain text to encrypt
 * @returns Encrypted string in format: iv:encryptedData
 */
export function encrypt(text: string): string {
  if (!text) return '';
  
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  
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
export function decrypt(text: string): string {
  if (!text) return '';
  
  const parts = text.split(':');
  if (parts.length !== 2) {
    console.error('Invalid encrypted data format');
    return '';
  }
  
  const iv = Buffer.from(parts[0], 'hex');
  const encryptedText = parts[1];
  
  try {
    const decipher = crypto.createDecipheriv(ALGORITHM, getKey(), iv);
    let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (error) {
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
export function encryptFields(obj: Record<string, any>, fields: string[]): Record<string, any> {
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
export function decryptFields(obj: Record<string, any>, fields: string[]): Record<string, any> {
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
export function hashData(data: string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

/**
 * Generate a random secure token
 * @param length - Token length in bytes (default 32)
 * @returns Hex-encoded token
 */
export function generateSecureToken(length: number = 32): string {
  return crypto.randomBytes(length).toString('hex');
}

export const PAYROLL_ENCRYPTED_FIELDS = [
  'base_salary',
  'allowances',
  'deductions',
  'overtime_pay',
  'bonus',
  'total_gross',
  'total_net'
];