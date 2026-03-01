// Роутер для аутентификации
import { Router, Request, Response } from 'express';
import { store } from '../store';
import { generateToken } from '../middleware/auth';

const router = Router();

// POST /api/auth/login - Вход в систему
router.post('/login', (req: Request, res: Response) => {
  const { username, password } = req.body;

  if (!username || !password) {
    res.status(400).json({
      error: 'Bad Request',
      message: 'Имя пользователя и пароль обязательны'
    });
    return;
  }

  const user = store.getUserByUsername(username);

  if (!user || user.password !== password) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Неверное имя пользователя или пароль'
    });
    return;
  }

  const token = generateToken(user.id, user.username);

  res.json({
    message: 'Успешная аутентификация',
    token,
    user: {
      id: user.id,
      username: user.username
    }
  });
});

// POST /api/auth/register - Регистрация (для демонстрации)
router.post('/register', (req: Request, res: Response) => {
  const { username, password } = req.body;

  if (!username || !password) {
    res.status(400).json({
      error: 'Bad Request',
      message: 'Имя пользователя и пароль обязательны'
    });
    return;
  }

  const existingUser = store.getUserByUsername(username);

  if (existingUser) {
    res.status(409).json({
      error: 'Conflict',
      message: 'Пользователь с таким именем уже существует'
    });
    return;
  }

  // В реальном проекте пароль нужно хэшировать
  res.status(501).json({
    error: 'Not Implemented',
    message: 'Регистрация временно недоступна'
  });
});

// GET /api/auth/verify - Проверка токена
router.get('/verify', (req: Request, res: Response) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Токен не предоставлен'
    });
    return;
  }

  // Простая проверка без верификации (для демонстрации)
  res.json({
    valid: true,
    message: 'Токен действителен'
  });
});

export default router;
