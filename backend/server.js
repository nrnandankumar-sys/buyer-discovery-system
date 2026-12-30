require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs');

const { connectDatabase, closeDatabase, getDbState } = require('./config/db');
const { seedInitialData } = require('./services/seedService');
const apiRoutes = require('./routes/api');
const { errorHandler } = require('./middleware/errorHandler');
const { assertJwtConfig } = require('./middleware/auth');
const { isGeminiConfigured } = require('./services/geminiService');
const { isGmailOAuthConfigured } = require('./services/gmailService');
const { isSearchApiConfigured } = require('./services/discoveryService');

const app = express();
const PORT = Number(process.env.PORT || 5000);
const isProd = process.env.NODE_ENV === 'production';

// Trust Render / reverse-proxy headers (X-Forwarded-For / HTTPS)
app.set('trust proxy', 1);

function normalizeOrigin(origin) {
  return String(origin || '').trim().replace(/\/+$/, '');
}

function buildAllowedOrigins() {
  const list = new Set();
  if (process.env.CLIENT_URL) {
    list.add(normalizeOrigin(process.env.CLIENT_URL));
  }
  if (process.env.CORS_ORIGINS) {
    for (const part of process.env.CORS_ORIGINS.split(',')) {
      const cleaned = normalizeOrigin(part);
      if (cleaned) list.add(cleaned);
    }
  }
  if (!isProd) {
    list.add('http://localhost:5173');
    list.add('http://127.0.0.1:5173');
    list.add('http://localhost:5000');
    list.add('http://127.0.0.1:5000');
  }
  return list;
}

const allowedOrigins = buildAllowedOrigins();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
  })
);
app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / server-to-server / curl / health checks without Origin header
      if (!origin) return callback(null, true);
      const cleaned = normalizeOrigin(origin);
      if (allowedOrigins.has(cleaned)) {
        return callback(null, true);
      }
      if (!isProd && allowedOrigins.size === 0) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${cleaned}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
app.use(morgan(isProd ? 'combined' : 'dev'));

// Top-level Render / uptime health-check endpoint (public, zero secrets)
app.get('/health', (req, res) => {
  const db = getDbState();
  const statusCode = process.env.REQUIRE_MONGODB === 'true' && !db.connected ? 503 : 200;
  res.status(statusCode).json({
    success: statusCode === 200,
    status: statusCode === 200 ? 'ok' : 'degraded',
    environment: process.env.NODE_ENV || 'development',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    database: {
      mode: db.mode,
      connected: db.connected,
    },
    integrations: {
      geminiConfigured: isGeminiConfigured(),
      gmailOAuthConfigured: isGmailOAuthConfigured(),
      searchApiConfigured: isSearchApiConfigured(),
    },
  });
});

// Mount REST API
app.use('/api', apiRoutes);

// Explicit JSON 404 for unknown API routes (before SPA fallback)
app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Optional static serving of built frontend when running single-server production mode
const frontendDist = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('*', (req, res) => {
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

app.use(errorHandler);

let httpServer = null;

async function start() {
  assertJwtConfig();
  await connectDatabase();
  await seedInitialData();
  httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[SERVER] TradePulse AI backend listening on port ${PORT} (env=${process.env.NODE_ENV || 'development'})`
    );
  });

  const shutdown = async (signal) => {
    console.log(`[SERVER] Received ${signal}. Shutting down gracefully...`);
    if (httpServer) {
      httpServer.close(async () => {
        await closeDatabase();
        process.exit(0);
      });
    } else {
      await closeDatabase();
      process.exit(0);
    }
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  return httpServer;
}

if (require.main === module) {
  start().catch((err) => {
    console.error('[FATAL] Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = { app, start };
