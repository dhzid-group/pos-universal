// Simple in-memory cache utility (can be replaced with Redis later)
interface CacheEntry {
  data: any;
  expiry: number;
}

const cache = new Map<string, CacheEntry>();

export const cacheService = {
  get: (key: string): any | null => {
    const entry = cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiry) {
      cache.delete(key);
      return null;
    }
    return entry.data;
  },

  set: (key: string, data: any, ttlSeconds: number = 300) => {
    cache.set(key, {
      data,
      expiry: Date.now() + (ttlSeconds * 1000)
    });
  },

  delete: (key: string) => {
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
setInterval(() => cacheService.cleanup(), 5 * 60 * 1000);

// Cache middleware for routes
export const cacheMiddleware = (ttlSeconds: number = 300) => {
  return (req: any, res: any, next: any) => {
    const key = `cache:${req.originalUrl || req.url}`;
    const cached = cacheService.get(key);

    if (cached) {
      return res.json(cached);
    }

    const originalJson = res.json.bind(res);
    res.json = (body: any) => {
      if (res.statusCode === 200) {
        cacheService.set(key, body, ttlSeconds);
      }
      return originalJson(body);
    };

    next();
  };
};

export default cacheService;