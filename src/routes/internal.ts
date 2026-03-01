// Внутреннее API для сервисов
// Этот роутер предназначен для внутренних сервисов (микросервисная архитектура, админ-панель и т.д.)
// Не требует аутентификации, но ограничено по IP (в реальном проекте)

import { Router, Request, Response } from 'express';
import { store } from '../store';
import { Task } from '../types';

const router = Router();

// Внутренний API ключ (в реальном проекте - из переменных окружения)
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY || 'internal-secret-key';

// Middleware для проверки внутреннего API ключа
function internalAuth(req: Request, res: Response, next: Function): void {
  const apiKey = req.headers['x-internal-api-key'] as string;
  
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
router.get('/stats', internalAuth, (req: Request, res: Response) => {
  const allTasks: Task[] = store.getAllTasks();
  
  const stats = {
    totalTasks: allTasks.length,
    byStatus: {
      pending: allTasks.filter((t: Task) => t.status === 'pending').length,
      in_progress: allTasks.filter((t: Task) => t.status === 'in_progress').length,
      completed: allTasks.filter((t: Task) => t.status === 'completed').length
    },
    byPriority: {
      low: allTasks.filter((t: Task) => t.priority === 'low').length,
      medium: allTasks.filter((t: Task) => t.priority === 'medium').length,
      high: allTasks.filter((t: Task) => t.priority === 'high').length
    },
    usersCount: new Set(allTasks.map((t: Task) => t.userId)).size,
    timestamp: new Date().toISOString()
  };

  res.json(stats);
});

// GET /api/internal/users - Список пользователей (для внутренних сервисов)
// Упрощённая версия - возвращает базовую информацию
router.get('/users', internalAuth, (req: Request, res: Response) => {
  // В реальном проекте это обращалось бы к отдельной таблице пользователей
  const allTasks: Task[] = store.getAllTasks();
  const usersMap = new Map<string, { userId: string; taskCount: number; lastActivity: string }>();

  for (const task of allTasks) {
    const existing = usersMap.get(task.userId);
    if (existing) {
      existing.taskCount++;
      if (task.updatedAt > existing.lastActivity) {
        existing.lastActivity = task.updatedAt;
      }
    } else {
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
router.post('/tasks/bulk', internalAuth, (req: Request, res: Response) => {
  const { tasks } = req.body as { tasks: Array<{ title: string; userId: string; priority?: string }> };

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
  const createdTasks: Task[] = [];

  for (const taskData of tasks) {
    if (!taskData.title || !taskData.userId) {
      continue; // Пропускаем некорректные записи
    }

    const task: Task = {
      id: `bulk-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      title: taskData.title,
      description: '',
      status: 'pending',
      priority: (taskData.priority as Task['priority']) || 'medium',
      createdAt: now,
      updatedAt: now,
      userId: taskData.userId
    };

    store.createTask(task);
    createdTasks.push(task);
  }

  res.status(201).json({
    created: createdTasks.length,
    tasks: createdTasks
  });
});

// DELETE /api/internal/cache - Очистка кэша идемпотентности
router.delete('/cache', internalAuth, (req: Request, res: Response) => {
  // В реальном проекте - очистка Redis или другого кэша
  store.cleanupIdempotencyKeys();
  
  res.json({
    message: 'Кэш очищен',
    timestamp: new Date().toISOString()
  });
});

export default router;
