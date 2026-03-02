// Обработчик API запросов - бизнес-логика
import { v4 as uuidv4 } from 'uuid';
import { store } from '../store-rabbitmq';
import { 
  ApiRequest, 
  ApiResponse, 
  ApiAction, 
  ApiVersion,
  CreateTaskRequestData,
  UpdateTaskRequestData
} from '../types-rabbitmq';
import { Task } from '../types';
import { authenticateRequest, generateToken } from '../utils/auth';
import { logError, logInfo } from '../utils/logger';

// Обработка запроса
export async function handleRequest(request: ApiRequest): Promise<ApiResponse> {
  const startTime = Date.now();
  
  // Проверка идемпотентности - защита от дубликатов по request.id
  if (store.isRequestProcessed(request.id)) {
    logInfo('Запрос уже обработан (по request.id)', { requestId: request.id });
    return {
      correlation_id: request.id,
      status: 'error',
      error: 'Запрос уже обработан',
      timestamp: new Date().toISOString()
    };
  }

  // Проверка идемпотентности по ключу
  if (request.idempotencyKey) {
    const existing = store.getIdempotencyResponse(request.idempotencyKey);
    if (existing) {
      logInfo('Запрос уже обработан (по idempotencyKey)', { 
        idempotencyKey: request.idempotencyKey 
      });
      return existing.response;
    }
  }

  // Аутентификация (не требуется для login)
  if (request.action !== 'login') {
    const authResult = authenticateRequest(request.auth);
    if (!authResult.success) {
      return createErrorResponse(request.id, 401, authResult.error || 'Unauthorized');
    }
  }

  try {
    let response: ApiResponse;

    // Диспетчеризация по действию
    switch (request.action) {
      case 'login':
        response = await handleLogin(request);
        break;
      case 'get_tasks':
        response = await handleGetTasks(request);
        break;
      case 'get_task':
        response = await handleGetTask(request);
        break;
      case 'create_task':
        response = await handleCreateTask(request);
        break;
      case 'update_task':
        response = await handleUpdateTask(request);
        break;
      case 'delete_task':
        response = await handleDeleteTask(request);
        break;
      case 'verify_token':
        response = handleVerifyToken(request);
        break;
      default:
        response = createErrorResponse(request.id, 400, `Unknown action: ${request.action}`);
    }

    // Сохраняем ответ для идемпотентности
    if (request.idempotencyKey && response.status === 'ok') {
      store.setIdempotencyResponse(request.idempotencyKey, request.id, response);
    }

    // Помечаем запрос как обработанный
    store.processedRequestIds.add(request.id);
    
    const duration = Date.now() - startTime;
    logInfo(`Запрос обработан: ${request.action}`, { 
      requestId: request.id, 
      duration: `${duration}ms` 
    });

    return response;
  } catch (error: any) {
    logError({
      timestamp: new Date().toISOString(),
      requestId: request.id,
      action: request.action,
      error: error.message,
      stack: error.stack
    });
    
    return createErrorResponse(request.id, 500, error.message || 'Internal server error');
  }
}

// Обработка входа
async function handleLogin(request: ApiRequest): Promise<ApiResponse> {
  const { username, password } = request.data || {};
  
  if (!username || !password) {
    return createErrorResponse(request.id, 400, 'Username and password are required');
  }

  const user = store.getUserByUsername(username);
  
  if (!user || user.password !== password) {
    return createErrorResponse(request.id, 401, 'Invalid username or password');
  }

  const token = generateToken(user.id, user.username);

  return {
    correlation_id: request.id,
    status: 'ok',
    data: {
      message: 'Authentication successful',
      token,
      user: {
        id: user.id,
        username: user.username
      }
    },
    timestamp: new Date().toISOString()
  };
}

// Обработка получения списка задач
async function handleGetTasks(request: ApiRequest): Promise<ApiResponse> {
  const authResult = authenticateRequest(request.auth);
  const userId = authResult.userId!;
  
  let tasks = store.getTasksByUserId(userId);
  
  // Фильтрация для v2
  if (request.version === 'v2') {
    const { status, priority, page, limit } = request.data || {};
    
    if (status) {
      tasks = tasks.filter(t => t.status === status);
    }
    if (priority) {
      tasks = tasks.filter(t => t.priority === priority);
    }
    
    // Пагинация для v2
    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 10;
    const startIndex = (pageNum - 1) * limitNum;
    const endIndex = startIndex + limitNum;
    
    const paginatedTasks = tasks.slice(startIndex, endIndex);
    
    return {
      correlation_id: request.id,
      status: 'ok',
      data: {
        data: paginatedTasks,
        pagination: {
          total: tasks.length,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(tasks.length / limitNum)
        }
      },
      timestamp: new Date().toISOString()
    };
  }
  
  return {
    correlation_id: request.id,
    status: 'ok',
    data: {
      data: tasks,
      total: tasks.length
    },
    timestamp: new Date().toISOString()
  };
}

