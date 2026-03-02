// Модуль аутентификации через API ключ
import { authConfig } from '../config/rabbitmq';
import { store } from '../store-rabbitmq';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// Результат аутентификации
export interface AuthResult {
  success: boolean;
  userId?: string;
  username?: string;
  error?: string;
}

// Проверка API ключа
export function authenticateApiKey(apiKey: string | undefined): AuthResult {
  if (!apiKey) {
    return {
      success: false,
      error: 'API ключ не предоставлен'
    };
  }

  // Проверяем API ключ
  if (apiKey === authConfig.apiKey) {
    // Для демонстрации используем тестового пользователя
    // В реальном проекте API ключ маппится на пользователя
    return {
      success: true,
      userId: 'user-1',
      username: 'testuser'
    };
  }

  // Проверяем, может ли это быть JWT токен
  try {
    const decoded = jwt.verify(apiKey, JWT_SECRET) as { userId: string; username: string };
    return {
      success: true,
      userId: decoded.userId,
      username: decoded.username
    };
  } catch {
    return {
      success: false,
      error: 'Неверный API ключ или токен'
    };
  }
}

// Генерация JWT токена (для совместимости с клиентом)
export function generateToken(userId: string, username: string): string {
  return jwt.sign({ userId, username }, JWT_SECRET, { expiresIn: '24h' });
}

// Проверка аутентификации из запроса
export function authenticateRequest(auth: string | undefined): AuthResult {
  // Сначала пробуем как API ключ
  if (auth?.startsWith('ApiKey ')) {
    const apiKey = auth.substring(7);
    return authenticateApiKey(apiKey);
  }
  
  // Пробуем как Bearer токен
  if (auth?.startsWith('Bearer ')) {
    const token = auth.substring(7);
    return authenticateApiKey(token);
  }
  
  // Пробуем как просто ключ или токен
  return authenticateApiKey(auth);
}

// Middleware для проверки аутентификации в обработчике сообщений
export function requireAuth(auth: string | undefined): AuthResult {
  return authenticateRequest(auth);
}
