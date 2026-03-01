export interface Task {
    id: string;
    title: string;
    description: string;
    status: 'pending' | 'in_progress' | 'completed';
    priority: 'low' | 'medium' | 'high';
    createdAt: string;
    updatedAt: string;
    userId: string;
}
export interface CreateTaskRequest {
    title: string;
    description?: string;
    priority?: 'low' | 'medium' | 'high';
}
export interface UpdateTaskRequest {
    title?: string;
    description?: string;
    status?: 'pending' | 'in_progress' | 'completed';
    priority?: 'low' | 'medium' | 'high';
}
export interface TaskResponse {
    id: string;
    title: string;
    description: string;
    status: string;
    priority: string;
    createdAt: string;
    updatedAt: string;
    userId: string;
}
export interface User {
    id: string;
    username: string;
    password: string;
}
export interface AuthRequest extends Express.Request {
    user?: {
        userId: string;
        username: string;
    };
}
export interface ErrorResponse {
    error: string;
    message: string;
    details?: any;
}
export interface IdempotencyRecord {
    key: string;
    response: any;
    createdAt: number;
}
