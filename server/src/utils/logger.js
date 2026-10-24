/**
 * Winston Logger Configuration
 * - Console output in development
 * - JSON file logging in production
 */

const winston = require('winston');

const { combine, timestamp, printf, colorize, json } = winston.format;

const devFormat = printf(({ level, message, timestamp, ...meta }) => {
  const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  return `${timestamp} [${level}]: ${message}${metaStr}`;
});

const logger = winston.createLogger({
  level: process.env.NODE_ENV === 'production' ? 'warn' : 'debug',
  transports: [
    new winston.transports.Console({
      format:
        process.env.NODE_ENV === 'production'
          ? combine(timestamp(), json())
          : combine(colorize(), timestamp({ format: 'HH:mm:ss' }), devFormat),
    }),
  ],
});

// Add file transport in production only if not on serverless (read-only filesystem on Vercel)
if (process.env.NODE_ENV === 'production' && !process.env.VERCEL && !process.env.NOW_REGION) {
  try {
    const fs = require('fs');
    if (!fs.existsSync('logs')) {
      fs.mkdirSync('logs', { recursive: true });
    }
    logger.add(
      new winston.transports.File({
        filename: 'logs/error.log',
        level: 'error',
        format: combine(timestamp(), json()),
      })
    );
    logger.add(
      new winston.transports.File({
        filename: 'logs/combined.log',
        format: combine(timestamp(), json()),
      })
    );
  } catch {
    // Read-only filesystem or file creation not permitted
  }
}

module.exports = logger;
