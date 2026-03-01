"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// Роутер для задач (v1)
const express_1 = require("express");
const uuid_1 = require("uuid");
const store_1 = require("../../store");
const auth_1 = require("../../middleware/auth");
const router = (0, express_1.Router)();
// Доступные поля для опционального включения
const ALLOWED_FIELDS = ['id', 'title', 'description', 'status', 'priority', 'createdAt', 'updatedAt', 'userId'];
// Вспомогательная функция для преобразования Task в TaskResponse с учётом опциональных полей
function toTaskResponse(task, include) {
    if (!include || include.length === 0) {
        return {
            id: task.id,
            title: task.title,
            description: task.description,
            status: task.status,
            priority: task.priority,
            createdAt: task.createdAt,
            updatedAt: task.updatedAt,
            userId: task.userId
        };
    }
    const result = {};
    for (const field of include) {
        if (field in task) {
            result[field] = task[field];
        }
    }
    return result;
}
// GET /api/v1/tasks - Получить все задачи пользователя с пагинацией и опциональными полями
router.get('/', auth_1.authenticateToken, (req, res) => {
    const userId = req.user.userId;
    let tasks = store_1.store.getTasksByUserId(userId);
    // Пагинация (page/limit - наиболее понятный для пользователей подход)
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 10));
    const startIndex = (page - 1) * limit;
    const endIndex = page * limit;
    // Опциональные поля
    const includeParam = req.query.include;
    const include = includeParam ? includeParam.split(',').map(f => f.trim()).filter(f => ALLOWED_FIELDS.includes(f)) : undefined;
    // Фильтрация по статусу
    const status = req.query.status;
    if (status) {
        tasks = tasks.filter(task => task.status === status);
    }
    // Фильтрация по приоритету
    const priority = req.query.priority;
    if (priority) {
        tasks = tasks.filter(task => task.priority === priority);
    }
    const totalTasks = tasks.length;
    const paginatedTasks = tasks.slice(startIndex, endIndex);
    res.json({
        data: paginatedTasks.map(task => toTaskResponse(task, include)),
        pagination: {
            total: totalTasks,
            page,
            limit,
            totalPages: Math.ceil(totalTasks / limit),
            hasNext: endIndex < totalTasks,
            hasPrev: page > 1
        }
    });
});
// GET /api/v1/tasks/:id - Получить задачу по ID
router.get('/:id', auth_1.authenticateToken, (req, res) => {
    const task = store_1.store.getTaskById(req.params.id);
    if (!task) {
        res.status(404).json({
            error: 'Not Found',
            message: 'Задача не найдена'
        });
        return;
    }
    if (task.userId !== req.user.userId) {
        res.status(403).json({
            error: 'Forbidden',
            message: 'Нет доступа к этой задаче'
        });
        return;
    }
    // Опциональные поля для одиночного ресурса
    const includeParam = req.query.include;
    const include = includeParam ? includeParam.split(',').map(f => f.trim()).filter(f => ALLOWED_FIELDS.includes(f)) : undefined;
    res.json(toTaskResponse(task, include));
});
// POST /api/v1/tasks - Создать новую задачу
router.post('/', auth_1.authenticateToken, (req, res) => {
    const body = req.body;
    // Валидация
    if (!body.title || body.title.trim() === '') {
        res.status(400).json({
            error: 'Bad Request',
            message: 'Название задачи обязательно'
        });
        return;
    }
    const now = new Date().toISOString();
    const task = {
        id: (0, uuid_1.v4)(),
        title: body.title.trim(),
        description: body.description?.trim() || '',
        status: 'pending',
        priority: body.priority || 'medium',
        createdAt: now,
        updatedAt: now,
        userId: req.user.userId
    };
    const createdTask = store_1.store.createTask(task);
    res.status(201).json(toTaskResponse(createdTask));
});
// PATCH /api/v1/tasks/:id - Обновить задачу (частичное обновление)
router.patch('/:id', auth_1.authenticateToken, (req, res) => {
    const task = store_1.store.getTaskById(req.params.id);
    if (!task) {
        res.status(404).json({
            error: 'Not Found',
            message: 'Задача не найдена'
        });
        return;
    }
    if (task.userId !== req.user.userId) {
        res.status(403).json({
            error: 'Forbidden',
            message: 'Нет доступа к этой задаче'
        });
        return;
    }
    const updates = req.body;
    const updatedTask = store_1.store.updateTask(req.params.id, updates);
    if (!updatedTask) {
        res.status(500).json({
            error: 'Internal Server Error',
            message: 'Не удалось обновить задачу'
        });
        return;
    }
    res.json(toTaskResponse(updatedTask));
});
// PUT /api/v1/tasks/:id - Полностью обновить задачу
router.put('/:id', auth_1.authenticateToken, (req, res) => {
    const task = store_1.store.getTaskById(req.params.id);
    if (!task) {
        res.status(404).json({
            error: 'Not Found',
            message: 'Задача не найдена'
        });
        return;
    }
    if (task.userId !== req.user.userId) {
        res.status(403).json({
            error: 'Forbidden',
            message: 'Нет доступа к этой задаче'
        });
        return;
    }
    const body = req.body;
    // Валидация
    if (!body.title || body.title.trim() === '') {
        res.status(400).json({
            error: 'Bad Request',
            message: 'Название задачи обязательно'
        });
        return;
    }
    const updates = {
        title: body.title.trim(),
        description: body.description?.trim() || '',
        priority: body.priority || 'medium',
        status: body.status || 'pending'
    };
    const updatedTask = store_1.store.updateTask(req.params.id, updates);
    if (!updatedTask) {
        res.status(500).json({
            error: 'Internal Server Error',
            message: 'Не удалось обновить задачу'
        });
        return;
    }
    res.json(toTaskResponse(updatedTask));
});
// DELETE /api/v1/tasks/:id - Удалить задачу
router.delete('/:id', auth_1.authenticateToken, (req, res) => {
    const task = store_1.store.getTaskById(req.params.id);
    if (!task) {
        res.status(404).json({
            error: 'Not Found',
            message: 'Задача не найдена'
        });
        return;
    }
    if (task.userId !== req.user.userId) {
        res.status(403).json({
            error: 'Forbidden',
            message: 'Нет доступа к этой задаче'
        });
        return;
    }
    const deleted = store_1.store.deleteTask(req.params.id);
    if (!deleted) {
        res.status(500).json({
            error: 'Internal Server Error',
            message: 'Не удалось удалить задачу'
        });
        return;
    }
    res.status(204).send();
});
exports.default = router;
