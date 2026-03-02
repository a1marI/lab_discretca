# Library API Client

Клиентское приложение для взаимодействия с Library API.

## Описание

Python-клиент для библиотечного API с поддержкой:
- Аутентификации JWT
- Полного набора CRUD-операций
- Пагинации и лимитов запросов
- Идемпотентных операций
- Обработки ошибок

## Требования

- Python 3.8+
- requests

## Установка

```bash
pip install requests
```

## Использование

### Инициализация клиента

```python
from library_client import LibraryClient

# Подключение к API (по умолчанию localhost:3001)
client = LibraryClient(base_url="http://localhost:3001")

# Или с явными учетными данными
client = LibraryClient(
    base_url="http://localhost:3001",
    username="admin",
    password="admin123"
)
```

### Аутентификация

```python
client.login()
# или
client.login(username="admin", password="admin123")
```

### Работа с книгами

```python
# Получить список книг (с пагинацией)
books = client.books.list(page=1, limit=10)
print(books)

# Получить книгу по ID
book = client.books.get(1)
print(book)

# Создать книгу (нужен authorId, не author!)
new_book = client.books.create({
    "title": "War and Peace",
    "authorId": 1,  # ID автора из справочника
    "year": 1869,
    "genre": "novel"
})
print(new_book)

# Обновить книгу
updated = client.books.update(1, {"year": 1870})
print(updated)

# Удалить книгу
client.books.delete(1)
```

### Идемпотентные операции

```python
# Повторный POST с тем же ключом не создаст дубликат
book1 = client.books.create({
    "title": "Crime and Punishment",
    "authorId": 2,
    "year": 1866,
    "genre": "novel"
}, idempotency_key="unique-key-123")

# Повторный вызов с тем же ключом вернет оригинальный результат
book2 = client.books.create({
    "title": "Crime and Punishment",
    "authorId": 2,
    "year": 1866,
    "genre": "novel"
}, idempotency_key="unique-key-123")

# book1 и book2 будут идентичными
```

### Работа с авторами

```python
# Список авторов
authors = client.authors.list(page=1, limit=5)

# Получить автора
author = client.authors.get(1)

# Создать автора (нужны name и birthYear)
new_author = client.authors.create({
    "name": "Leo Tolstoy",
    "birthYear": 1828
})

# Обновить автора
client.authors.update(1, {"birthYear": 1829})

# Удалить автора
client.authors.delete(1)
```

### Работа с читателями (Patrons)

```python
# Список читателей
patrons = client.patrons.list(page=1, limit=10)

# Получить читателя
patron = client.patrons.get(1)

# Создать читателя
new_patron = client.patrons.create({
    "name": "Иван Иванов",
    "email": "ivan@example.com"
})

# Обновить читателя
client.patrons.update(1, {"email": "newemail@example.com"})

# Удалить читателя
client.patrons.delete(1)
```

### Информация о rate limiting

```python
# После каждого запроса доступна информация об ограничениях
books = client.books.list()
print(f"Осталось запросов: {client.rate_limit_remaining}")
print(f"Повторить через: {client.retry_after} сек.")
```

### Обработка ошибок

```python
from library_client import LibraryClient
from library_client.exceptions import (
    AuthenticationError,
    NotFoundError,
    RateLimitError,
    ValidationError,
    APIError
)

try:
    client.login()
    book = client.books.get(999)  # Несуществующая книга
except NotFoundError as e:
    print(f"Ресурс не найден: {e}")
except RateLimitError as e:
    print(f"Превышен лимит: повторить через {e.retry_after} сек.")
except ValidationError as e:
    print(f"Ошибка валидации: {e}")
except AuthenticationError as e:
    print(f"Ошибка аутентификации: {e}")
except APIError as e:
    print(f"API ошибка: {e}")
```

## Анализ API

### Удобство использования
- **Начало работы**: Простое — достаточно получить токен через login
- **Документация**: OpenAPI спецификация присутствует, но есть расхождения с реальным API

### Проблемы, выявленные при тестировании

1. **Несоответствие документации OpenAPI и реального API**:
   - В OpenAPI указаны схемы `BookV1`/`BookV2`, но в коде сервера другие названия
   - В документации поле `author`, в реальности — `authorId`
   - В документации поле `country` для авторов, в реальности — `birthYear`

2. **Отсутствие примеров в документации**: Нет примеров запросов/ответов

3. **Неочевидные требования к данным**:
   - Для создания книги обязателен `authorId`, а не имя автора
   - Для создания автора обязательны `name` и `birthYear`

4. **Пагинация в заголовках** (работает корректно):
   - `X-Pagination-Page`
   - `X-Pagination-Limit`
   - `X-Pagination-Total`
   - `X-Pagination-Total-Pages`

5. **Rate limiting**: Заголовки `X-Limit-Remaining` работают корректно

6. **Идемпотентность**: Работает через заголовок `Idempotency-Key`

### Предложения по улучшению API
1. Синхронизировать OpenAPI спецификацию с реальным кодом
2. Добавить примеры cURL в документацию
3. Описать все коды ошибок с рекомендациями
4. Добавить валидацию полей с понятными сообщениями
5. Включить `includeAuthor` в v2 (пока не работает)

## Лицензия

MIT
