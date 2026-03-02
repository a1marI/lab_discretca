"""
Library API Client - основной модуль
"""

import requests
from typing import Optional, Dict, Any, List
from urllib.parse import urljoin

from .exceptions import (
    APIError,
    AuthenticationError,
    NotFoundError,
    ValidationError,
    RateLimitError,
    ServerError
)


class ResourceEndpoint:
    """Базовый класс для работы с endpoint ресурса"""
    
    def __init__(self, client: 'LibraryClient', endpoint: str):
        self._client = client
        self._endpoint = endpoint
    
    def _build_url(self, path: str = "") -> str:
        return urljoin(self._endpoint, path)
    
    def list(self, page: int = 1, limit: int = 10) -> List[Dict[str, Any]]:
        """
        Получить список ресурсов с пагинацией.
        
        Args:
            page: Номер страницы (начиная с 1)
            limit: Количество элементов на странице
            
        Returns:
            Список ресурсов
        """
        params = {"page": page, "limit": limit}
        return self._client._request("GET", self._endpoint, params=params)
    
    def get(self, id: int) -> Dict[str, Any]:
        """
        Получить ресурс по ID.
        
        Args:
            id: ID ресурса
            
        Returns:
            Данные ресурса
        """
        return self._client._request("GET", self._build_url(str(id)))
    
    def create(self, data: Dict[str, Any], idempotency_key: Optional[str] = None) -> Dict[str, Any]:
        """
        Создать новый ресурс.
        
        Args:
            data: Данные для создания
            idempotency_key: Ключ идемпотентности (опционально)
            
        Returns:
            Созданный ресурс
        """
        headers = {}
        if idempotency_key:
            headers["Idempotency-Key"] = idempotency_key
        
        return self._client._request(
            "POST", self._endpoint, json=data, headers=headers
        )
    
    def update(self, id: int, data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Обновить ресурс.
        
        Args:
            id: ID ресурса
            data: Данные для обновления
            
        Returns:
            Обновленный ресурс
        """
        return self._client._request(
            "PATCH", self._build_url(str(id)), json=data
        )
    
    def delete(self, id: int) -> bool:
        """
        Удалить ресурс.
        
        Args:
            id: ID ресурса
            
        Returns:
            True при успешном удалении
        """
        self._client._request("DELETE", self._build_url(str(id)))
        return True


class BooksEndpoint(ResourceEndpoint):
    """Endpoint для работы с книгами"""
    
    def __init__(self, client: 'LibraryClient', version: str = "v1"):
        endpoint = f"/api/{version}/books/"
        super().__init__(client, endpoint)
        self._version = version
    
    def list(self, page: int = 1, limit: int = 10, 
             genre: Optional[str] = None, status: Optional[str] = None,
             include_author: bool = False) -> List[Dict[str, Any]]:
        """
        Получить список книг.
        
        Args:
            page: Номер страницы
            limit: Количество элементов
            genre: Фильтр по жанру (только v2)
            status: Фильтр по статусу (available/borrowed/reserved, только v2)
            include_author: Включить информацию об авторе (только v2)
            
        Returns:
            Список книг
        """
        params = {"page": page, "limit": limit}
        
        if self._version == "v2":
            if genre:
                params["genre"] = genre
            if status:
                params["status"] = status
            if include_author:
                params["includeAuthor"] = "true"
        
        return self._client._request("GET", self._endpoint, params=params)


class AuthorsEndpoint(ResourceEndpoint):
    """Endpoint для работы с авторами"""
    
    def __init__(self, client: 'LibraryClient', version: str = "v1"):
        endpoint = f"/api/{version}/authors/"
        super().__init__(client, endpoint)


class PatronsEndpoint(ResourceEndpoint):
    """Endpoint для работы с читателями"""
    
    def __init__(self, client: 'LibraryClient', version: str = "v1"):
        endpoint = f"/api/{version}/patrons/"
        super().__init__(client, endpoint)


class LibraryClient:
    """
    Клиент для работы с Library API.
    
    Поддерживает аутентификацию JWT, CRUD операции,
    пагинацию, rate limiting и идемпотентность.
    """
    
    def __init__(
        self,
        base_url: str = "http://localhost:3001",
        username: str = "admin",
        password: str = "admin123",
        version: str = "v1"
    ):
        """
        Инициализация клиента.
        
        Args:
            base_url: Базовый URL API
            username: Имя пользователя для аутентификации
            password: Пароль для аутентификации
            version: Версия API (v1 или v2)
        """
        self.base_url = base_url.rstrip("/")
        self.username = username
        self.password = password
        self.version = version
        
        self._session = requests.Session()
        self._token: Optional[str] = None
        
        # Информация о rate limiting
        self.rate_limit_remaining: Optional[int] = None
        self.retry_after: Optional[int] = None
        
        # Endpoints
        self.books = BooksEndpoint(self, version)
        self.authors = AuthorsEndpoint(self, version)
        self.patrons = PatronsEndpoint(self, version)
    
    def _get_auth_header(self) -> Dict[str, str]:
        """Получить заголовок авторизации"""
        if self._token:
            return {"Authorization": f"Bearer {self._token}"}
        return {}
    
    def _request(
        self,
        method: str,
        url: str,
        params: Optional[Dict] = None,
        json: Optional[Dict] = None,
        headers: Optional[Dict] = None,
        allow_redirects: bool = True
    ) -> Any:
        """
        Выполнить HTTP запрос с обработкой ошибок.
        
        Args:
            method: HTTP метод
            url: URL запроса
            params: Параметры запроса
            json: JSON тело запроса
            headers: Дополнительные заголовки
            allow_redirects: Разрешить перенаправления
            
        Returns:
            Данные ответа (JSON или None)
            
        Raises:
            AuthenticationError: При ошибке аутентификации
            NotFoundError: При ошибке 404
            ValidationError: При ошибке валидации
            RateLimitError: При превышении лимита
            ServerError: При ошибке сервера
            APIError: При других ошибках
        """
        full_url = urljoin(self.base_url, url)
        
        request_headers = self._get_auth_header()
        if headers:
            request_headers.update(headers)
        
        try:
            response = self._session.request(
                method=method,
                url=full_url,
                params=params,
                json=json,
                headers=request_headers,
                allow_redirects=allow_redirects
            )
        except requests.exceptions.ConnectionError as e:
            raise APIError(f"Не удалось подключиться к API: {e}")
        except requests.exceptions.Timeout as e:
            raise APIError(f"Превышен таймаут запроса: {e}")
        except requests.exceptions.RequestException as e:
            raise APIError(f"Ошибка запроса: {e}")
        
        # Обновляем информацию о rate limiting
        self.rate_limit_remaining = int(response.headers.get("X-Limit-Remaining", 0))
        retry_after = response.headers.get("Retry-After")
        if retry_after:
            self.retry_after = int(retry_after)
        
        # Обработка кодов ответа
        if response.status_code == 200 or response.status_code == 201:
            if response.content:
                return response.json()
            return None
        
        elif response.status_code == 204:
            return None
        
        elif response.status_code == 400:
            try:
                error_data = response.json()
                message = error_data.get("error", "Ошибка валидации")
            except:
                message = "Ошибка валидации"
            raise ValidationError(message, 400, response)
        
        elif response.status_code == 401:
            raise AuthenticationError("Неверные учетные данные или токен истек", 401, response)
        
        elif response.status_code == 404:
            try:
                error_data = response.json()
                message = error_data.get("error", "Ресурс не найден")
            except:
                message = "Ресурс не найден"
            raise NotFoundError(message, 404, response)
        
        elif response.status_code == 429:
            retry_after = int(response.headers.get("Retry-After", 60))
            raise RateLimitError(
                f"Превышен лимит запросов. Повторите через {retry_after} сек.",
                429, response, retry_after
            )
        
        elif 500 <= response.status_code < 600:
            try:
                error_data = response.json()
                message = error_data.get("error", "Внутренняя ошибка сервера")
            except:
                message = "Внутренняя ошибка сервера"
            raise ServerError(message, response.status_code, response)
        
        else:
            try:
                error_data = response.json()
                message = error_data.get("error", f"Неизвестная ошибка: {response.status_code}")
            except:
                message = f"Неизвестная ошибка: {response.status_code}"
            raise APIError(message, response.status_code, response)
    
    def login(self, username: Optional[str] = None, password: Optional[str] = None) -> Dict[str, Any]:
        """
        Выполнить аутентификацию и получить JWT токен.
        
        Args:
            username: Имя пользователя (опционально, используется значение по умолчанию)
            password: Пароль (опционально, используется значение по умолчанию)
            
        Returns:
            Ответ с токеном
        """
        username = username or self.username
        password = password or self.password
        
        url = f"/api/{self.version}/auth/login"
        response = self._request("POST", url, json={
            "username": username,
            "password": password
        })
        
        if response:
            # API может возвращать token или accessToken
            self._token = response.get("token") or response.get("accessToken")
        
        return response
    
    def logout(self) -> None:
        """Выйти (очистить токен)"""
        self._token = None
    
    @property
    def is_authenticated(self) -> bool:
        """Проверить, аутентифицирован ли клиент"""
        return self._token is not None
    
    def switch_version(self, version: str) -> None:
        """
        Переключиться на другую версию API.
        
        Args:
            version: Версия API (v1 или v2)
        """
        if version not in ("v1", "v2"):
            raise ValueError("Версия должна быть 'v1' или 'v2'")
        
        self.version = version
        self.books = BooksEndpoint(self, version)
        self.authors = AuthorsEndpoint(self, version)
        self.patrons = PatronsEndpoint(self, version)
