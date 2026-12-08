# CivicSync

A community issue tracker. Citizens report civic problems (potholes, leaks, garbage, broken lights) with a photo and a map pin, the community supports or disputes reports, an AI layer triages and ranks them, and admins moderate and resolve them.

Backend (live): https://civicsync-project.onrender.com

## Features

**For citizens**
- Report issues with category, description, photo (camera or drag-and-drop) and a location: GPS, address lookup, or tap-to-pin on a real map.
- **AI assistant while typing:** suggested category and priority (with reasons), a cleaner title, warnings for gibberish/vague reports, and **duplicate detection** (text similarity + GPS distance) with a one-click Support on the existing report.
- Feed ranked by an **AI priority score**; search across title, description and location.
- **Support / Dispute voting:** one vote per user, retractable. Disputes need a reason and lower an issue's ranking. Enough disputes flag it "Under review".
- Real **OpenStreetMap** view with colour-coded, priority-sized pins and category filters.
- Status **timeline** on every issue; analytics dashboard with an AI briefing.
- Responsive: bottom tab bar on phones, accessible labels, draft autosave.

**For admins**
- Admin page: review queue of disputed reports (keep or remove), change any issue's status with a note, remove spam. Only admins can change status; every change is recorded in the issue's history.

## Architecture

```
React (CRA, Tailwind, Leaflet, Recharts)  ──JWT──▶  Express API
                                                     ├─ ai.js       Gemini (free) + built-in rules fallback
                                                     ├─ storage.js  Cloudinary (free) or local disk
                                                     ├─ persist.js  MongoDB Atlas (free) or in-memory
                                                     └─ server.js   routes, auth, voting, moderation
External: OpenStreetMap tiles, Nominatim reverse geocoding (no keys)
```

- **AI** works with no key (keyword + similarity rules). Set `GEMINI_API_KEY` for a real LLM; any failure falls back to the rules, and the UI labels which engine answered.
- **Priority score** = AI urgency 50% + votes 35% + age 15%, with safety floors (a life-threatening report is never ranked below "High") and a penalty for disputes.
- **Persistence:** data loads from MongoDB into memory at startup and each change is written back. Simple and fast for a single server instance; for several instances the routes would query MongoDB directly.
- **Security:** bcrypt passwords, JWT, role checked from the database on admin routes, helmet, configurable CORS, login lockout (10 failures / 15 min), AI rate limits, input validation.

## Run locally

```bash
cd backend  && npm install && cp .env.example .env && npm start     # API on PORT (default 5000)
cd frontend && npm install && npm start                             # UI on http://localhost:4000
```
- `frontend/.env`: `PORT=4000` and `REACT_APP_API_URL=http://localhost:5001/api` (match your backend port). On macOS port 5000 is taken by AirPlay Receiver, so use `PORT=5001` in `backend/.env`.
- Every key in `backend/.env` is optional. Without them: in-memory data, local image storage, built-in AI rules.

**Demo accounts:** citizen `john@example.com` / `password123`; admin `admin@civicsync.com` / `admin12345` (both offered as one-click buttons on the login page; hide the admin button with `REACT_APP_HIDE_DEMO_ADMIN=true`). The admin is created on first start from `ADMIN_EMAIL` / `ADMIN_PASSWORD`. To create your own private admin: `cd backend && npm run set-admin -- you@email.com 'a-strong-password'`.

## Environment variables (backend)

| Variable | Purpose |
|---|---|
| `MONGODB_URI`, `MONGODB_DB` | MongoDB Atlas (free M0). Empty = in-memory |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Image storage. Empty = `backend/uploads` |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Free Gemini key from https://aistudio.google.com/apikey |
| `JWT_SECRET` | Token signing secret. **Set in production** |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Admin created on first start if none exists |
| `CORS_ORIGINS` | Allowed frontend origins (comma-separated) |

Frontend: `REACT_APP_API_URL` (e.g. `https://civicsync-project.onrender.com/api`).

## Tests

```bash
cd backend && npm test      # 24 tests: auth + lockout, voting/disputes, admin permissions, AI matching/ranking
```
Tests run fully offline (AI, Cloudinary and MongoDB are switched off). CI runs them plus the frontend build on every push (`.github/workflows/ci.yml`).

## Deploy (all free tiers)
1. **Backend → Render:** root `backend`, start command `npm start`; add the environment variables above (set `CORS_ORIGINS` to your frontend URL).
2. **Frontend → Vercel/Netlify:** root `frontend`, build `npm run build`, set `REACT_APP_API_URL`.
3. Atlas Network Access must allow `0.0.0.0/0` (Render's IP changes). Render's free tier sleeps; the first request can take ~30 s.
