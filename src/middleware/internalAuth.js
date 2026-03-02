const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY || 'internal-dev-key';

function internalAuthMiddleware(req, res, next) {
  const key = req.headers['x-internal-api-key'];
  if (!key || key !== INTERNAL_API_KEY) {
    return res.status(403).json({ error: 'Forbidden: internal API key is required' });
  }
  return next();
}

module.exports = { internalAuthMiddleware };
