const mongoose = require('mongoose');

let memoryServer = null;

const connectDB = async () => {
  mongoose.set('strictQuery', true);

  let uri = process.env.MONGODB_URI || process.env.MONGO_URI;

  if (process.env.USE_MEMORY_DB === 'true') {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    console.log('Using local in-memory MongoDB for testing');
  }

  if (!uri) {
    throw new Error('MONGODB_URI (or MONGO_URI) is not defined in environment variables');
  }

  const conn = await mongoose.connect(uri, {
    autoIndex: true
  });

  if (process.env.NODE_ENV !== 'test') {
    console.log(`MongoDB connected: ${conn.connection.host}`);
  }

  return conn;
};

const disconnectDB = async () => {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
};

module.exports = { connectDB, disconnectDB };
