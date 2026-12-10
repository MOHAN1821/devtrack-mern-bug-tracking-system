const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongod;

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123';
process.env.CLIENT_URL = 'http://localhost:5173';

async function startDb() {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
}

async function stopDb() {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
}

async function clearDb() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

// Registers a user through the real API and returns { token, user }.
async function register(request, name, email) {
  const res = await request.post('/api/auth/register').send({ name, email, password: 'password123' });
  return res.body;
}

const authed = (req, token) => req.set('Authorization', `Bearer ${token}`);

module.exports = { startDb, stopDb, clearDb, register, authed };
