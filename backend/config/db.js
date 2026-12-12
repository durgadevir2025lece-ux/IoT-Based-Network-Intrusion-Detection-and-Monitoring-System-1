const mongoose = require('mongoose');
const env = require('./env');

/**
 * Connects Mongoose to MongoDB Atlas (or a provided URI).
 * Validates that placeholder credentials are replaced before attempting a live Atlas connection.
 */
const connectDB = async (uriOverride) => {
  const uri = uriOverride || env.mongoUri;

  if (!uri || uri.includes('<username>') || uri.includes('<password>') || uri.includes('<cluster-url>')) {
    const err = new Error(
      'MongoDB Atlas MONGO_URI is not configured. Update backend/.env with your MongoDB Atlas connection string.'
    );
    err.code = 'MONGO_URI_NOT_CONFIGURED';
    throw err;
  }

  mongoose.set('strictQuery', true);

  const conn = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  });

  console.log(`[MongoDB] Connected to host: ${conn.connection.host} (db: ${conn.connection.name})`);
  return conn;
};

module.exports = connectDB;
