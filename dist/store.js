"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.store = void 0;
class InMemoryStore {
    // Инициализация с тестовыми данными
    constructor() {
        this.tasks = new Map();
        this.users = new Map();
        this.idempotencyKeys = new Map();
        this.initializeTestData();
    }
    initializeTestData() {
        // Тестовый пользователь (пароль: password123)
        this.users.set('user-1', {
            id: 'user-1',
            username: 'testuser',
            password: 'password123'
        });
        this.users.set('user-2', {
            id: 'user-2',
            username: 'admin',
            password: 'admin123'
        });
        // Тестовые задачи
        const now = new Date().toISOString();
        const tasks = [
            {
                id: 'task-1',
                title: 'Изучить REST API',
                description: 'Прочитать документацию по REST API',
                status: 'completed',
                priority: 'high',
                createdAt: now,
                updatedAt: now,
                userId: 'user-1'
            },
            {
                id: 'task-2',
                title: 'Написать код',
                description: 'Реализовать CRUD операции',
                status: 'in_progress',
                priority: 'medium',
                createdAt: now,
                updatedAt: now,
                userId: 'user-1'
            },
            {
                id: 'task-3',
                title: 'Написать тесты',
                description: 'Покрыть код тестами',
                status: 'pending',
                priority: 'low',
                createdAt: now,
                updatedAt: now,
                userId: 'user-2'
            }
        ];
        tasks.forEach(task => this.tasks.set(task.id, task));
    }
    // Методы для задач
    getAllTasks() {
        return Array.from(this.tasks.values());
    }
    getTaskById(id) {
        return this.tasks.get(id);
    }
    getTasksByUserId(userId) {
        return Array.from(this.tasks.values()).filter(task => task.userId === userId);
    }
    createTask(task) {
        this.tasks.set(task.id, task);
        return task;
    }
    updateTask(id, updates) {
        const task = this.tasks.get(id);
        if (!task)
            return undefined;
        const updatedTask = {
            ...task,
            ...updates,
            updatedAt: new Date().toISOString()
        };
        this.tasks.set(id, updatedTask);
        return updatedTask;
    }
    deleteTask(id) {
        return this.tasks.delete(id);
    }
    // Методы для пользователей
    getUserByUsername(username) {
        return Array.from(this.users.values()).find(u => u.username === username);
    }
    getUserById(id) {
        return this.users.get(id);
    }
    // Методы для идемпотентности
    getIdempotencyResponse(key) {
        return this.idempotencyKeys.get(key);
    }
    setIdempotencyResponse(key, response) {
        this.idempotencyKeys.set(key, {
            response,
            timestamp: Date.now()
        });
    }
    // Очистка старых записей идемпотентности (старше 24 часов)
    cleanupIdempotencyKeys() {
        const now = Date.now();
        const maxAge = 24 * 60 * 60 * 1000; // 24 часа
        for (const [key, value] of this.idempotencyKeys.entries()) {
            if (now - value.timestamp > maxAge) {
                this.idempotencyKeys.delete(key);
            }
        }
    }
}
exports.store = new InMemoryStore();
