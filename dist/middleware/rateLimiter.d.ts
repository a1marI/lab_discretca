import { Request, Response, NextFunction } from 'express';
declare class RateLimiter {
    private requests;
    private readonly WINDOW_MS;
    private readonly MAX_REQUESTS;
    constructor();
    private cleanup;
    private getKey;
    middleware(): (req: Request, res: Response, next: NextFunction) => void;
}
export declare const rateLimiter: RateLimiter;
export {};
