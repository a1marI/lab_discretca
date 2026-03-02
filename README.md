# Task Management API через RabbitMQ

API для системы управления задачами с использованием асинхронного обмена сообщений через RabbitMQ. Вторая лабораторная работа.

## Возможности

- ✅ **Асинхронный обмен сообщениями** через RabbitMQ
- ✅ **CRUD операции** для задач
- ✅ **Версионность API** (v1 и v2)
- ✅ **API Key + JWT аутентификация**
- ✅ **Идемпотентность** (ключ и request.id)
- ✅ **Dead Letter Queue** для обработки ошибок
- ✅ **Логирование ошибок**
- ✅ **Retry с экспоненциальным backoff**

## Быстрый старт

### Предварительные требования

- Node.js 18+
- Docker (для RabbitMQ)

### Запуск RabbitMQ

```bash
# Запуск через docker-compose
docker-compose up -d

# Проверка статуса
docker-compose ps

# Остановка
docker-compose down
```

Управление RabbitMQ: http://localhost:15672 (guest/guest)

### Установка зависимостей

```bash
npm install
```

### Запуск

```bash
# Запуск сервера (в одном терминале)
npm run dev:server

# Запуск клиента с демонстрацией (в другом терминале)
npm run dev:client
```

## Тестовые пользователи

| Username | Password | ID       |
|----------|----------|----------|
| testuser | password123 | user-1 |
| admin    | admin123 | user-2   |

## Архитектура

```
┌─────────────┐         ┌──────────────────┐         ┌─────────────┐
│   Клиент    │────────▶│                  │────────▶│   Сервер    │
│ (Publisher) │         │   RabbitMQ       │         │ (Consumer)  │
│             │◀────────│                  │◀────────│             │
└─────────────┘         └──────────────────┘         └─────────────┘
                               │
                               ▼
                    ┌──────────────────┐
                    │       DLQ        │
                    │ (Dead Letter     │
                    │  Queue)          │
                    └──────────────────┘
```

## Структура очередей

| Очередь | Назначение | Тип |
|---------|------------|-----|
| `api.requests` | Запросы к API | Durable |
| `api.responses` | Ответы API | Durable |
| `api.replies` | Reply-очереди клиентов | Temporary |
| `api.dlq` | Сообщения с ошибками | Durable |

## Формат сообщений

### Запрос

```json
{
  "id": "uuid-запроса",
  "version": "v1",
  "action": "create_task",
  "data": {
    "title": "Название задачи",
    "description": "Описание",
    "priority": "medium"
  },
  "auth": "api-key-или-token",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "idempotencyKey": "опциональный-ключ"
}
```

### Ответ

```json
{
  "correlation_id": "uuid-запроса",
  "status": "ok",
  "data": { ... },
  "error": null,
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### Доступные действия (actions)

| Action | Описание |
|--------|----------|
| `login` | Вход в систему |
| `get_tasks` | Получить список задач |
| `get_task` | Получить задачу по ID |
| `create_task` | Создать задачу |
| `update_task` | Обновить задачу |
| `delete_task` | Удалить задачу |
| `verify_token` | Проверить токен |

## Аутентификация

### Выбранный способ: API Key + JWT

**Обоснование выбора:**

1. **API Key** - Простой и эффективный способ для server-to-server коммуникации
   - Легко реализовать и проверить
   - Не требует сложной инфраструктуры
   - Подходит для межсервисного взаимодействия

2. **JWT токен** - Для клиентских запросов после аутентификации
   - Стандартный формат для веб-приложений
   - Содержит информацию о пользователе
   - Поддерживает время жизни токена

### Пример использования

```typescript
const client = new RabbitMQApiClient({ apiKey: 'your-api-key' });
await client.connect();

// Через JWT токен (после login)
const loginResponse = await client.login('testuser', 'password123');
client.setToken(loginResponse.data.token);
```

## Идемпотентность

Идемпотентность обеспечивается двумя механизмами:

1. **По request.id** - Защита от дубликатов при повторной отправке
2. **По idempotencyKey** - Ключ, предоставляемый клиентом

```typescript
// Первый запрос
const response1 = await client.createTask(
  { title: 'Задача' },
  'v1',
  'unique-idempotency-key'
);

// Повторный запрос - вернёт кэшированный результат
const response2 = await client.createTask(
  { title: 'Другая задача' },
  'v1',
  'unique-idempotency-key'
);
```

## Обработка ошибок и надёжность

- **Retry**: до 3 попыток с экспоненциальным backoff
- **DLQ**: сообщения с ошибками сохраняются для анализа
- **Логирование**: в папке `logs/`

## Версионность API

### v1 - базовые операции
- Поля: id, title, description, status, priority, createdAt, updatedAt, userId

### v2 - аддитивные изменения
- Новое поле `dueDate` (дата выполнения)
- Новое поле `tags` (массив тегов)
- Фильтрация по status и priority
- Пагинация результатов

```typescript
// v1
await client.createTask({ title: 'Задача', priority: 'high' }, 'v1');

// v2
await client.createTask({
  title: 'Задача',
  priority: 'high',
  dueDate: '2024-12-31T23:59:59Z',
  tags: ['работа']
}, 'v2');

// Фильтрация (v2)
await client.getTasks('v2', { status: 'pending', priority: 'high', page: 1, limit: 10 });
```

## Структура проекта

```
src/
├── config/
│   └── rabbitmq.ts       # Конфигурация RabbitMQ
├── handlers/
│   └── api-handler.ts    # Обработчик API запросов
├── utils/
│   ├── rabbitmq.ts       # Утилиты RabbitMQ
│   ├── auth.ts           # Аутентификация
│   └── logger.ts         # Логирование
├── store-rabbitmq.ts     # Хранилище данных
├── types-rabbitmq.ts     # Типы сообщений
├── server.ts             # Сервер (consumer)
├── client.ts             # Клиент (publisher)
├── docker-compose.yml    # Запуск RabbitMQ
└── README.md
```

## Конфигурация

```bash
# URL подключения к RabbitMQ
export RABBITMQ_URL=amqp://localhost:5672

# API ключ
export API_KEY=your-secret-api-key

# JWT секрет
export JWT_SECRET=your-jwt-secret
```

## Лицензия

MIT
