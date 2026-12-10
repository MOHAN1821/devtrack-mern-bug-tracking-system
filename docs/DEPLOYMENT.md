# Deployment Guide (MongoDB Atlas + Render + Vercel)

Order matters: **Atlas → Render → Vercel → back to Render** (to set the final CORS origin).

## 1. MongoDB Atlas (database)
1. Create a free account at https://cloud.mongodb.com and create a **free (M0) cluster**.
2. **Database Access → Add New Database User** – choose password auth, e.g. user `devtrack`, a strong password, role *Read and write to any database*.
3. **Network Access → Add IP Address → Allow access from anywhere (`0.0.0.0/0`)**. Render's free tier has no fixed outbound IP, so this is required. Security is provided by the user/password and TLS.
4. **Database → Connect → Drivers** and copy the connection string:
   `mongodb+srv://devtrack:<password>@cluster0.xxxxx.mongodb.net/devtrack?retryWrites=true&w=majority`
   Replace `<password>` (URL-encode special characters) and make sure the database name `devtrack` is in the path.

## 2. Backend on Render
1. Push the repo to GitHub first (see README).
2. Render Dashboard → **New → Blueprint** → select the repo (uses `render.yaml`), *or* **New → Web Service** manually with:
   - Root directory: `backend`  · Build: `npm install`  · Start: `npm start`  · Health check path: `/api/health`
3. Environment variables:
   | Key | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `MONGODB_URI` | your Atlas string |
   | `JWT_SECRET` | long random string (≥ 32 chars; Blueprint generates one) |
   | `JWT_EXPIRES_IN` | `7d` |
   | `CLIENT_URL` | your Vercel URL (set after step 3; temporarily `http://localhost:5173`) |
4. Deploy, then open `https://<your-service>.onrender.com/api/health` – you should see `{"status":"ok"}`.
5. Free instances sleep after ~15 min idle; the first request can take ~30–60 s. Open the health URL before a demo/evaluation.

## 3. Frontend on Vercel
1. Vercel → **Add New → Project** → import the GitHub repo.
2. **Root Directory: `frontend`** · Framework preset: Vite (build `npm run build`, output `dist`).
3. Environment variable: `VITE_API_URL` = `https://<your-service>.onrender.com` (no trailing slash, no `/api`).
4. Deploy. `frontend/vercel.json` rewrites all routes to `index.html` so deep links like `/bugs/123` work on refresh.

## 4. Connect them (CORS + Socket.IO)
Go back to Render → Environment → set `CLIENT_URL` to the exact Vercel URL (e.g. `https://devtrack-xyz.vercel.app`, no trailing slash). You can list several origins separated by commas (e.g. preview + production). Redeploy. The same variable controls both Express CORS and Socket.IO CORS.

## 5. Verify
- Open the Vercel URL, register (first account = admin).
- Open the app in a second browser / phone, register another user, add them to a project and report a bug → the notification should arrive live.
- Restart the Render service: your data is still there (stored in Atlas).

## Troubleshooting
| Symptom | Cause / fix |
|---|---|
| Login: "Network Error" | `VITE_API_URL` wrong or missing → fix in Vercel and **redeploy** (Vite bakes env vars at build time). |
| CORS error in console | `CLIENT_URL` on Render doesn't exactly match the browser origin (scheme, no trailing slash). |
| API crashes: `MongooseServerSelectionError` | Atlas Network Access missing `0.0.0.0/0`, or wrong password in the URI. |
| No live updates | Check browser console for socket errors – same cause as CORS; also wait for Render to wake up. |
