# CMTrans Novel Translation Portal

A **Chinese → Burmese** novel translation web app inspired by the CMTrans Subtitle Portal.

Built with **Next.js 15 (App Router)** + **Tailwind CSS 4** + **Gemini AI**,
designed to deploy on **Render** in one click.

## 🎨 Design Reference

The UI mirrors [portal.cmtrans.org](https://portal.cmtrans.org):

| Token | Value |
|---|---|
| Background | `#111214` |
| Surface | `#1a1b1e` |
| Accent blue | `#3b82f6` |
| Text | `#e4e6ea` |
| Muted | `#959aa3` |
| Radius | `20px` (rounded-2xl) |
| Font | Inter (variable) |

## ✨ Features

- 🔐 Local user auth (demo account: `admin` / `123456`)
- 📚 Project manager with progress tracking
- 📖 Two editor modes: **Paragraph** (逐段) ↔ **Fulltext** (整篇)
- 🤖 **Gemini AI** powered translation via backend API route
- ⚙️ User-supplied API key OR server-side env var
- 💾 Autosave to browser localStorage
- 🎨 Dark theme matching CMTrans Portal

## 🚀 Deploy to Render

### Option A — render.yaml (auto-detect)

This repo includes `render.yaml`. Push to GitHub → Render → **New + Blueprint → Connect repo**.
Render will detect the `render.yaml` and Next.js build automatically.

### Option B — Manual

1. **New + Web Service** → connect your GitHub repo.
2. **Runtime**: Node
3. **Build Command**: `npm install && npm run build`
4. **Start Command**: `npm run start`
5. **Env Vars**:
   ```
   GEMINI_API_KEY = your_google_api_key   # (get at aistudio.google.com/apikey)
   NODE_ENV = production
   ```
6. **Health Check Path**: `/api/health`
7. **Region**: Singapore (closest to Myanmar)

### Your Gemini API Key

If you don't set `GEMINI_API_KEY` on the server, users can paste their own
key in **Editor → ⚙️ Settings**. Requests will still go through your server's
`/api/translate` route (the key is passed in the request body and used by
the server when no env var is set).

## 🧑‍💻 Local Dev

```bash
npm install
npm run dev
# → http://localhost:3000
```

## 📂 Project Structure

```
next-portal/
├── app/
│   ├── layout.tsx              # Root layout + fonts
│   ├── page.tsx                # → redirect to /login
│   ├── globals.css             # Tailwind + CMTrans design tokens
│   ├── login/                  # Login page
│   ├── dashboard/              # Project manager
│   ├── editor/                 # Translation editor
│   └── api/
│       ├── translate/route.ts  # Gemini proxy (server-side!)
│       └── health/route.ts     # Render health check
├── next.config.js
├── package.json
├── postcss.config.js
└── render.yaml
```

## 🔒 Why a backend route?

Calling Gemini from the browser is problematic:
- CORS blocks direct browser → `generativelanguage.googleapis.com`
- API Key would leak to every user

The `/api/translate` Next.js route solves both — Render runs it server-side,
and `GEMINI_API_KEY` lives safely in env vars. Users can still opt to supply
their own key per request if they want.

## 🧪 Demo Account

Default seeded user: `admin` / `123456`. Create your own in localStorage by
calling the demo flow — no backend needed.
