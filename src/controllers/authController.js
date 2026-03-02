const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../middleware/auth');

const LOGIN = process.env.API_LOGIN || 'admin';
const PASSWORD = process.env.API_PASSWORD || 'admin123';

function login(req, res) {
  const { username, password } = req.body || {};

  if (!username || !password) {
    return res.status(400).json({ error: 'username and password are required' });
  }

  if (username !== LOGIN || password !== PASSWORD) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = jwt.sign({ sub: username, role: 'admin' }, JWT_SECRET, { expiresIn: '2h' });
  return res.json({ accessToken: token, tokenType: 'Bearer', expiresIn: 7200 });
}

module.exports = { login };
