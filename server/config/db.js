/**
 * Модуль підключення до бази даних MongoDB.
 * Використовує mongoose — ODM-бібліотеку (Object Document Mapper)
 * для роботи з MongoDB у Node.js.
 *
 * Підтримує як MongoDB Atlas (хмарний сервіс),
 * так і локальну інсталяцію MongoDB.
 */

const mongoose = require('mongoose');

const connectDB = async () => {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    console.error('================================================');
    console.error(' ERROR: MONGODB_URI is not set in .env file');
    console.error(' ');
    console.error(' Option 1 - MongoDB Atlas (free cloud):');
    console.error('   1. Go to https://cloud.mongodb.com');
    console.error('   2. Create free cluster (M0)');
    console.error('   3. Get connection string');
    console.error('   4. Set MONGODB_URI in server/.env');
    console.error(' ');
    console.error(' Option 2 - Local MongoDB:');
    console.error('   1. Install from https://www.mongodb.com/try/download/community');
    console.error('   2. Start mongod service');
    console.error('   3. Use: MONGODB_URI=mongodb://localhost:27017/invoiceguard');
    console.error('================================================');
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(uri);
    console.log(`[OK] MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    console.error('================================================');
    console.error(` MongoDB connection failed: ${error.message}`);
    console.error('');

    if (error.message.includes('ECONNREFUSED')) {
      console.error(' Local MongoDB is not running.');
      console.error(' ');
      console.error(' Solutions:');
      console.error('   1. Start MongoDB service:');
      console.error('      Windows: net start MongoDB');
      console.error('      Or start mongod.exe manually');
      console.error('   2. Use MongoDB Atlas (free cloud):');
      console.error('      https://cloud.mongodb.com');
      console.error('      Then update MONGODB_URI in server/.env');
    }

    console.error('================================================');
    process.exit(1);
  }
};

module.exports = connectDB;
