"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.apiRateLimiter = exports.authRateLimiter = exports.rateLimiter = void 0;
const rateLimitStore = new Map();
const rateLimiter = (options = {}) => {
    const windowMs = options.windowMs || 15 * 60 * 1000; // 15 minutes default
    const max = options.max || 100; // 100 requests default
    const message = options.message || 'Too many requests, please try again later';
    return (req, res, next) => {
        const key = req.ip || req.connection.remoteAddress || 'unknown';
        const now = Date.now();
        const entry = rateLimitStore.get(key);
        if (!entry || now > entry.resetTime) {
            rateLimitStore.set(key, { count: 1, resetTime: now + windowMs });
            return next();
        }
        entry.count++;
        if (entry.count > max) {
            res.setHeader('X-RateLimit-Limit', max.toString());
            res.setHeader('X-RateLimit-Remaining', '0');
            res.setHeader('X-RateLimit-Reset', new Date(entry.resetTime).toISOString());
            return res.status(429).json({ success: false, message });
        }
        res.setHeader('X-RateLimit-Limit', max.toString());
        res.setHeader('X-RateLimit-Remaining', (max - entry.count).toString());
        res.setHeader('X-RateLimit-Reset', new Date(entry.resetTime).toISOString());
        next();
    };
};
exports.rateLimiter = rateLimiter;
// Stricter limits for auth endpoints
exports.authRateLimiter = (0, exports.rateLimiter)({ windowMs: 15 * 60 * 1000, max: 50 });
// General API limits - increased for development
exports.apiRateLimiter = (0, exports.rateLimiter)({ windowMs: 15 * 60 * 1000, max: 1000 });
// Cleanup old entries periodically
setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of rateLimitStore.entries()) {
        if (now > entry.resetTime) {
            rateLimitStore.delete(key);
        }
    }
}, 60 * 1000); // Clean every minute
