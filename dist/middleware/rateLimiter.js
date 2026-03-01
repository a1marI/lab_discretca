"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rateLimiter = void 0;
// Простая реализация rate limiting в памяти
class RateLimiter {
    constructor() {
        this.requests = new Map();
        this.WINDOW_MS = 60 * 1000; // 1 минута
        this.MAX_REQUESTS = 100; // 100 запросов в минуту
        // Очистка старых записей каждую минуту
        setInterval(() => this.cleanup(), 60000);
    }
    cleanup() {
        const now = Date.now();
        for (const [key, value] of this.requests.entries()) {
            if (now > value.resetTime) {
                this.requests.delete(key);
            }
        }
    }
    // Получение ключа для rate limiting (IP + userId если есть)
    getKey(req) {
        const ip = req.ip || req.socket.remoteAddress || 'unknown';
        const userId = req.user?.userId || '';
        return `${ip}:${userId}`;
    }
    middleware() {
        return (req, res, next) => {
            const key = this.getKey(req);
            const now = Date.now();
            let record = this.requests.get(key);
            if (!record || now > record.resetTime) {
                // Новое окно
                record = {
                    count: 1,
                    resetTime: now + this.WINDOW_MS
                };
                this.requests.set(key, record);
            }
            else {
                record.count++;
            }
            const remaining = Math.max(0, this.MAX_REQUESTS - record.count);
            const resetTimeSeconds = Math.ceil((record.resetTime - now) / 1000);
            // Установка заголовков
            res.setHeader('X-Limit-Limit', this.MAX_REQUESTS.toString());
            res.setHeader('X-Limit-Remaining', remaining.toString());
            res.setHeader('X-Limit-Reset', resetTimeSeconds.toString());
            if (record.count > this.MAX_REQUESTS) {
                res.setHeader('Retry-After', resetTimeSeconds.toString());
                res.status(429).json({
                    error: 'Too Many Requests',
                    message: 'Превышен лимит запросов. Попробуйте позже.',
                    retryAfter: resetTimeSeconds
                });
                return;
            }
            next();
        };
    }
}
exports.rateLimiter = new RateLimiter();
