# PausePoint 2.0

> **Your learning journey, uninterrupted.**  
> A full-stack MERN + Chrome Extension (Manifest V3) platform that tracks and resumes **only the YouTube study videos you explicitly select** — with exact timestamp sync across devices, playlists, watch history, bookmarks, learning goals, and analytics.

---

## Key Features

- **Explicit Study-Only Tracking**: Music, shorts, and entertainment videos are never stored automatically. You choose which videos enter your PausePoint library (from the web dashboard or directly inside the Chrome extension popup).
- **Automatic Progress Tracking (Manifest V3)**:
  - Tracks playback every 10 seconds, on pause, video end, tab switch (`visibilitychange`), and browser closure (`pagehide` / `beforeunload`).
  - Handles YouTube SPA navigation without page reloads (`yt-navigate-finish` + URL watcher).
  - Offline retry queue persisted in `chrome.storage.local` with automatic flush via `chrome.alarms` and reconnect.
- **Exact Timestamp Resume**: Jump right back into multi-hour courses at the exact second you paused (`&t=<sec>s` from the dashboard, or instant in-player seek via the extension).
- **Seamless Auth Sync**: Logging into or out of the web app automatically syncs with the Chrome extension via a lightweight content script bridge.
- **Full Dashboard & Analytics**:
  - Real-time stats from MongoDB: total watch time, videos tracked, completed videos, and daily learning streak.
  - Searchable, sortable, filterable video library with duplicate prevention and YouTube URL oEmbed auto-fetch.
  - Playlists with color accents, completion progress bars, and drill-down views.
  - Watch history, bookmarks, weekly/monthly watch-time charts, and 12-week activity heatmap calendar.
  - Configurable daily/weekly goals, study reminders, password change, and account deletion.

---

## Architecture

```mermaid
flowchart LR
    YT["YouTube Video Player"] --> CS["Extension content.js"]
    WEB["React + Vite Dashboard"] <-->|"window.postMessage"| SYNC["Extension webapp-sync.js"]
    CS --> BG["Extension background.js (MV3)"]
    SYNC --> BG
    POP["Extension Popup"] <--> BG
    BG -->|"JWT + Retry Queue"| API["Express 5 REST API"]
    WEB -->|"JWT + REST"| API
    API --> DB[("MongoDB / Atlas")]
    API -->|"oEmbed Metadata"| YTO["YouTube oEmbed"]
```

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, Lucide React |
| **Backend** | Node.js, Express 5, Mongoose 9, JWT, bcryptjs, CORS |
| **Database** | MongoDB / MongoDB Atlas |
| **Browser Extension** | Chrome Manifest V3 (`storage`, `tabs`, `alarms`) |

---

## Project Structure

```text
PausePoint 2.0/
├── client/                  # React + Vite frontend
│   ├── src/
│   │   ├── components/      # Auth, VideoCard, AddVideoModal, PlaylistsView, AnalyticsSection, SettingsView, ConfirmModal, Toast
│   │   ├── pages/           # Dashboard (all 8 workspace views)
│   │   ├── utils/           # API client (401 handling), formatters
│   │   └── App.jsx          # Session persistence & extension auth bridge
│   └── vercel.json          # SPA rewrite config for Vercel
├── server/                  # Express + MongoDB backend
│   ├── config/db.js
│   ├── middleware/authMiddleware.js
│   ├── models/              # User, Video, Playlist, WatchLog
│   ├── routes/              # authRoutes, videoRoutes, playlistRoutes, analyticsRoutes
│   ├── utils/youtube.js     # URL validation, thumbnail & oEmbed helpers
│   ├── app.js
│   └── server.js
├── extension/               # Chrome Manifest V3 extension
│   ├── manifest.json
│   ├── background.js        # API client, cache, offline retry queue
│   ├── content.js           # Playback tracker & instant resume
│   ├── webapp-sync.js       # Web app <-> extension auth sync
│   └── popup.*              # Extension UI
└── render.yaml              # Render deployment blueprint
```

---

## Local Setup

### 1. Backend (`server/`)
```bash
cd server
npm install
cp .env.example .env
# Fill in MONGO_URI, JWT_SECRET, CLIENT_URL=http://localhost:5173
npm run dev
```

### 2. Frontend (`client/`)
```bash
cd client
npm install
cp .env.example .env
# Set VITE_API_URL=http://localhost:5000
npm run dev
```

### 3. Chrome Extension (`extension/`)
1. Open `chrome://extensions/` in Chrome.
2. Enable **Developer mode** (top-right).
3. Click **Load unpacked** and select the `extension/` folder.
4. Log in on `http://localhost:5173` — the extension syncs your session automatically!

---

## API Endpoints

### Auth (`/api/auth`)
- `POST /register` — Create account & return JWT
- `POST /login` — Authenticate & return JWT
- `GET /me` — Validate JWT & return user profile *(protected)*
- `PATCH /profile` — Update name, goals, reminders, tracking prefs *(protected)*
- `PATCH /password` — Change password *(protected)*
- `DELETE /account` — Delete account & all user data *(protected)*

### Videos (`/api/videos`) *(all protected)*
- `GET /metadata?url=...` — Fetch YouTube title & channel via oEmbed
- `GET /` — List saved videos (`search`, `status`, `playlist`, `sort`)
- `GET /:id` — Get single video
- `POST /` — Add selected video (validates URL, prevents duplicates)
- `PATCH /:id` — Edit title, channel, playlist, notes, bookmark, completed, reset
- `PATCH /:id/progress` — Save playback checkpoint & update daily `WatchLog`
- `DELETE /:id` — Delete video

### Playlists (`/api/playlists`) *(all protected)*
- `GET /` — List playlists with computed video/completion stats
- `POST /` — Create playlist
- `PATCH /:id` — Update playlist
- `DELETE /:id` — Delete playlist (keeps videos in library)

### Analytics (`/api/analytics`) *(protected)*
- `GET /summary` — Returns KPIs, streak, daily/weekly goals, 7-day chart, 30-day chart, 12-week heatmap, and recent history.

---

## Production Deployment

1. **Database**: Create a MongoDB Atlas cluster, allow access, and copy your connection string.
2. **Backend (Render)**:
   - Connect this repository to Render (uses `render.yaml`).
   - Set `MONGO_URI` and `CLIENT_URL` (your deployed Vercel URL, comma-separated if multiple).
3. **Frontend (Vercel)**:
   - Import the repo with root directory `client`.
   - Set `VITE_API_URL` to your deployed backend URL.
4. **Extension**:
   - Open the extension popup → **Backend Settings** → set your deployed backend URL and click **Save**.
   - Optionally add your deployed frontend domain under `content_scripts[1].matches` in `extension/manifest.json` for automatic auth sync.
