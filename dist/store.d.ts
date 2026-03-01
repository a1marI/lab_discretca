import { Task, User } from './types';
declare class InMemoryStore {
    private tasks;
    private users;
    private idempotencyKeys;
    constructor();
    private initializeTestData;
    getAllTasks(): Task[];
    getTaskById(id: string): Task | undefined;
    getTasksByUserId(userId: string): Task[];
    createTask(task: Task): Task;
    updateTask(id: string, updates: Partial<Task>): Task | undefined;
    deleteTask(id: string): boolean;
    getUserByUsername(username: string): User | undefined;
    getUserById(id: string): User | undefined;
    getIdempotencyResponse(key: string): {
        response: any;
        timestamp: number;
    } | undefined;
    setIdempotencyResponse(key: string, response: any): void;
    cleanupIdempotencyKeys(): void;
}
export declare const store: InMemoryStore;
export {};
