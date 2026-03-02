const windows = new Map();

const WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS) || 60_000;
const LIMIT = Number(process.env.RATE_LIMIT_MAX) || 30;

function rateLimitMiddleware(req, res, next) {
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const existing = windows.get(key);

  let state = existing;
  if (!state || now >= state.resetAt) {
    state = { count: 0, resetAt: now + WINDOW_MS };
    windows.set(key, state);
  }

  if (state.count >= LIMIT) {
    const retryAfter = Math.max(1, Math.ceil((state.resetAt - now) / 1000));
    res.setHeader('X-Limit-Remaining', '0');
    res.setHeader('Retry-After', String(retryAfter));
    return res.status(429).json({ error: 'Too many requests' });
  }

  state.count += 1;
  const remaining = Math.max(0, LIMIT - state.count);
  const retryAfter = Math.max(0, Math.ceil((state.resetAt - now) / 1000));
  res.setHeader('X-Limit-Remaining', String(remaining));
  res.setHeader('Retry-After', String(retryAfter));
  return next();
}

module.exports = { rateLimitMiddleware };
