// backend/server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');
const { authMiddleware } = require('./middleware/auth');
const database = require('./config/database');
const prisma = require('./config/prisma');
const telegram = require('./routes/telegram');


const app = express();
const PORT = process.env.PORT || 5000;
const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.set('trust proxy', 1);
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
}));
app.use(bodyParser.json({ limit: '2mb' }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, environment: process.env.NODE_ENV || 'development', database: database.provider });
});
app.use('/api/telegram', telegram.publicRouter);

// Routes - Make sure all these files exist
app.use('/api/auth', require('./routes/auth'));
app.use('/api', authMiddleware);
app.use('/api', (req, res, next) => {
  const path = req.path;
  const role = req.user.role;
  if (path.startsWith('/raw-materials')) return res.status(404).json({ error: 'Module unavailable' });
  if (path.startsWith('/products') || path.startsWith('/parties')) {
    if (req.method !== 'GET' && role !== 'superadmin') return res.status(403).json({ error: 'Insufficient permissions' });
  }
  if (role === 'user') {
    const allowed = ['/dashboard', '/orders', '/stock', '/bag-stock', '/products', '/parties'];
    if (!allowed.some((prefix) => path.startsWith(prefix)) || req.method !== 'GET') {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
  }
  return next();
});
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/production', require('./routes/production'));
app.use('/api/stock', require('./routes/stock'));
app.use('/api/bag-stock', require('./routes/bagStock'));
// Raw materials module is temporarily disabled.
app.use('/api/orders', require('./routes/orders'));
app.use('/api/products', require('./routes/products'));
app.use('/api/parties', require('./routes/parties'));
app.use('/api/rates', require('./routes/rates'));
app.use('/api/telegram', telegram);
app.use('/api/wage', require('./routes/wage'));

// Serve static files from React app in production
const frontendBuild = path.join(__dirname, '../frontend/build');
if (process.env.NODE_ENV === 'production' && fs.existsSync(frontendBuild)) {
  app.use(express.static(frontendBuild));
  
  app.get('*', (req, res) => {
    res.sendFile(path.join(frontendBuild, 'index.html'));
  });
}

Promise.all([database.ready, prisma.$connect()])
  .then(() => app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    telegram.start().catch((error) => console.error('Telegram startup failed:', error.message));
  }))
  .catch((error) => {
    console.error('Startup failed:', error);
    process.exit(1);
  });
