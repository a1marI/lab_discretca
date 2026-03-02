"""
Library API Client - исключения
"""

class APIError(Exception):
    """Базовое исключение для всех ошибок API"""
    def __init__(self, message, status_code=None, response=None):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.response = response


class AuthenticationError(APIError):
    """Ошибка аутентификации (401)"""
    pass


class NotFoundError(APIError):
    """Ресурс не найден (404)"""
    pass


class ValidationError(APIError):
    """Ошибка валидации данных (400)"""
    pass


class RateLimitError(APIError):
    """Превышен лимит запросов (429)"""
    def __init__(self, message, status_code=429, response=None, retry_after=None):
        super().__init__(message, status_code, response)
        self.retry_after = retry_after


class ServerError(APIError):
    """Внутренняя ошибка сервера (5xx)"""
    pass
