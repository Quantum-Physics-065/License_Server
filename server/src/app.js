/**
 * Express Application Entry Point
 * Configures: CORS, Helmet, compression, rate limiting, morgan, passport, routes
 */

require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const passport = require('./config/passport');
const mongoose = require('mongoose');
const { connectDB } = require('./config/database');
const logger = require('./utils/logger');
const { seedDummyData } = require('./utils/seed');
const { generalLimiter } = require('./middleware/rateLimit');
const { notFound, errorHandler } = require('./middleware/errorHandler');

// Routes
const authRoutes = require('./routes/auth.routes');
const licenseRoutes = require('./routes/license.routes');
const vaultRoutes = require('./routes/vault.routes');

const app = express();

// Trust Vercel / reverse-proxy headers (required for express-rate-limit & req.ip)
app.set('trust proxy', 1);

const net = require('net');

// ---------------------------------------------------------------------------
// Security headers
// ---------------------------------------------------------------------------
app.use(
  helmet({
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'", '*'],
      },
    },
  })
);

// ---------------------------------------------------------------------------
// CORS
// ---------------------------------------------------------------------------
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000')
  .split(',')
  .map((o) => o.trim());

// Helper to check if origin is an IP address (IPv4, IPv6, LAN, or localhost) on any port
function isIpOrLocalOrigin(origin) {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.replace(/^\[|\]$/g, ''); // strip IPv6 brackets if present
    if (host === 'localhost' || host.endsWith('.localhost') || net.isIP(host) !== 0) {
      return true;
    }
  } catch {
    // Regex fallback if URL parsing fails: match any IP (IPv4 or IPv6) or localhost with optional port
    if (/^https?:\/\/(?:\[[a-fA-F0-9:]+\]|(?:\d{1,3}\.){3}\d{1,3}|localhost)(?::\d+)?$/i.test(origin)) {
      return true;
    }
  }
  return false;
}

app.use(
  cors({
    origin: (origin, callback) => {
      // 1. Allow requests with no origin (curl, Postman, mobile apps, server-to-server)
      if (!origin) {
        return callback(null, true);
      }

      // 2. Allow if wildcard '*' is in allowed origins
      if (allowedOrigins.includes('*')) {
        return callback(null, true);
      }

      // 3. Allow if origin matches configured allowedOrigins
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      // 4. Allow any IP address (e.g. http://192.168.29.77:3000, 10.x, 172.x, or public IP) on any port
      if (isIpOrLocalOrigin(origin)) {
        return callback(null, true);
      }

      // 5. Allow browser extensions
      if (origin.startsWith('chrome-extension://') || origin.startsWith('moz-extension://')) {
        return callback(null, true);
      }

      // 6. Allow Vercel deployment domains
      if (origin.endsWith('.vercel.app') || origin.includes('vercel.app')) {
        return callback(null, true);
      }

      // 7. In development mode, allow all origins
      if (process.env.NODE_ENV !== 'production') {
        return callback(null, true);
      }

      // Reject disallowed origins gracefully without throwing unhandled Error
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key', 'Accept', 'Origin', 'X-Requested-With'],
    optionsSuccessStatus: 200,
  })
);

// ---------------------------------------------------------------------------
// Body parsing & utilities
// ---------------------------------------------------------------------------
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());

// ---------------------------------------------------------------------------
// Logging (skip in test environment)
// ---------------------------------------------------------------------------
if (process.env.NODE_ENV !== 'test') {
  app.use(
    morgan('combined', {
      stream: { write: (msg) => logger.http(msg.trim()) },
    })
  );
}

// ---------------------------------------------------------------------------
// Passport (needed for Google OAuth strategy)
// ---------------------------------------------------------------------------
app.use(passport.initialize());

// ---------------------------------------------------------------------------
// Apply general rate limiter to all /api routes
// ---------------------------------------------------------------------------
app.use('/api', generalLimiter);

// ---------------------------------------------------------------------------
// Health check (no auth, no rate limit)
// ---------------------------------------------------------------------------
app.get(['/', '/health', '/api/health'], (req, res) => {
  res.json({
    status: 'ok',
    service: 'license-vault-server',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    environment: process.env.NODE_ENV || 'production',
  });
});

// ---------------------------------------------------------------------------
// Serverless DB Connection Middleware for API routes
// ---------------------------------------------------------------------------
app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    logger.error('Database connection error on API request:', { error: err.message });
    return res.status(503).json({
      success: false,
      message: 'Database unavailable. Please verify MONGODB_URI in your Vercel project environment variables.',
      error: err.message,
    });
  }
});

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------
app.use('/api/auth', authRoutes);
app.use('/api/licenses', licenseRoutes);
app.use('/api/vault', vaultRoutes);

// ---------------------------------------------------------------------------
// Error handlers (must be last)
// ---------------------------------------------------------------------------
app.use(notFound);
app.use(errorHandler);

// ---------------------------------------------------------------------------
// Start server (Only run standalone listener when not on Vercel)
// ---------------------------------------------------------------------------
const PORT = parseInt(process.env.PORT || '5000', 10);
const HOST = process.env.HOST || '0.0.0.0';

async function start() {
  await connectDB();
  try {
    await seedDummyData();
  } catch (seedErr) {
    logger.warn('Seed execution notice:', { message: seedErr.message });
  }
  app.listen(PORT, HOST, () => {
    logger.info(`🚀 Server running on http://${HOST}:${PORT} (and http://localhost:${PORT}) [${process.env.NODE_ENV || 'development'}]`);
  });
}

if (!process.env.VERCEL && !process.env.NOW_REGION) {
  start().catch((err) => {
    logger.error('Fatal startup error:', { error: err.message });
    process.exit(1);
  });
}

module.exports = app;
module.exports.default = app;
