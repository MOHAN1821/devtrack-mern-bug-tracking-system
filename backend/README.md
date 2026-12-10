# DevTrack backend
Express + Mongoose + Socket.IO. See the root README and docs/API.md.

```bash
npm install
cp .env.example .env   # fill MONGODB_URI and JWT_SECRET
npm run dev            # nodemon
npm test               # Jest + Supertest (needs internet on first run for mongodb-memory-server)
```