// Обработка получения одной задачи
async function handleGetTask(request: ApiRequest): Promise<ApiResponse> {
  const authResult = authenticateRequest(request.auth);
  const userId = authResult.userId!;
  const taskId = request.data?.id;
  
  if (!taskId) {
    return createErrorResponse(request.id, 400, 'Task ID is required');
  }
  
  const task = store.getTaskById(taskId);
  
  if (!task) {
    return createErrorResponse(request.id, 404, 'Task not found');
  }
  
  if (task.userId !== userId) {
    return createErrorResponse(request.id, 403, 'Access denied');
  }
  
  return {
    correlation_id: request.id,
    status: 'ok',
    data: task,
    timestamp: new Date().toISOString()
  };
}

// Обработка создания задачи
async function handleCreateTask(request: ApiRequest): Promise<ApiResponse> {
  const authResult = authenticateRequest(request.auth);
  const userId = authResult.userId!;
  const data = request.data as CreateTaskRequestData;
  
  if (!data.title || data.title.trim() === '') {
    return createErrorResponse(request.id, 400, 'Task title is required');
  }
  
  // Валидация dueDate для v2
  if (data.dueDate && request.version === 'v2') {
    const dueDate = new Date(data.dueDate);
    if (isNaN(dueDate.getTime())) {
      return createErrorResponse(request.id, 400, 'Invalid dueDate format');
    }
  }
  
  const now = new Date().toISOString();
  const task: Task = {
    id: uuidv4(),
    title: data.title.trim(),
    description: data.description?.trim() || '',
    status: 'pending',
    priority: data.priority || 'medium',
    createdAt: now,
    updatedAt: now,
    userId
  };
  
  // Дополнительные поля для v2
  if (request.version === 'v2') {
    (task as any).dueDate = data.dueDate;
    (task as any).tags = data.tags || [];
  }
  
  const createdTask = store.createTask(task);
  
  return {
    correlation_id: request.id,
    status: 'ok',
    data: createdTask,
    timestamp: new Date().toISOString()
  };
}

// Обработка обновления задачи
async function handleUpdateTask(request: ApiRequest): Promise<ApiResponse> {
  const authResult = authenticateRequest(request.auth);
  const userId = authResult.userId!;
  const { id, ...updates } = request.data as UpdateTaskRequestData & { id: string };
  
  if (!id) {
    return createErrorResponse(request.id, 400, 'Task ID is required');
  }
  
  const task = store.getTaskById(id);
  
  if (!task) {
    return createErrorResponse(request.id, 404, 'Task not found');
  }
  
  if (task.userId !== userId) {
    return createErrorResponse(request.id, 403, 'Access denied');
  }
  
  // Валидация dueDate для v2
  if (updates.dueDate && request.version === 'v2') {
    const dueDate = new Date(updates.dueDate);
    if (isNaN(dueDate.getTime())) {
      return createErrorResponse(request.id, 400, 'Invalid dueDate format');
    }
  }
  
  const updatedTask = store.updateTask(id, updates);
  
  if (!updatedTask) {
    return createErrorResponse(request.id, 500, 'Failed to update task');
  }
  
  return {
    correlation_id: request.id,
    status: 'ok',
    data: updatedTask,
    timestamp: new Date().toISOString()
  };
}

// Обработка удаления задачи
async function handleDeleteTask(request: ApiRequest): Promise<ApiResponse> {
  const authResult = authenticateRequest(request.auth);
  const userId = authResult.userId!;
  const taskId = request.data?.id;
  
  if (!taskId) {
    return createErrorResponse(request.id, 400, 'Task ID is required');
  }
  
  const task = store.getTaskById(taskId);
  
  if (!task) {
    return createErrorResponse(request.id, 404, 'Task not found');
  }
  
  if (task.userId !== userId) {
    return createErrorResponse(request.id, 403, 'Access denied');
  }
  
  const deleted = store.deleteTask(taskId);
  
  if (!deleted) {
    return createErrorResponse(request.id, 500, 'Failed to delete task');
  }
  
  return {
    correlation_id: request.id,
    status: 'ok',
    data: { message: 'Task deleted successfully' },
    timestamp: new Date().toISOString()
  };
}

// Проверка токена
function handleVerifyToken(request: ApiRequest): ApiResponse {
  const authResult = authenticateRequest(request.auth);
  
  if (!authResult.success) {
    return createErrorResponse(request.id, 401, 'Invalid token');
  }
  
  return {
    correlation_id: request.id,
    status: 'ok',
    data: {
      valid: true,
      user: {
        id: authResult.userId,
        username: authResult.username
      }
    },
    timestamp: new Date().toISOString()
  };
}

// Вспомогательная функция для создания ответа об ошибке
function createErrorResponse(correlationId: string, code: number, message: string): ApiResponse {
  return {
    correlation_id: correlationId,
    status: 'error',
    error: `${code}: ${message}`,
    timestamp: new Date().toISOString()
  };
}
