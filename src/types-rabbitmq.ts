// Типы для API через RabbitMQ

// Доступные версии API
export type ApiVersion = 'v1' | 'v2';

// Доступные действия API
export type ApiAction = 
  | 'login'
  | 'get_tasks'
  | 'get_task'
  | 'create_task'
  | 'update_task'
  | 'delete_task'
  | 'verify_token'
  | 'connect'
  | 'consume'
  | 'start'
  | 'shutdown'
  | 'unknown';

// Статусы ответа
export type ResponseStatus = 'ok' | 'error';

// Базовая структура запроса
export interface ApiRequest {
  id: string;              // UUID запроса
  version: ApiVersion;     // Версия API
  action: ApiAction;       // Действие
  data?: any;              // Данные запроса
  auth?: string;           // API ключ или токен
  timestamp: string;       // Время создания запроса
  idempotencyKey?: string; // Ключ идемпотентности
}

// Базовая структура ответа
export interface ApiResponse {
  correlation_id: string;  // ID запроса для сопоставления
  status: ResponseStatus;  // Статус
  data?: any;              // Данные ответа
  error?: string;          // Сообщение об ошибке
  timestamp: string;       // Время ответа
}

// Расширенный ответ с метаинформацией
export interface ExtendedApiResponse extends ApiResponse {
  version: ApiVersion;     // Версия API
  action: ApiAction;       // Выполненное действие
  processedAt: string;     // Время обработки
}

// Данные для login
export interface LoginRequestData {
  username: string;
  password: string;
}

// Данные для создания задачи
export interface CreateTaskRequestData {
  title: string;
  description?: string;
  priority?: 'low' | 'medium' | 'high';
  dueDate?: string;        // Только для v2
  tags?: string[];         // Только для v2
}

// Данные для обновления задачи
export interface UpdateTaskRequestData {
  title?: string;
  description?: string;
  status?: 'pending' | 'in_progress' | 'completed';
  priority?: 'low' | 'medium' | 'high';
  dueDate?: string;        // Только для v2
  tags?: string[];         // Только для v2
}

// Параметры запроса для получения задачи
export interface GetTaskRequestParams {
  id: string;
}

// Параметры для фильтрации (v2)
export interface TaskFilterParams {
  status?: 'pending' | 'in_progress' | 'completed';
  priority?: 'low' | 'medium' | 'high';
  page?: number;
  limit?: number;
}

// Информация об ошибке для логирования
export interface ErrorLogEntry {
  timestamp: string;
  requestId: string;
  action: ApiAction;
  error: string;
  stack?: string;
  retryCount?: number;
}

// Идемпотентность - запись о выполненном запросе
export interface IdempotencyRecord {
  key: string;
  requestId: string;
  response: ApiResponse;
  createdAt: number;
}
