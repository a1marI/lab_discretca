// Роутер для задач (v1)
import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { store } from '../../store';
import { authenticateToken, AuthRequest } from '../../middleware/auth';
import { Task, CreateTaskRequest, UpdateTaskRequest, TaskResponse } from '../../types';

const router = Router();

// Вспомогательная функция для преобразования Task в TaskResponse
function toTaskResponse(task: Task): TaskResponse {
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

// GET /api/v1/tasks - Получить все задачи пользователя
router.get('/', authenticateToken, (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;
  const tasks = store.getTasksByUserId(userId);
  res.json({
    data: tasks.map(toTaskResponse),
    total: tasks.length
  });
});

// GET /api/v1/tasks/:id - Получить задачу по ID
router.get('/:id', authenticateToken, (req: AuthRequest, res: Response) => {
  const task = store.getTaskById(req.params.id);
  
  if (!task) {
    res.status(404).json({
      error: 'Not Found',
      message: 'Задача не найдена'
    });
    return;
  }

  // Проверяем, что задача принадлежит пользователю
  if (task.userId !== req.user!.userId) {
    res.status(403).json({
      error: 'Forbidden',
      message: 'Нет доступа к этой задаче'
    });
    return;
  }

  res.json(toTaskResponse(task));
});

// POST /api/v1/tasks - Создать новую задачу
router.post('/', authenticateToken, (req: AuthRequest, res: Response) => {
  const body = req.body as CreateTaskRequest;

  // Валидация
  if (!body.title || body.title.trim() === '') {
    res.status(400).json({
      error: 'Bad Request',
      message: 'Название задачи обязательно'
    });
    return;
  }

  const now = new Date().toISOString();
  const task: Task = {
    id: uuidv4(),
    title: body.title.trim(),
    description: body.description?.trim() || '',
    status: 'pending',
    priority: body.priority || 'medium',
    createdAt: now,
    updatedAt: now,
    userId: req.user!.userId
  };

  const createdTask = store.createTask(task);
  res.status(201).json(toTaskResponse(createdTask));
});

// PATCH /api/v1/tasks/:id - Обновить задачу (частичное обновление)
router.patch('/:id', authenticateToken, (req: AuthRequest, res: Response) => {
  const task = store.getTaskById(req.params.id);
  
  if (!task) {
    res.status(404).json({
      error: 'Not Found',
      message: 'Задача не найдена'
    });
    return;
  }

  if (task.userId !== req.user!.userId) {
    res.status(403).json({
      error: 'Forbidden',
      message: 'Нет доступа к этой задаче'
    });
    return;
  }

  const updates = req.body as UpdateTaskRequest;
  const updatedTask = store.updateTask(req.params.id, updates);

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
router.put('/:id', authenticateToken, (req: AuthRequest, res: Response) => {
  const task = store.getTaskById(req.params.id);
  
  if (!task) {
    res.status(404).json({
      error: 'Not Found',
      message: 'Задача не найдена'
    });
    return;
  }

  if (task.userId !== req.user!.userId) {
    res.status(403).json({
      error: 'Forbidden',
      message: 'Нет доступа к этой задаче'
    });
    return;
  }

  const body = req.body as CreateTaskRequest & { status?: string };

  // Валидация
  if (!body.title || body.title.trim() === '') {
    res.status(400).json({
      error: 'Bad Request',
      message: 'Название задачи обязательно'
    });
    return;
  }

  const updates: Partial<Task> = {
    title: body.title.trim(),
    description: body.description?.trim() || '',
    priority: body.priority || 'medium',
    status: body.status as any || 'pending'
  };

  const updatedTask = store.updateTask(req.params.id, updates);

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
router.delete('/:id', authenticateToken, (req: AuthRequest, res: Response) => {
  const task = store.getTaskById(req.params.id);
  
  if (!task) {
    res.status(404).json({
      error: 'Not Found',
      message: 'Задача не найдена'
    });
    return;
  }

  if (task.userId !== req.user!.userId) {
    res.status(403).json({
      error: 'Forbidden',
      message: 'Нет доступа к этой задаче'
    });
    return;
  }

  const deleted = store.deleteTask(req.params.id);

  if (!deleted) {
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Не удалось удалить задачу'
    });
    return;
  }

  res.status(204).send();
});

export default router;
