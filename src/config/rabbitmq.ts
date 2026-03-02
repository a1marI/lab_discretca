// Конфигурация RabbitMQ
export const rabbitConfig = {
  // URL подключения к RabbitMQ
  url: process.env.RABBITMQ_URL || 'amqp://localhost:5672',
  
  // Настройки очередей
  queues: {
    // Основная очередь для запросов API
    requests: 'api.requests',
    // Очередь для ответов API
    responses: 'api.responses',
    // Dead Letter Queue для сообщений с ошибками
    deadLetter: 'api.dlq',
    // Очередь для подтверждений (reply-to)
    replies: 'api.replies'
  },
  
  // Настройки обменников
  exchanges: {
    // Direct exchange для маршрутизации запросов
    direct: 'api.direct',
    // Topic exchange для гибкой маршрутизации
    topic: 'api.topic'
  },
  
  // Настройки повторных попыток
  retry: {
    // Максимальное количество попыток
    maxAttempts: 3,
    // Задержка между попытками (мс)
    delay: 1000,
    // Множитель задержки для экспоненциального backoff
    multiplier: 2
  },
  
  // Настройки сообщений
  message: {
    // Время жизни сообщения (мс) - 5 минут
    ttl: 300000,
    // Время ожидания ответа клиентом (мс) - 30 секунд
    responseTimeout: 30000
  }
};

// Настройки аутентификации
export const authConfig = {
  // API ключ для аутентификации (в реальном проекте - из переменных окружения)
  apiKey: process.env.API_KEY || 'dev-api-key-12345',
  // Имя заголовка для API ключа
  apiKeyHeader: 'x-api-key'
};
