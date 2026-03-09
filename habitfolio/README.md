# HabitFolio 📈

Your personal habit tracker styled as a stock portfolio.

---

## Deploy to your phone in ~10 minutes

### Step 1 — Upload to GitHub

1. Go to [github.com](https://github.com) and sign in (or create a free account)
2. Click **+** → **New repository**
3. Name it `habitfolio`, keep it **Public**, click **Create repository**
4. On the next page, click **uploading an existing file**
5. Drag the entire `habitfolio` folder contents into the upload area
6. Click **Commit changes**

### Step 2 — Deploy on Vercel

1. Go to [vercel.com](https://vercel.com) and sign in with your GitHub account
2. Click **Add New → Project**
3. Find `habitfolio` in the list and click **Import**
4. Leave all settings as default — Vercel auto-detects Vite/React
5. Click **Deploy**
6. In ~60 seconds you'll get a URL like `habitfolio-xyz.vercel.app`

### Step 3 — Add to your phone home screen

**iPhone (Safari):**
1. Open your Vercel URL in Safari
2. Tap the **Share** button (box with arrow) at the bottom
3. Scroll down and tap **Add to Home Screen**
4. Tap **Add** — done! ✓

**Android (Chrome):**
1. Open your Vercel URL in Chrome
2. Tap the **⋮** menu → **Add to Home screen**
3. Tap **Add** — done! ✓

---

## Local development (optional)

```bash
npm install
npm run dev
```

Open http://localhost:5173

---

## What's stored

All your data (habits, schedule, progress, streaks) is saved in your **browser's localStorage** — it persists between sessions on the same device/browser automatically. No account or server needed.

If you ever want to reset everything: open browser DevTools → Application → Local Storage → clear keys starting with `hf_`.
