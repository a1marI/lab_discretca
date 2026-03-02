const express = require('express');
const dotenv = require('dotenv');
const swaggerUi = require('swagger-ui-express');

const { authMiddleware } = require('./middleware/auth');
const { idempotencyMiddleware } = require('./middleware/idempotency');
const { rateLimitMiddleware } = require('./middleware/rateLimit');
const v1Routes = require('./routes/v1');
const v2Routes = require('./routes/v2');
const internalRoutes = require('./routes/internal');
const openapi = require('./docs/openapi.json');

dotenv.config();

const app = express();

app.use(express.json());
app.use(rateLimitMiddleware);

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapi));

app.use('/api', authMiddleware);
app.use('/api', idempotencyMiddleware);

app.use('/api/v1', v1Routes);
app.use('/api/v2', v2Routes);
app.use('/internal', internalRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

module.exports = app;
