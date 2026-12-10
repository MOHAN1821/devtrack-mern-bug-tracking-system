const mongoose = require('mongoose');

async function connectDB(uri = process.env.MONGODB_URI) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  console.log('MongoDB connected');
}

module.exports = connectDB;
