// In-memory хранилище данных с поддержкой идемпотентности для RabbitMQ
import { Task, User } from './types';
import { IdempotencyRecord } from './types-rabbitmq';

class InMemoryStore {
  private tasks: Map<string, Task> = new Map();
  private users: Map<string, User> = new Map();
  private idempotencyKeys: Map<string, IdempotencyRecord> = new Map();
  public processedRequestIds: Set<string> = new Set(); // Для защиты от дубликатов

  // Инициализация с тестовыми данными
  constructor() {
    this.initializeTestData();
  }

  private initializeTestData() {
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
    const tasks: Task[] = [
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
  getAllTasks(): Task[] {
    return Array.from(this.tasks.values());
  }

  getTaskById(id: string): Task | undefined {
    return this.tasks.get(id);
  }

  getTasksByUserId(userId: string): Task[] {
    return Array.from(this.tasks.values()).filter(task => task.userId === userId);
  }

  createTask(task: Task): Task {
    this.tasks.set(task.id, task);
    return task;
  }

  updateTask(id: string, updates: Partial<Task>): Task | undefined {
    const task = this.tasks.get(id);
    if (!task) return undefined;

    const updatedTask = {
      ...task,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    this.tasks.set(id, updatedTask);
    return updatedTask;
  }

  deleteTask(id: string): boolean {
    return this.tasks.delete(id);
  }

  // Методы для пользователей
  getUserByUsername(username: string): User | undefined {
    return Array.from(this.users.values()).find(u => u.username === username);
  }

  getUserById(id: string): User | undefined {
    return this.users.get(id);
  }

  // Методы для идемпотентности - проверка по ключу
  getIdempotencyResponse(key: string): IdempotencyRecord | undefined {
    return this.idempotencyKeys.get(key);
  }

  // Методы для идемпотентности - сохранение ответа
  setIdempotencyResponse(key: string, requestId: string, response: any): void {
    this.idempotencyKeys.set(key, {
      key,
      requestId,
      response,
      createdAt: Date.now()
    });
    // Также помечаем requestId как обработанный
    this.processedRequestIds.add(requestId);
  }

  // Проверка, был ли уже обработан запрос по его ID
  isRequestProcessed(requestId: string): boolean {
    return this.processedRequestIds.has(requestId);
  }

  // Очистка старых записей идемпотентности (старше 24 часов)
  cleanupIdempotencyKeys(): void {
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24 часа
    
    for (const [key, value] of this.idempotencyKeys.entries()) {
      if (now - value.createdAt > maxAge) {
        this.idempotencyKeys.delete(key);
      }
    }
    
    // Очистка старых ID из processedRequestIds
    // (в реальном проекте лучше использовать Redis с TTL)
  }
}

export const store = new InMemoryStore();
