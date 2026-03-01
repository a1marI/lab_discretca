"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.idempotencyKeyMiddleware = idempotencyKeyMiddleware;
const store_1 = require("../store");
function idempotencyKeyMiddleware(req, res, next) {
    // Идемпотентность применяется только к POST запросам
    if (req.method !== 'POST') {
        next();
        return;
    }
    const idempotencyKey = req.headers['idempotency-key'];
    if (!idempotencyKey) {
        res.status(400).json({
            error: 'Bad Request',
            message: 'Заголовок Idempotency-Key обязателен для POST-запросов'
        });
        return;
    }
    // Проверяем, есть ли уже сохранённый ответ для этого ключа
    const existingResponse = store_1.store.getIdempotencyResponse(idempotencyKey);
    if (existingResponse) {
        // Возвращаем сохранённый ответ
        res.status(201).json(existingResponse.response);
        return;
    }
    // Сохраняем оригинальный json-метод
    const originalJson = res.json.bind(res);
    // Перехватываем ответ для сохранения
    res.json = function (data) {
        // Сохраняем ответ только если запрос успешный (201 Created)
        if (res.statusCode === 201) {
            store_1.store.setIdempotencyResponse(idempotencyKey, data);
        }
        return originalJson(data);
    };
    next();
}
