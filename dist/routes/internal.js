"use strict";
// Внутреннее API для сервисов
// Этот роутер предназначен для внутренних сервисов (микросервисная архитектура, админ-панель и т.д.)
// Не требует аутентификации, но ограничено по IP (в реальном проекте)
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const store_1 = require("../store");
const router = (0, express_1.Router)();
// Внутренний API ключ (в реальном проекте - из переменных окружения)
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY || 'internal-secret-key';
// Middleware для проверки внутреннего API ключа
function internalAuth(req, res, next) {
    const apiKey = req.headers['x-internal-api-key'];
    if (!apiKey || apiKey !== INTERNAL_API_KEY) {
        res.status(403).json({
            error: 'Forbidden',
            message: 'Требуется внутренний API ключ'
        });
        return;
    }
    next();
}
// GET /api/internal/stats - Статистика по задачам (для админ-панели)
// Упрощённый endpoint без пагинации для внутренних сервисов
router.get('/stats', internalAuth, (req, res) => {
    const allTasks = store_1.store.getAllTasks();
    const stats = {
        totalTasks: allTasks.length,
        byStatus: {
            pending: allTasks.filter((t) => t.status === 'pending').length,
            in_progress: allTasks.filter((t) => t.status === 'in_progress').length,
            completed: allTasks.filter((t) => t.status === 'completed').length
        },
        byPriority: {
            low: allTasks.filter((t) => t.priority === 'low').length,
            medium: allTasks.filter((t) => t.priority === 'medium').length,
            high: allTasks.filter((t) => t.priority === 'high').length
        },
        usersCount: new Set(allTasks.map((t) => t.userId)).size,
        timestamp: new Date().toISOString()
    };
    res.json(stats);
});
// GET /api/internal/users - Список пользователей (для внутренних сервисов)
// Упрощённая версия - возвращает базовую информацию
router.get('/users', internalAuth, (req, res) => {
    // В реальном проекте это обращалось бы к отдельной таблице пользователей
    const allTasks = store_1.store.getAllTasks();
    const usersMap = new Map();
    for (const task of allTasks) {
        const existing = usersMap.get(task.userId);
        if (existing) {
            existing.taskCount++;
            if (task.updatedAt > existing.lastActivity) {
                existing.lastActivity = task.updatedAt;
            }
        }
        else {
            usersMap.set(task.userId, {
                userId: task.userId,
                taskCount: 1,
                lastActivity: task.updatedAt
            });
        }
    }
    res.json({
        data: Array.from(usersMap.values()),
        total: usersMap.size
    });
});
// POST /api/internal/tasks/bulk - Массовое создание задач (для импорта/миграции)
// Упрощённая версия без идемпотентности (внутреннее использование)
router.post('/tasks/bulk', internalAuth, (req, res) => {
    const { tasks } = req.body;
    if (!Array.isArray(tasks) || tasks.length === 0) {
        res.status(400).json({
            error: 'Bad Request',
            message: 'Требуется массив задач'
        });
        return;
    }
    if (tasks.length > 1000) {
        res.status(400).json({
            error: 'Bad Request',
            message: 'Превышен лимит массового создания (максимум 1000)'
        });
        return;
    }
    const now = new Date().toISOString();
    const createdTasks = [];
    for (const taskData of tasks) {
        if (!taskData.title || !taskData.userId) {
            continue; // Пропускаем некорректные записи
        }
        const task = {
            id: `bulk-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            title: taskData.title,
            description: '',
            status: 'pending',
            priority: taskData.priority || 'medium',
            createdAt: now,
            updatedAt: now,
            userId: taskData.userId
        };
        store_1.store.createTask(task);
        createdTasks.push(task);
    }
    res.status(201).json({
        created: createdTasks.length,
        tasks: createdTasks
    });
});
// DELETE /api/internal/cache - Очистка кэша идемпотентности
router.delete('/cache', internalAuth, (req, res) => {
    // В реальном проекте - очистка Redis или другого кэша
    store_1.store.cleanupIdempotencyKeys();
    res.json({
        message: 'Кэш очищен',
        timestamp: new Date().toISOString()
    });
});
exports.default = router;
