const db = require('../models/db');

function idempotencyMiddleware(req, res, next) {
  if (req.method !== 'POST') {
    return next();
  }

  const key = req.headers['idempotency-key'];
  if (!key) {
    return next();
  }

  const fingerprint = `${req.method}:${req.originalUrl}:${key}:${JSON.stringify(req.body || {})}`;
  const cached = db.idempotency.get(fingerprint);

  if (cached) {
    res.setHeader('X-Idempotency-Replayed', 'true');
    return res.status(cached.status).json(cached.body);
  }

  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode < 500) {
      db.idempotency.set(fingerprint, { status: res.statusCode, body });
    }
    return originalJson(body);
  };

  return next();
}

module.exports = { idempotencyMiddleware };
