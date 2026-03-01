"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// Роутер для задач (v2) - с аддитивными изменениями
const express_1 = require("express");
const uuid_1 = require("uuid");
const store_1 = require("../../store");
const auth_1 = require("../../middleware/auth");
const router = (0, express_1.Router)();
// Вспомогательная функция для преобразования
function toTaskResponse(task) {
    return {
        id: task.id,
        title: task.title,
        description: task.description,
        status: task.status,
        priority: task.priority,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
        userId: task.userId,
        dueDate: task.dueDate,
        tags: task.tags
    };
}
// GET /api/v2/tasks - Получить все задачи пользователя с фильтрацией
router.get('/', auth_1.authenticateToken, (req, res) => {
    const userId = req.user.userId;
    let tasks = store_1.store.getTasksByUserId(userId);
    // Фильтрация по статусу (новое в v2)
    const status = req.query.status;
    if (status) {
        tasks = tasks.filter(task => task.status === status);
    }
    // Фильтрация по приоритету (новое в v2)
    const priority = req.query.priority;
    if (priority) {
        tasks = tasks.filter(task => task.priority === priority);
    }
    // Пагинация (новое в v2)
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const startIndex = (page - 1) * limit;
    const endIndex = page * limit;
    const paginatedTasks = tasks.slice(startIndex, endIndex);
    res.json({
        data: paginatedTasks.map(toTaskResponse),
        pagination: {
            total: tasks.length,
            page,
            limit,
            totalPages: Math.ceil(tasks.length / limit)
        }
    });
});
// GET /api/v2/tasks/:id - Получить задачу по ID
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
    res.json(toTaskResponse(task));
});
// POST /api/v2/tasks - Создать новую задачу (с поддержкой dueDate и tags)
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
    // Валидация dueDate
    if (body.dueDate) {
        const dueDate = new Date(body.dueDate);
        if (isNaN(dueDate.getTime())) {
            res.status(400).json({
                error: 'Bad Request',
                message: 'Неверный формат даты dueDate'
            });
            return;
        }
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
        userId: req.user.userId,
        dueDate: body.dueDate,
        tags: body.tags || []
    };
    const createdTask = store_1.store.createTask(task);
    res.status(201).json(toTaskResponse(createdTask));
});
// PATCH /api/v2/tasks/:id - Обновить задачу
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
    // Валидация dueDate
    if (updates.dueDate) {
        const dueDate = new Date(updates.dueDate);
        if (isNaN(dueDate.getTime())) {
            res.status(400).json({
                error: 'Bad Request',
                message: 'Неверный формат даты dueDate'
            });
            return;
        }
    }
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
// PUT /api/v2/tasks/:id - Полностью обновить задачу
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
// DELETE /api/v2/tasks/:id - Удалить задачу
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
