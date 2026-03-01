// Основной файл приложения Task Management API
import express, { Request, Response } from 'express';
import swaggerUi from 'swagger-ui-express';
import * as fs from 'fs';
import * as path from 'path';

import { rateLimiter } from './middleware/rateLimiter';
import { idempotencyKeyMiddleware } from './middleware/idempotency';

import authRoutes from './routes/auth';
import tasksV1 from './routes/v1/tasks';
import tasksV2 from './routes/v2/tasks';
import internalRoutes from './routes/internal';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(rateLimiter.middleware());

// Загрузка OpenAPI документации (JSON)
let openApiSpec: any;
try {
  const jsonContent = fs.readFileSync(path.join(__dirname, 'docs', 'openapi.json'), 'utf8');
  openApiSpec = JSON.parse(jsonContent);
} catch (error) {
  console.error('Не удалось загрузить OpenAPI спецификацию:', error);
}

// Роуты
app.use('/api/auth', authRoutes);
app.use('/api/v1/tasks', idempotencyKeyMiddleware, tasksV1);
app.use('/api/v2/tasks', idempotencyKeyMiddleware, tasksV2);
app.use('/api/internal', internalRoutes);

// Swagger документация - сначала отдаём JSON как отдельный endpoint
app.get('/api-docs/openapi.json', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json');
  res.json(openApiSpec);
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(null, {
  swaggerOptions: {
    url: '/api-docs/openapi.json',
    persistAuthorization: true,
  },
  customCss: `
    .swagger-ui .topbar { display: none }
    .swagger-ui .info .title { font-size: 2.5em; }
  `,
  customSiteTitle: 'Task Management API Documentation'
}));

// Health check
app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Корневой эндпоинт
app.get('/', (req: Request, res: Response) => {
  res.json({
    message: 'Task Management API',
    version: '2.0.0',
    documentation: '/api-docs',
    endpoints: {
      auth: '/api/auth',
      tasksV1: '/api/v1/tasks',
      tasksV2: '/api/v2/tasks'
    }
  });
});

// Обработка 404
app.use((req: Request, res: Response) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Маршрут ${req.method} ${req.path} не найден`
  });
});

// Обработка ошибок
app.use((err: Error, req: Request, res: Response, next: any) => {
  console.error('Ошибка:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: 'Внутренняя ошибка сервера'
  });
});

// Запуск сервера
app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════════╗
║          Task Management API запущен                      ║
╠═══════════════════════════════════════════════════════════╣
║  URL: http://localhost:${PORT}                              ║
║  Документация: http://localhost:${PORT}/api-docs            ║
║  Health check:  http://localhost:${PORT}/health             ║
╚═══════════════════════════════════════════════════════════╝
  `);
});

export default app;
