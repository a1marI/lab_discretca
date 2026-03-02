#!/usr/bin/env python3
"""
Примеры использования Library API Client
"""

from library_client import LibraryClient
from library_client.exceptions import (
    AuthenticationError,
    NotFoundError,
    RateLimitError,
    ValidationError,
    APIError
)


def main():
    # Создание клиента
    print("=" * 50)
    print("Создание клиента...")
    client = LibraryClient(
        base_url="http://localhost:3001",
        username="admin",
        password="admin123",
        version="v1"
    )
    print(f"Клиент создан. URL: {client.base_url}")
    print(f"Версия API: {client.version}")
    
    # Аутентификация
    print("\n" + "=" * 50)
    print("Аутентификация...")
    try:
        auth_response = client.login()
        print(f"Успешно! Токен получен.")
        print(f"Ответ: {auth_response}")
    except AuthenticationError as e:
        print(f"Ошибка аутентификации: {e}")
        return
    except APIError as e:
        print(f"Ошибка API: {e}")
        return
    
    # Получение списка книг
    print("\n" + "=" * 50)
    print("Получение списка книг...")
    try:
        books = client.books.list(page=1, limit=5)
        print(f"Найдено книг: {len(books)}")
        for book in books:
            print(f"  - {book.get('title', 'N/A')} (ID: {book.get('id')})")
    except APIError as e:
        print(f"Ошибка: {e}")
    
    # Информация о rate limiting
    print("\n" + "=" * 50)
    print("Информация о rate limiting:")
    print(f"  Осталось запросов: {client.rate_limit_remaining}")
    print(f"  Повторить через: {client.retry_after} сек.")
    
    # Создание книги (нужен authorId)
    print("\n" + "=" * 50)
    print("Создание книги...")
    try:
        # Сначала получим ID автора
        authors = client.authors.list(page=1, limit=1)
        author_id = authors[0].get('id') if authors else 1
        
        new_book = client.books.create({
            "title": "War and Peace",
            "authorId": author_id,
            "year": 1869,
            "genre": "novel"
        })
        print(f"Книга создана! ID: {new_book.get('id')}")
        print(f"Данные: {new_book}")
        book_id = new_book.get('id')
    except ValidationError as e:
        print(f"Ошибка валидации: {e}")
        book_id = None
    except APIError as e:
        print(f"Ошибка: {e}")
        book_id = None
    
    # Получение книги по ID
    if book_id:
        print("\n" + "=" * 50)
        print(f"Получение книги с ID {book_id}...")
        try:
            book = client.books.get(book_id)
            print(f"Название: {book.get('title')}")
            print(f"authorId: {book.get('authorId')}")
            print(f"Год: {book.get('year')}")
            print(f"Жанр: {book.get('genre')}")
        except NotFoundError as e:
            print(f"Книга не найдена: {e}")
        except APIError as e:
            print(f"Ошибка: {e}")
    
    # Обновление книги
    if book_id:
        print("\n" + "=" * 50)
        print(f"Обновление книги с ID {book_id}...")
        try:
            updated_book = client.books.update(book_id, {"year": 1870})
            print(f"Год обновлен: {updated_book.get('year')}")
        except APIError as e:
            print(f"Ошибка: {e}")
    
    # Идемпотентная операция
    print("\n" + "=" * 50)
    print("Тестирование идемпотентности...")
    try:
        authors = client.authors.list(page=1, limit=1)
        author_id = authors[0].get('id') if authors else 1
        
        # Первый запрос
        book1 = client.books.create({
            "title": "Idempotent Book",
            "authorId": author_id,
            "year": 2024,
            "genre": "novel"
        }, idempotency_key="test-idempotent-key-001")
        print(f"Первый запрос. ID: {book1.get('id')}")
        
        # Повторный запрос с тем же ключом
        book2 = client.books.create({
            "title": "Idempotent Book",
            "authorId": author_id,
            "year": 2024,
            "genre": "novel"
        }, idempotency_key="test-idempotent-key-001")
        print(f"Повторный запрос. ID: {book2.get('id')}")
        
        # Проверяем, что ID совпадают
        if book1.get('id') == book2.get('id'):
            print("✓ Идемпотентность работает корректно!")
        else:
            print("✗ Идемпотентность не работает (разные ID)")
            
    except APIError as e:
        print(f"Ошибка: {e}")
    
    # Удаление книги
    if book_id:
        print("\n" + "=" * 50)
        print(f"Удаление книги с ID {book_id}...")
        try:
            client.books.delete(book_id)
            print("Книга удалена!")
        except APIError as e:
            print(f"Ошибка: {e}")
    
    # Работа с авторами
    print("\n" + "=" * 50)
    print("Работа с авторами...")
    try:
        # Список авторов
        authors = client.authors.list(page=1, limit=3)
        print(f"Найдено авторов: {len(authors)}")
        for author in authors:
            print(f"  - {author.get('name', 'N/A')} (born: {author.get('birthYear')})")
        
        # Создание автора (нужны name и birthYear)
        new_author = client.authors.create({
            "name": "Leo Tolstoy",
            "birthYear": 1828
        })
        print(f"Автор создан! ID: {new_author.get('id')}")
        
        # Удаление автора
        author_id = new_author.get('id')
        if author_id:
            client.authors.delete(author_id)
            print("Автор удален!")
            
    except APIError as e:
        print(f"Ошибка: {e}")
    
    # Переключение на v2
    print("\n" + "=" * 50)
    print("Переключение на API v2...")
    client.switch_version("v2")
    print(f"Текущая версия: {client.version}")
    
    # Использование возможностей v2
    print("\n" + "=" * 50)
    print("Тестирование возможностей v2...")
    try:
        # С фильтром по жанру
        books_v2 = client.books.list(
            page=1, 
            limit=5, 
            genre="Роман",
            status="available",
            include_author=True
        )
        print(f"Найдено книг (v2 с фильтрами): {len(books_v2)}")
        for book in books_v2:
            print(f"  - {book.get('title', 'N/A')}")
    except APIError as e:
        print(f"Ошибка: {e}")
    
    print("\n" + "=" * 50)
    print("Все тесты выполнены!")


if __name__ == "__main__":
    main()
