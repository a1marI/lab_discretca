export interface Task {
    id: string;
    title: string;
    description: string;
    status: 'pending' | 'in_progress' | 'completed';
    priority: 'low' | 'medium' | 'high';
    createdAt: string;
    updatedAt: string;
    userId: string;
    dueDate?: string;
    tags?: string[];
}
export interface User {
    id: string;
    username: string;
    password: string;
}
