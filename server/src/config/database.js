/**
 * MongoDB Connection via Mongoose
 */

const mongoose = require('mongoose');
const logger = require('../utils/logger');

let connectionPromise = null;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    const errorMsg = 'MONGODB_URI environment variable is not configured. Please add your MongoDB Atlas connection string in your Vercel project environment settings.';
    logger.error(errorMsg);
    throw new Error(errorMsg);
  }

  connectionPromise = mongoose
    .connect(uri, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 15000,
      bufferCommands: false, // Prevents queries from hanging indefinitely on serverless if DB is offline
    })
    .then(() => {
      logger.info('✅ MongoDB connected successfully');
    })
    .catch((err) => {
      connectionPromise = null;
      logger.error('❌ MongoDB connection failed:', { error: err.message });
      throw err;
    });

  return connectionPromise;
}

mongoose.connection.on('disconnected', () => {
  connectionPromise = null;
  logger.warn('MongoDB disconnected — attempting to reconnect...');
});

mongoose.connection.on('error', (err) => {
  connectionPromise = null;
  logger.error('MongoDB error:', { error: err.message });
});

module.exports = { connectDB };
