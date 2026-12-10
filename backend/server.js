const http = require('http');
const { validateEnv } = require('./config/env');
validateEnv();
const connectDB = require('./config/db');
const app = require('./app');
const initSockets = require('./sockets');

const PORT = process.env.PORT || 5000;

(async () => {
  await connectDB();
  const server = http.createServer(app);
  initSockets(server);
  server.listen(PORT, () => console.log(`DevTrack API listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`));
})().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
