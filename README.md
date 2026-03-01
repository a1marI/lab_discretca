# Task Management API

REST API для системы управления задачами с поддержкой версионности, аутентификации JWT, идемпотентности и rate limiting.

## Возможности

- ✅ **CRUD операции** для задач
- ✅ **Версионность API** (/api/v1/ и /api/v2/)
- ✅ **JWT аутентификация**
- ✅ **Идемпотентность** (заголовок Idempotency-Key)
- ✅ **Rate Limiting** (100 запросов/минута)
- ✅ **OpenAPI документация** (Swagger)
- ✅ **Аддитивные изменения** в v2 (dueDate, tags, пагинация, фильтрация)

## Быстрый старт

### Предварительные требования

- Node.js 18+
- npm или yarn

### Установка

```bash
# Клонирование репозитория
git clone <repository-url>
cd task-management-api

# Установка зависимостей
npm install
```

### Запуск

```bash
# Режим разработки
npm run dev

# Продакшн (сначала скомпилировать)
npm run build
npm start
```

Сервер запустится на http://localhost:3000

## Тестовые пользователи

| Username | Password | ID       |
|----------|----------|----------|
| testuser | password123 | user-1 |
| admin    | admin123 | user-2   |

## Примеры использования

### 1. Аутентификация

```bash
# Вход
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

### 2. Получение токена

Сохраните токен из ответа и используйте его в заголовке:

```bash
TOKEN="your-jwt-token-here"
```

### 3. Работа с задачами (v1)

```bash
# Получить все задачи
curl -X GET http://localhost:3000/api/v1/tasks \
  -H "Authorization: Bearer $TOKEN"

# Создать задачу (с идемпотентностью)
curl -X POST http://localhost:3000/api/v1/tasks \
  -H "Authorization: Bearer $TOKEN" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Content-Type: application/json" \
  -d '{"title": "Новая задача", "description": "Описание", "priority": "high"}'

# Обновить задачу
curl -X PATCH http://localhost:3000/api/v1/tasks/task-1 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status": "completed"}'

# Удалить задачу
curl -X DELETE http://localhost:3000/api/v1/tasks/task-1 \
  -H "Authorization: Bearer $TOKEN"
```

### 4. Работа с задачами (v2)

```bash
# Получить задачи с фильтрацией
curl -X GET "http://localhost:3000/api/v2/tasks?status=pending&priority=high&page=1&limit=10" \
  -H "Authorization: Bearer $TOKEN"

# Создать задачу с dueDate и tags
curl -X POST http://localhost:3000/api/v2/tasks \
  -H "Authorization: Bearer $TOKEN" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Важная задача",
    "description": "Описание",
    "priority": "high",
    "dueDate": "2024-12-31T23:59:59.000Z",
    "tags": ["работа", "срочно"]
  }'
```

### 5. Rate Limiting

При превышении лимита сервер вернёт:

```bash
# После 100 запросов в минуту
HTTP/1.1 429 Too Many Requests
Retry-After: 45
X-Limit-Remaining: 0

{
  "error": "Too Many Requests",
  "message": "Превышен лимит запросов. Попробуйте позже.",
  "retryAfter": 45
}
```

### 6. Идемпотентность

Повторный запрос с тем же `Idempotency-Key` вернёт кэшированный результат:

```bash
# Первый запрос
curl -X POST http://localhost:3000/api/v1/tasks \
  -H "Authorization: Bearer $TOKEN" \
  -H "Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000" \
  -H "Content-Type: application/json" \
  -d '{"title": "Тестовая задача"}'

# Повторный запрос с тем же ключом
# Вернёт ту же задачу (дубликат не будет создан)
```

## API Endpoints

### Аутентификация

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Вход в систему |
| POST | `/api/auth/register` | Регистрация (в разработке) |
| GET | `/api/auth/verify` | Проверка токена |

### Задачи v1

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/tasks` | Список задач |
| GET | `/api/v1/tasks/:id` | Получить задачу |
| POST | `/api/v1/tasks` | Создать задачу |
| PATCH | `/api/v1/tasks/:id` | Обновить задачу |
| PUT | `/api/v1/tasks/:id` | Полностью обновить |
| DELETE | `/api/v1/tasks/:id` | Удалить задачу |

### Задачи v2

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v2/tasks` | Список с фильтрацией и пагинацией |
| GET | `/api/v2/tasks/:id` | Получить задачу |
| POST | `/api/v2/tasks` | Создать с dueDate и tags |
| PATCH | `/api/v2/tasks/:id` | Обновить задачу |
| DELETE | `/api/v2/tasks/:id` | Удалить задачу |

## Версионность API

### Аддитивные изменения в v2

1. **Новые поля:**
   - `dueDate` - срок выполнения задачи
   - `tags` - массив тегов

2. **Новые возможности:**
   - Фильтрация по `status` и `priority`
   - Пагинация через `page` и `limit`

### Ломающие изменения (breaking changes)

Ломающие изменения требуют создания новой версии API:

- Удаление или переименование полей
- Изменение типа данных
- Изменение формата ответа
- Удаление эндпоинтов
- Изменение обязательных полей

**Примеры ломающих изменений:**
```javascript
// ПЛОХО (ломающее изменение в той же версии)
{ "id": "123", "name": "Task" } → { "id": "123", "title": "Task" }

// ХОРОШО (аддитивное изменение)
{ "id": "123", "title": "Task" } → { "id": "123", "title": "Task", "dueDate": "..." }
```

## Выбор способа аутентификации

### Почему JWT?

1. **Stateless** - не требует хранилища на сервере
2. **Масштабируемость** - работает в распределённых системах
3. **Безопасность** - подпись предотвращает подделку
4. **Простота** - легко реализовать и использовать
5. **Срок жизни** - встроенная поддержка expiration

### Альтернативы

| Метод | Плюсы | Минусы |
|-------|-------|--------|
| **JWT** | Stateless, масштабируемость | Токен может быть перехвачен |
| **API Key** | Простота | Нет встроенной защиты, сложно отзывать |
| **OAuth 2.0** | Стандарт, делегирование | Сложность реализации |

Для данного API выбран JWT как оптимальный баланс безопасности и простоты.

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
│   ├── auth.ts           # Роуты аутентификации
│   ├── v1/
│   │   └── tasks.ts      # Задачи v1
│   └── v2/
│       └── tasks.ts      # Задачи v2
└── docs/
    └── openapi.yaml      # OpenAPI спецификация
```

## Лицензия

MIT
