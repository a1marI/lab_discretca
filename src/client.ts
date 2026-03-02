// Клиент RabbitMQ API - отправка запросов
import amqp from 'amqplib';
import { v4 as uuidv4 } from 'uuid';
import { rabbitConfig, authConfig } from './config/rabbitmq';
import { ApiRequest, ApiResponse, ApiAction, ApiVersion } from './types-rabbitmq';
import { logInfo, logError } from './utils/logger';

interface ApiClientOptions {
  apiKey?: string;
  token?: string;
  timeout?: number;
}

class RabbitMQApiClient {
  private connection: amqp.ChannelModel | null = null;
  private channel: amqp.Channel | null = null;
  private replyQueue: string = '';
  private pendingRequests: Map<string, {
    resolve: (response: ApiResponse) => void;
    reject: (error: Error) => void;
    timeout: NodeJS.Timeout;
  }> = new Map();
  
  private apiKey: string;
  private timeout: number;

  constructor(options: ApiClientOptions = {}) {
    this.apiKey = options.apiKey || authConfig.apiKey;
    this.timeout = options.timeout || rabbitConfig.message.responseTimeout;
  }

  // Подключение к RabbitMQ
  async connect(): Promise<void> {
    if (this.connection) return;

    try {
      console.log('Подключение к RabbitMQ...');
      this.connection = await amqp.connect(rabbitConfig.url);
      this.channel = await this.connection.createChannel();
      
      // Создаём временную очередь для ответов
      const result = await this.channel.assertQueue('', {
        exclusive: true,
        autoDelete: true,
        arguments: {
          'x-message-ttl': this.timeout
        }
      });
      
      this.replyQueue = result.queue;
      
      // Начинаем слушать ответы
      this.startConsuming();
      
      console.log('✓ Подключение к RabbitMQ установлено');
      console.log(`  Очередь ответов: ${this.replyQueue}\n`);
      
    } catch (error: any) {
      logError({
        timestamp: new Date().toISOString(),
        requestId: 'connect',
        action: 'connect',
        error: error.message
      });
      throw error;
    }
  }

  // Обработка входящих ответов
  private async startConsuming(): Promise<void> {
    if (!this.channel) return;
    
    await this.channel.consume(this.replyQueue, async (msg) => {
      if (!msg) return;
      
      try {
        const response = JSON.parse(msg.content.toString()) as ApiResponse;
        const correlationId = msg.properties.correlationId;
        
        if (correlationId && this.pendingRequests.has(correlationId)) {
          const { resolve, timeout } = this.pendingRequests.get(correlationId)!;
          clearTimeout(timeout);
          this.pendingRequests.delete(correlationId);
          resolve(response);
        }
        
        this.channel?.ack(msg);
      } catch (error: any) {
        logError({
          timestamp: new Date().toISOString(),
          requestId: 'consume',
          action: 'consume',
          error: error.message
        });
        this.channel?.nack(msg, false, false);
      }
    });
  }

  // Отправка запроса
  private async sendRequest(
    action: ApiAction,
    version: ApiVersion,
    data?: any,
    options?: { idempotencyKey?: string }
  ): Promise<ApiResponse> {
    if (!this.channel) {
      throw new Error('Клиент не подключён. Вызовите connect() сначала.');
    }

    const requestId = uuidv4();
    
    const request: ApiRequest = {
      id: requestId,
      version,
      action,
      data,
      auth: this.apiKey,
      timestamp: new Date().toISOString(),
      idempotencyKey: options?.idempotencyKey
    };

    // Публикуем запрос
    this.channel.sendToQueue(rabbitConfig.queues.requests, Buffer.from(JSON.stringify(request)), {
      persistent: true,
      correlationId: requestId,
      replyTo: this.replyQueue,
      contentType: 'application/json'
    });

    logInfo('Запрос отправлен', { 
      action, 
      version, 
      requestId 
    });

    // Ожидаем ответ
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pendingRequests.delete(requestId);
        reject(new Error(`Таймаут ожидания ответа (${this.timeout}ms)`));
      }, this.timeout);

      this.pendingRequests.set(requestId, { resolve, reject, timeout });
    });
  }

  // === Публичные методы API ===

  // Вход в систему (без аутентификации)
  async login(username: string, password: string): Promise<ApiResponse> {
    // Для login не передаём auth
    const request: ApiRequest = {
      id: uuidv4(),
      version: 'v1',
      action: 'login',
      data: { username, password },
      timestamp: new Date().toISOString()
    };

    if (!this.channel) {
      throw new Error('Клиент не подключён. Вызовите connect() сначала.');
    }

    this.channel.sendToQueue(rabbitConfig.queues.requests, Buffer.from(JSON.stringify(request)), {
      persistent: true,
      correlationId: request.id,
      replyTo: this.replyQueue,
      contentType: 'application/json'
    });

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pendingRequests.delete(request.id);
        reject(new Error(`Таймаут ожидания ответа (${this.timeout}ms)`));
      }, this.timeout);

      this.pendingRequests.set(request.id, { resolve, reject, timeout });
    });
  }

  // Получение списка задач
  async getTasks(version: ApiVersion = 'v1', filters?: any): Promise<ApiResponse> {
    return this.sendRequest('get_tasks', version, filters);
  }

  // Получение одной задачи
  async getTask(taskId: string, version: ApiVersion = 'v1'): Promise<ApiResponse> {
    return this.sendRequest('get_task', version, { id: taskId });
  }

  // Создание задачи
  async createTask(
    data: { title: string; description?: string; priority?: string; dueDate?: string; tags?: string[] },
    version: ApiVersion = 'v1',
    idempotencyKey?: string
  ): Promise<ApiResponse> {
    return this.sendRequest('create_task', version, data, { idempotencyKey });
  }

  // Обновление задачи
  async updateTask(
    taskId: string,
    data: any,
    version: ApiVersion = 'v1'
  ): Promise<ApiResponse> {
    return this.sendRequest('update_task', version, { id: taskId, ...data });
  }

  // Удаление задачи
  async deleteTask(taskId: string, version: ApiVersion = 'v1'): Promise<ApiResponse> {
    return this.sendRequest('delete_task', version, { id: taskId });
  }

  // Проверка токена
  async verifyToken(): Promise<ApiResponse> {
    return this.sendRequest('verify_token', 'v1');
  }

  // Установка токена после login
  setToken(token: string): void {
    this.apiKey = token;
  }

  // Закрытие соединения
  async close(): Promise<void> {
    try {
      if (this.channel) {
        await this.channel.close();
        this.channel = null;
      }
      if (this.connection) {
        await this.connection.close();
        this.connection = null;
      }
      console.log('Соединение с RabbitMQ закрыто');
    } catch (error) {
      console.log('Соединение уже закрыто или ошибка');
    }
  }
}

