const mongoose = require('mongoose');

let memoryServer = null;

const connectDB = async () => {
  const uri = process.env.MONGO_URI;

  if (uri) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
      console.log('MongoDB connected successfully!');
      console.log('Database:', mongoose.connection.name);
      return { mode: 'external', uri };
    } catch (error) {
      const allowMemoryFallback =
        process.env.ALLOW_MEMORY_DB !== 'false' &&
        (uri.includes('127.0.0.1') || uri.includes('localhost'));

      if (!allowMemoryFallback) {
        console.error('MongoDB connection failed:', error.message);
        process.exit(1);
      }
      console.warn('Local MongoDB not reachable; attempting in-memory MongoDB fallback...');
    }
  }

  try {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    const memUri = memoryServer.getUri('uniserve');
    await mongoose.connect(memUri);
    console.log('Connected to in-memory MongoDB (development fallback):', memUri);
    return { mode: 'memory', uri: memUri };
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    process.exit(1);
  }
};

const disconnectDB = async () => {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
};

module.exports = connectDB;
module.exports.disconnectDB = disconnectDB;
