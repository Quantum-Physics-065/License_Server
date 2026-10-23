/**
 * MongoDB Connection via Mongoose
 */

const mongoose = require('mongoose');
const logger = require('../utils/logger');

let isConnected = false;

async function connectDB() {
  if (isConnected || mongoose.connection.readyState >= 1) {
    isConnected = true;
    return;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    const errorMsg = 'MONGODB_URI environment variable is not set. Please configure MongoDB Atlas connection string in your Vercel project environment settings.';
    logger.error(errorMsg);
    if (process.env.VERCEL) {
      throw new Error(errorMsg);
    }
    process.exit(1);
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    isConnected = true;
    logger.info('✅ MongoDB connected successfully');
  } catch (err) {
    logger.error('❌ MongoDB connection failed:', { error: err.message });
    if (process.env.VERCEL) {
      throw err;
    } else {
      process.exit(1);
    }
  }
}

mongoose.connection.on('disconnected', () => {
  isConnected = false;
  logger.warn('MongoDB disconnected — attempting to reconnect...');
});

mongoose.connection.on('error', (err) => {
  logger.error('MongoDB error:', { error: err.message });
});

module.exports = { connectDB };