// Экспорт класса и фабричной функции
export { RabbitMQApiClient };

// Функция для демонстрации работы
export async function runDemo(): Promise<void> {
  const client = new RabbitMQApiClient({ timeout: 10000 });
  
  try {
    await client.connect();
    
    console.log('=== Демонстрация работы API через RabbitMQ ===\n');
    
    // 1. Вход в систему
    console.log('1. Вход в систему...');
    const loginResponse = await client.login('testuser', 'password123');
    console.log('   Ответ:', JSON.stringify(loginResponse, null, 2));
    
    if (loginResponse.status === 'ok' && loginResponse.data?.token) {
      client.setToken(loginResponse.data.token);
    }
    console.log('');
    
    // 2. Получение списка задач (v1)
    console.log('2. Получение списка задач (v1)...');
    const tasksV1 = await client.getTasks('v1');
    console.log('   Ответ:', JSON.stringify(tasksV1, null, 2));
    console.log('');
    
    // 3. Получение списка задач с фильтрацией (v2)
    console.log('3. Получение списка задач с фильтрацией (v2)...');
    const tasksV2 = await client.getTasks('v2', { status: 'pending', page: 1, limit: 5 });
    console.log('   Ответ:', JSON.stringify(tasksV2, null, 2));
    console.log('');
    
    // 4. Создание задачи с идемпотентностью
    console.log('4. Создание задачи (с идемпотентностью)...');
    const idempotencyKey = uuidv4();
    const newTask1 = await client.createTask(
      { title: 'Новая задача 1', description: 'Описание', priority: 'high' },
      'v1',
      idempotencyKey
    );
    console.log('   Первый запрос:', JSON.stringify(newTask1, null, 2));
    
    // Повторный запрос с тем же ключом идемпотентности
    console.log('   Повторный запрос с тем же ключом...');
    const newTask2 = await client.createTask(
      { title: 'Новая задача (дубликат)', description: 'Другое описание', priority: 'low' },
      'v1',
      idempotencyKey
    );
    console.log('   Второй запрос:', JSON.stringify(newTask2, null, 2));
    console.log('');
    
    // 5. Создание задачи (v2)
    console.log('5. Создание задачи (v2)...');
    const newTaskV2 = await client.createTask(
      { 
        title: 'Задача с dueDate', 
        description: 'Описание задачи', 
        priority: 'medium',
        dueDate: '2024-12-31T23:59:59Z',
        tags: ['работа', 'важно']
      },
      'v2'
    );
    console.log('   Ответ:', JSON.stringify(newTaskV2, null, 2));
    console.log('');
    
    // 6. Получение одной задачи
    if (newTask1.status === 'ok' && newTask1.data?.id) {
      console.log('6. Получение задачи по ID...');
      const task = await client.getTask(newTask1.data.id, 'v1');
      console.log('   Ответ:', JSON.stringify(task, null, 2));
      console.log('');
      
      // 7. Обновление задачи
      console.log('7. Обновление задачи...');
      const updated = await client.updateTask(newTask1.data.id, {
        status: 'in_progress',
        priority: 'high'
      }, 'v1');
      console.log('   Ответ:', JSON.stringify(updated, null, 2));
      console.log('');
      
      // 8. Удаление задачи
      console.log('8. Удаление задачи...');
      const deleted = await client.deleteTask(newTask1.data.id, 'v1');
      console.log('   Ответ:', JSON.stringify(deleted, null, 2));
      console.log('');
    }
    
    console.log('=== Демонстрация завершена ===');
    
  } catch (error: any) {
    console.error('Ошибка:', error.message);
  } finally {
    await client.close();
  }
}

// Запуск демонстрации если файл запущен напрямую
if (require.main === module) {
  runDemo().catch(console.error);
}
