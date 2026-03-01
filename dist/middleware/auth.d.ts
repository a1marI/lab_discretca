import { Request, Response, NextFunction } from 'express';
export interface AuthUser {
    userId: string;
    username: string;
}
export interface AuthRequest extends Request {
    user?: AuthUser;
}
export declare function authenticateToken(req: AuthRequest, res: Response, next: NextFunction): void;
export declare function generateToken(userId: string, username: string): string;
