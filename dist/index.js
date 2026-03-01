"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// Основной файл приложения Task Management API
const express_1 = __importDefault(require("express"));
const swagger_ui_express_1 = __importDefault(require("swagger-ui-express"));
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const rateLimiter_1 = require("./middleware/rateLimiter");
const idempotency_1 = require("./middleware/idempotency");
const auth_1 = __importDefault(require("./routes/auth"));
const tasks_1 = __importDefault(require("./routes/v1/tasks"));
const tasks_2 = __importDefault(require("./routes/v2/tasks"));
const internal_1 = __importDefault(require("./routes/internal"));
const app = (0, express_1.default)();
const PORT = process.env.PORT || 3000;
// Middleware
app.use(express_1.default.json());
app.use(rateLimiter_1.rateLimiter.middleware());
// Загрузка OpenAPI документации (JSON)
let openApiSpec;
try {
    const jsonContent = fs.readFileSync(path.join(__dirname, 'docs', 'openapi.json'), 'utf8');
    openApiSpec = JSON.parse(jsonContent);
}
catch (error) {
    console.error('Не удалось загрузить OpenAPI спецификацию:', error);
}
// Роуты
app.use('/api/auth', auth_1.default);
app.use('/api/v1/tasks', idempotency_1.idempotencyKeyMiddleware, tasks_1.default);
app.use('/api/v2/tasks', idempotency_1.idempotencyKeyMiddleware, tasks_2.default);
app.use('/api/internal', internal_1.default);
// Swagger документация - сначала отдаём JSON как отдельный endpoint
app.get('/api-docs/openapi.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.json(openApiSpec);
});
app.use('/api-docs', swagger_ui_express_1.default.serve, swagger_ui_express_1.default.setup(null, {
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
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});
// Корневой эндпоинт
app.get('/', (req, res) => {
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
app.use((req, res) => {
    res.status(404).json({
        error: 'Not Found',
        message: `Маршрут ${req.method} ${req.path} не найден`
    });
});
// Обработка ошибок
app.use((err, req, res, next) => {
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
exports.default = app;
