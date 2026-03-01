// Middleware для ограничения частоты запросов (Rate Limiting)
import { Request, Response, NextFunction } from 'express';

// Простая реализация rate limiting в памяти
class RateLimiter {
  private requests: Map<string, { count: number; resetTime: number }> = new Map();
  private readonly WINDOW_MS = 60 * 1000; // 1 минута
  private readonly MAX_REQUESTS = 100; // 100 запросов в минуту

  constructor() {
    // Очистка старых записей каждую минуту
    setInterval(() => this.cleanup(), 60000);
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, value] of this.requests.entries()) {
      if (now > value.resetTime) {
        this.requests.delete(key);
      }
    }
  }

  // Получение ключа для rate limiting (IP + userId если есть)
  private getKey(req: Request): string {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const userId = (req as any).user?.userId || '';
    return `${ip}:${userId}`;
  }

  middleware() {
    return (req: Request, res: Response, next: NextFunction): void => {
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
      } else {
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

export const rateLimiter = new RateLimiter();
