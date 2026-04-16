"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cacheMiddleware = exports.cacheService = void 0;
const cache = new Map();
exports.cacheService = {
    get: (key) => {
        const entry = cache.get(key);
        if (!entry)
            return null;
        if (Date.now() > entry.expiry) {
            cache.delete(key);
            return null;
        }
        return entry.data;
    },
    set: (key, data, ttlSeconds = 300) => {
        cache.set(key, {
            data,
            expiry: Date.now() + (ttlSeconds * 1000)
        });
    },
    delete: (key) => {
        cache.delete(key);
    },
    clear: () => {
        cache.clear();
    },
    // Clean expired entries
    cleanup: () => {
        const now = Date.now();
        for (const [key, entry] of cache.entries()) {
            if (now > entry.expiry) {
                cache.delete(key);
            }
        }
    }
};
// Auto cleanup every 5 minutes
setInterval(() => exports.cacheService.cleanup(), 5 * 60 * 1000);
// Cache middleware for routes
const cacheMiddleware = (ttlSeconds = 300) => {
    return (req, res, next) => {
        const key = `cache:${req.originalUrl || req.url}`;
        const cached = exports.cacheService.get(key);
        if (cached) {
            return res.json(cached);
        }
        const originalJson = res.json.bind(res);
        res.json = (body) => {
            if (res.statusCode === 200) {
                exports.cacheService.set(key, body, ttlSeconds);
            }
            return originalJson(body);
        };
        next();
    };
};
exports.cacheMiddleware = cacheMiddleware;
exports.default = exports.cacheService;
