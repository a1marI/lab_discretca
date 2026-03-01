# Task Management API

REST API для системы управления задачами.

## Возможности

- ✅ CRUD операции для задач
- ✅ Версионность API (/api/v1/ и /api/v2/)
- ✅ JWT аутентификация
- ✅ Идемпотентность (заголовок Idempotency-Key)
- ✅ Rate Limiting (100 запросов/минута)
- ✅ Пагинация (page/limit)
- ✅ Опциональные поля (параметр include)
- ✅ Внутреннее API (/api/internal)
- ✅ OpenAPI документация (Swagger)

## Быстрый старт

### Предварительные требования

- Node.js 18+
- npm

### Установка и запуск

```bash
# Установка зависимостей
npm install

# Запуск в режиме разработки
npm run dev

# Для продакшна
npm run build
npm start
```

Сервер запустится на http://localhost:3000

## Тестовые пользователи

| Username | Password | ID    |
|----------|----------|-------|
| testuser | password123 | user-1 |
| admin    | admin123 | user-2   |

## Документация API

Интерактивная документация Swagger доступна по адресу: http://localhost:3000/api-docs

## Структура проекта

```
src/
├── index.ts              # Точка входа
├── types.ts              # TypeScript типы
├── store.ts              # In-memory хранилище
├── middleware/
│   ├── auth.ts           # JWT аутентификация
│   ├── rateLimiter.ts    # Rate limiting
│   └── idempotency.ts    # Идемпотентность
├── routes/
│   ├── auth.ts           # Аутентификация /api/auth/*
│   ├── internal.ts       # Внутреннее API /api/internal/*
│   ├── v1/tasks.ts       # Задачи v1 /api/v1/tasks
│   └── v2/tasks.ts       # Задачи v2 /api/v2/tasks
└── docs/
    └── openapi.json      # OpenAPI спецификация
```

---

# Лабораторная работа №1

## Реализованные требования

### 1. Версионность API

API поддерживает две версии:
- **v1**: `/api/v1/tasks` — базовый функционал
- **v2**: `/api/v2/tasks` — расширенный функционал с dueDate и tags

Обе версии работают независимо и совместимы друг с другом.

### 2. Аутентификация (JWT)

Выбран метод JWT (JSON Web Token) по следующим причинам:
- **Stateless** — не требует хранения сессий на сервере
- **Масштабируемость** — работает в распределённых системах
- **Безопасность** — подпись предотвращает подделку токена
- **Срок жизни** — встроенная поддержка expiration

### 3. Идемпотентность

Для POST-запросов обязателен заголовок `Idempotency-Key`. Повторные запросы с тем же ключом возвращают кэшированный результат.

```bash
# Пример создания задачи с идемпотентностью
curl -X POST http://localhost:3000/api/v1/tasks \
  -H "Authorization: Bearer <token>" \
  -H "Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000" \
  -H "Content-Type: application/json" \
  -d '{"title": "Новая задача"}'
```

### 4. Rate Limiting

Ограничение: 100 запросов в минуту.

Заголовки в ответе:
- `X-Limit-Limit` — максимальное количество запросов
- `X-Limit-Remaining` — оставшееся количество
- `X-Limit-Reset` — время до сброса (секунды)
- `Retry-After` — при превышении лимита (429)

### 5. CRUD операции

| Метод | Endpoint | Описание |
|-------|----------|----------|
| GET | `/api/v1/tasks` | Список задач |
| GET | `/api/v1/tasks/:id` | Задача по ID |
| POST | `/api/v1/tasks` | Создать задачу |
| PATCH | `/api/v1/tasks/:id` | Частичное обновление |
| PUT | `/api/v1/tasks/:id` | Полное обновление |
| DELETE | `/api/v1/tasks/:id` | Удалить задачу |

---

# Лабораторная работа №2

## Добавленные возможности

### 1. Пагинация

**Реализация:** page/limit

**Обоснование выбора:**
- Наиболее интуитивно понятный способ для пользователей
- Простая навигация по страницам
- Идеально для простых случаев использования
- Широко используется в большинстве API

**Параметры:**
- `page` — номер страницы (по умолчанию: 1)
- `limit` — количество элементов на странице (по умолчанию: 10, максимум: 100)

**Пример запроса:**
```bash
GET /api/v1/tasks?page=2&limit=5
```

**Пример ответа:**
```json
{
  "data": [
    { "id": "task-6", "title": "Задача 6", ... },
    { "id": "task-7", "title": "Задача 7", ... },
    { "id": "task-8", "title": "Задача 8", ... },
    { "id": "task-9", "title": "Задача 9", ... },
    { "id": "task-10", "title": "Задача 10", ... }
  ],
  "pagination": {
    "total": 25,
    "page": 2,
    "limit": 5,
    "totalPages": 5,
    "hasNext": false,
    "hasPrev": true
  }
}
```

