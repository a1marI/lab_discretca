// Роутер для задач (v2) - с аддитивными изменениями
import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { store } from '../../store';
import { authenticateToken, AuthRequest } from '../../middleware/auth';
import { Task, CreateTaskRequest, UpdateTaskRequest, TaskResponse } from '../../types';

const router = Router();

// Расширенный интерфейс Task с новым полем dueDate
interface TaskV2 extends Task {
  dueDate?: string;
  tags?: string[];
}

// Вспомогательная функция для преобразования
function toTaskResponse(task: TaskV2): TaskResponse & { dueDate?: string; tags?: string[] } {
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
router.get('/', authenticateToken, (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;
  let tasks = store.getTasksByUserId(userId);

  // Фильтрация по статусу (новое в v2)
  const status = req.query.status as string;
  if (status) {
    tasks = tasks.filter(task => task.status === status);
  }

  // Фильтрация по приоритету (новое в v2)
  const priority = req.query.priority as string;
  if (priority) {
    tasks = tasks.filter(task => task.priority === priority);
  }

  // Пагинация (новое в v2)
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 10;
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
router.get('/:id', authenticateToken, (req: AuthRequest, res: Response) => {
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

  res.json(toTaskResponse(task as TaskV2));
});

// POST /api/v2/tasks - Создать новую задачу (с поддержкой dueDate и tags)
router.post('/', authenticateToken, (req: AuthRequest, res: Response) => {
  const body = req.body as CreateTaskRequest & { dueDate?: string; tags?: string[] };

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
  const task: TaskV2 = {
    id: uuidv4(),
    title: body.title.trim(),
    description: body.description?.trim() || '',
    status: 'pending',
    priority: body.priority || 'medium',
    createdAt: now,
    updatedAt: now,
    userId: req.user!.userId,
    dueDate: body.dueDate,
    tags: body.tags || []
  };

  const createdTask = store.createTask(task as Task);
  res.status(201).json(toTaskResponse(createdTask as TaskV2));
});

// PATCH /api/v2/tasks/:id - Обновить задачу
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

  const updates = req.body as UpdateTaskRequest & { dueDate?: string; tags?: string[] };
  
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

  const updatedTask = store.updateTask(req.params.id, updates);

  if (!updatedTask) {
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Не удалось обновить задачу'
    });
    return;
  }

  res.json(toTaskResponse(updatedTask as TaskV2));
});

// PUT /api/v2/tasks/:id - Полностью обновить задачу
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

  const body = req.body as CreateTaskRequest & { status?: string; dueDate?: string; tags?: string[] };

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

  res.json(toTaskResponse(updatedTask as TaskV2));
});

// DELETE /api/v2/tasks/:id - Удалить задачу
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
