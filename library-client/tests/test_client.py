# py -m pip install requests
# Set-Location library-client
# py -m unittest tests.test_client -v

"""
Тесты для Library API Client
"""

import unittest
from unittest.mock import Mock, patch, MagicMock
import json

# Мокаем requests до импорта клиента
with patch('library_client.requests.Session') as mock_session:
    mock_session_instance = MagicMock()
    mock_session.return_value = mock_session_instance
    
    from library_client import LibraryClient
    from library_client.exceptions import (
        AuthenticationError,
        NotFoundError,
        ValidationError,
        RateLimitError,
        ServerError,
        APIError
    )


class TestLibraryClient(unittest.TestCase):
    """Тесты базового клиента"""
    
    def setUp(self):
        self.mock_response = MagicMock()
        self.mock_response.headers = {
            "X-Limit-Remaining": "29",
            "Retry-After": "60"
        }
        
        with patch('library_client.requests.Session') as mock_session:
            mock_session_instance = MagicMock()
            mock_session.return_value = mock_session_instance
            mock_session_instance.request.return_value = self.mock_response
            
            self.client = LibraryClient(
                base_url="http://localhost:3001",
                username="admin",
                password="admin123"
            )
            self.mock_session = mock_session_instance
    
    def test_client_initialization(self):
        """Тест инициализации клиента"""
        self.assertEqual(self.client.base_url, "http://localhost:3001")
        self.assertEqual(self.client.username, "admin")
        self.assertEqual(self.client.version, "v1")
        self.assertIsNone(self.client._token)
    
    def test_login_success(self):
        """Тест успешной аутентификации"""
        self.mock_response.status_code = 200
        self.mock_response.content = b'{"accessToken": "test-token-123"}'
        self.mock_response.json.return_value = {"accessToken": "test-token-123"}
        
        result = self.client.login()
        
        self.assertEqual(self.client._token, "test-token-123")
        self.assertEqual(result["accessToken"], "test-token-123")
    
    def test_login_with_token_field(self):
        """Тест аутентификации когда API возвращает 'token'"""
        self.mock_response.status_code = 200
        self.mock_response.content = b'{"token": "token-from-token-field"}'
        self.mock_response.json.return_value = {"token": "token-from-token-field"}
        
        result = self.client.login()
        
        self.assertEqual(self.client._token, "token-from-token-field")
    
    def test_auth_header_added(self):
        """Тест добавления заголовка авторизации"""
        self.client._token = "test-token"
        self.mock_response.status_code = 200
        self.mock_response.content = b'[]'
        self.mock_response.json.return_value = []
        
        self.client.books.list()
        
        call_args = self.mock_session.request.call_args
        headers = call_args.kwargs.get('headers', {})
        self.assertEqual(headers['Authorization'], 'Bearer test-token')
    
    def test_rate_limit_info_updated(self):
        """Тест обновления информации о rate limiting"""
        self.mock_response.status_code = 200
        self.mock_response.content = b'[]'
        self.mock_response.json.return_value = []
        self.mock_response.headers = {
            "X-Limit-Remaining": "25",
            "Retry-After": "30"
        }
        
        self.client.books.list()
        
        self.assertEqual(self.client.rate_limit_remaining, 25)
        self.assertEqual(self.client.retry_after, 30)
    
    def test_switch_version(self):
        """Тест переключения версии API"""
        self.client.switch_version("v2")
        self.assertEqual(self.client.version, "v2")
        
        # Проверяем что endpoints обновились
        self.assertIn("/api/v2/", self.client.books._endpoint)
    
    def test_switch_version_invalid(self):
        """Тест ошибки при неверной версии"""
        with self.assertRaises(ValueError):
            self.client.switch_version("v3")


class TestExceptions(unittest.TestCase):
    """Тесты исключений"""
    
    def test_api_error(self):
        """Тест базового исключения"""
        error = APIError("Test error", 500, None)
        self.assertEqual(error.message, "Test error")
        self.assertEqual(error.status_code, 500)
    
    def test_authentication_error(self):
        """Тест исключения аутентификации"""
        error = AuthenticationError("Unauthorized", 401, None)
        self.assertEqual(error.status_code, 401)
    
    def test_not_found_error(self):
        """Тест исключения NotFound"""
        error = NotFoundError("Not found", 404, None)
        self.assertEqual(error.status_code, 404)
    
    def test_validation_error(self):
        """Тест исключения валидации"""
        error = ValidationError("Invalid data", 400, None)
        self.assertEqual(error.status_code, 400)
    
    def test_rate_limit_error(self):
        """Тест исключения rate limit"""
        error = RateLimitError("Rate limited", 429, None, retry_after=60)
        self.assertEqual(error.status_code, 429)
        self.assertEqual(error.retry_after, 60)