### 2. Опциональные поля

**Реализация:** параметр `include`

**Обоснование:**
- Уменьшает размер payload для мобильных клиентов
- Позволяет получить только нужные данные
- Снижает нагрузку на сеть
- Особенно полезно для устройств с медленным интернетом

**Доступные поля:**
- `id`
- `title`
- `description`
- `status`
- `priority`
- `createdAt`
- `updatedAt`
- `userId`

**Примеры:**

```bash
# Только id и title
GET /api/v1/tasks?include=id,title

# Все поля (по умолчанию)
GET /api/v1/tasks

# Для одиночного ресурса
GET /api/v1/tasks/task-1?include=id,title,status
```

**Пример ответа:**
```json
{
  "data": [
    { "id": "task-1", "title": "Изучить REST API" },
    { "id": "task-2", "title": "Написать код" }
  ],
  "pagination": { ... }
}
```

### 3. Внутреннее API (Internal API)

**Назначение:** для сервисов, админ-панелей, миграций

**Безопасность:** API key (заголовок `x-internal-api-key`)

**Обоснование:**
- Упрощённая аутентификация (не требует JWT)
- Нет rate limiting для внутренних сервисов
- Оптимизировано для сервис-сервис взаимодействия
- Упрощает работу с админ-панелью

**Эндпоинты:**

| Метод | Endpoint | Описание |
|-------|----------|----------|
| GET | `/api/internal/stats` | Статистика по задачам |
| GET | `/api/internal/users` | Список пользователей |
| POST | `/api/internal/tasks/bulk` | Массовое создание |
| DELETE | `/api/internal/cache` | Очистка кэша |

**Примеры запросов:**

```bash
# Статистика
curl -H "x-internal-api-key: internal-secret-key" \
  http://localhost:3000/api/internal/stats

# Ответ:
{
  "totalTasks": 150,
  "byStatus": {
    "pending": 50,
    "in_progress": 30,
    "completed": 70
  },
  "byPriority": {
    "low": 60,
    "medium": 70,
    "high": 20
  },
  "usersCount": 5,
  "timestamp": "2024-01-01T00:00:00.000Z"
}

# Массовое создание задач
curl -X POST -H "x-internal-api-key: internal-secret-key" \
  -H "Content-Type: application/json" \
  -d '{
    "tasks": [
      {"title": "Задача 1", "userId": "user-1", "priority": "high"},
      {"title": "Задача 2", "userId": "user-2", "priority": "medium"}
    ]
  }' \
  http://localhost:3000/api/internal/tasks/bulk

# Очистка кэша
curl -X DELETE -H "x-internal-api-key: internal-secret-key" \
  http://localhost:3000/api/internal/cache
```

**Ключ API:** `internal-secret-key` (можно изменить через переменную окружения `INTERNAL_API_KEY`)

---

## Примеры использования API

### 1. Аутентификация

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "testuser", "password": "password123"}'

# Ответ:
# {
#   "message": "Успешная аутентификация",
#   "token": "eyJhbGciOiJIUzI1NiIs...",
#   "user": { "id": "user-1", "username": "testuser" }
# }
```

### 2. Получение списка задач с пагинацией

```bash
curl -X GET "http://localhost:3000/api/v1/tasks?page=1&limit=10&status=pending" \
  -H "Authorization: Bearer <token>"
```

### 3. Создание задачи с идемпотентностью

```bash
curl -X POST http://localhost:3000/api/v1/tasks \
  -H "Authorization: Bearer <token>" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Content-Type: application/json" \
  -d '{"title": "Новая задача", "description": "Описание", "priority": "high"}'
```

### 4. Использование опциональных полей

```bash
# Только идентификаторы и статусы
curl -X GET "http://localhost:3000/api/v1/tasks?include=id,status" \
  -H "Authorization: Bearer <token>"
```

### 5. Версия 2 с dueDate и tags

```bash
curl -X POST http://localhost:3000/api/v2/tasks \
  -H "Authorization: Bearer <token>" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Важная задача",
    "priority": "high",
    "dueDate": "2024-12-31T23:59:59.000Z",
    "tags": ["работа", "срочно"]
  }'
```

---

## Обратная совместимость

Все новые функции (пагинация, опциональные поля) являются **аддитивными** и не нарушают совместимость с предыдущей версией:

- Существующие клиенты продолжают работать без изменений
- Новые параметры имеют разумные значения по умолчанию
- API v1 и v2 работают независимо

**Ломающие изменения** (которых следует избегать):
- Удаление полей
- Изменение типов данных
- Изменение формата ответа
- Удаление эндпоинтов

---

## Лицензия

MIT