class TestBooksEndpoint(unittest.TestCase):
    """Тесты endpoint книг"""
    
    def setUp(self):
        with patch('library_client.requests.Session') as mock_session:
            mock_session_instance = MagicMock()
            mock_session.return_value = mock_session_instance
            
            self.client = LibraryClient(base_url="http://localhost:3001")
            self.mock_session = mock_session_instance
    
    def test_books_list(self):
        """Тест получения списка книг"""
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.content = b'[]'
        mock_response.json.return_value = [
            {"id": 1, "title": "Test Book", "year": 2020}
        ]
        mock_response.headers = {"X-Limit-Remaining": "29"}
        
        self.mock_session.request.return_value = mock_response
        
        result = self.client.books.list(page=1, limit=10)
        
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["title"], "Test Book")
    
    def test_books_get(self):
        """Тест получения книги по ID"""
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {"id": 1, "title": "Test Book"}
        mock_response.headers = {"X-Limit-Remaining": "28"}
        
        self.mock_session.request.return_value = mock_response
        
        result = self.client.books.get(1)
        
        self.assertEqual(result["id"], 1)
    
    def test_books_create(self):
        """Тест создания книги"""
        mock_response = MagicMock()
        mock_response.status_code = 201
        mock_response.json.return_value = {"id": 3, "title": "New Book"}
        mock_response.headers = {"X-Limit-Remaining": "27"}
        
        self.mock_session.request.return_value = mock_response
        
        result = self.client.books.create({
            "title": "New Book",
            "authorId": 1,
            "year": 2024
        })
        
        self.assertEqual(result["id"], 3)
    
    def test_books_create_with_idempotency(self):
        """Тест создания книги с идемпотентностью"""
        mock_response = MagicMock()
        mock_response.status_code = 201
        mock_response.json.return_value = {"id": 3, "title": "New Book"}
        mock_response.headers = {"X-Limit-Remaining": "26"}
        
        self.mock_session.request.return_value = mock_response
        
        result = self.client.books.create(
            {"title": "New Book", "authorId": 1},
            idempotency_key="unique-key"
        )
        
        # Проверяем что заголовок был добавлен
        call_args = self.mock_session.request.call_args
        headers = call_args.kwargs.get('headers', {})
        self.assertEqual(headers.get('Idempotency-Key'), 'unique-key')
    
    def test_books_update(self):
        """Тест обновления книги"""
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {"id": 1, "title": "Updated"}
        mock_response.headers = {"X-Limit-Remaining": "25"}
        
        self.mock_session.request.return_value = mock_response
        
        result = self.client.books.update(1, {"year": 2021})
        
        self.assertEqual(result["title"], "Updated")
    
    def test_books_delete(self):
        """Тест удаления книги"""
        mock_response = MagicMock()
        mock_response.status_code = 204
        mock_response.headers = {"X-Limit-Remaining": "24"}
        
        self.mock_session.request.return_value = mock_response
        
        result = self.client.books.delete(1)
        
        self.assertTrue(result)


class TestErrorHandling(unittest.TestCase):
    """Тесты обработки ошибок"""
    
    def setUp(self):
        with patch('library_client.requests.Session') as mock_session:
            mock_session_instance = MagicMock()
            mock_session.return_value = mock_session_instance
            
            self.client = LibraryClient(base_url="http://localhost:3001")
            self.mock_session = mock_session_instance
    
    def test_401_raises_auth_error(self):
        """Тест что 401 вызывает AuthenticationError"""
        mock_response = MagicMock()
        mock_response.status_code = 401
        mock_response.json.return_value = {"error": "Unauthorized"}
        mock_response.headers = {"X-Limit-Remaining": "30"}
        
        self.mock_session.request.return_value = mock_response
        
        with self.assertRaises(AuthenticationError):
            self.client.books.list()
    
    def test_404_raises_not_found(self):
        """Тест что 404 вызывает NotFoundError"""
        mock_response = MagicMock()
        mock_response.status_code = 404
        mock_response.json.return_value = {"error": "Not found"}
        mock_response.headers = {"X-Limit-Remaining": "30"}
        
        self.mock_session.request.return_value = mock_response
        
        with self.assertRaises(NotFoundError):
            self.client.books.get(999)
    
    def test_400_raises_validation_error(self):
        """Тест что 400 вызывает ValidationError"""
        mock_response = MagicMock()
        mock_response.status_code = 400
        mock_response.json.return_value = {"error": "Missing fields"}
        mock_response.headers = {"X-Limit-Remaining": "30"}
        
        self.mock_session.request.return_value = mock_response
        
        with self.assertRaises(ValidationError):
            self.client.books.create({})
    
    def test_429_raises_rate_limit_error(self):
        """Тест что 429 вызывает RateLimitError"""
        mock_response = MagicMock()
        mock_response.status_code = 429
        mock_response.json.return_value = {"error": "Too many requests"}
        mock_response.headers = {"X-Limit-Remaining": "0", "Retry-After": "60"}
        
        self.mock_session.request.return_value = mock_response
        
        with self.assertRaises(RateLimitError) as context:
            self.client.books.list()
        
        self.assertEqual(context.exception.retry_after, 60)
    
    def test_500_raises_server_error(self):
        """Тест что 5xx вызывает ServerError"""
        mock_response = MagicMock()
        mock_response.status_code = 500
        mock_response.json.return_value = {"error": "Internal error"}
        mock_response.headers = {"X-Limit-Remaining": "30"}
        
        self.mock_session.request.return_value = mock_response
        
        with self.assertRaises(ServerError):
            self.client.books.list()


class TestPagination(unittest.TestCase):
    """Тесты пагинации"""
    
    def setUp(self):
        with patch('library_client.requests.Session') as mock_session:
            mock_session_instance = MagicMock()
            mock_session.return_value = mock_session_instance
            
            self.client = LibraryClient(base_url="http://localhost:3001")
            self.mock_session = mock_session_instance
    
    def test_pagination_params_sent(self):
        """Тест что параметры пагинации отправляются"""
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = []
        mock_response.headers = {"X-Limit-Remaining": "29"}
        
        self.mock_session.request.return_value = mock_response
        
        self.client.books.list(page=3, limit=25)
        
        call_args = self.mock_session.request.call_args
        params = call_args.kwargs.get('params', {})
        self.assertEqual(params['page'], 3)
        self.assertEqual(params['limit'], 25)


if __name__ == '__main__':
    unittest.main()
