# Deploying EndGame (about 15 minutes)

Three free services: **MongoDB Atlas** (database), **Render** (API + Socket.io) and **Vercel** (React client).
Do them in this order, because each step needs a URL from the one before it.

## 1. MongoDB Atlas (database)

1. Create a free **M0** cluster at <https://cloud.mongodb.com>.
2. **Database Access** → add a user with a password. Use letters and digits only, so it needs no URL-encoding.
3. **Network Access** → add `0.0.0.0/0`. Render's free tier has no fixed outbound IP.
4. **Connect → Drivers** → copy the connection string, then add the database name `chess` before the `?`:

   ```
   mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/chess?retryWrites=true&w=majority
   ```

Atlas clusters are replica sets, so the transactional rating updates work with no extra setup.

## 2. Seed the demo data (optional, recommended for the demo)

From your machine, run:

```bash
cd server
npm install
MONGO_URI="<the Atlas string>" npm run seed      # PowerShell: $env:MONGO_URI="..."; npm run seed
```

This creates the demo accounts shown on the login page, plus finished games and rating history.
**The seed script wipes the collections first**, so never run it against a database that has real users.

## 3. Render (API)

1. <https://render.com> → **New → Blueprint** → pick the `ChessXAI` GitHub repo. `render.yaml` sets up everything else.
2. When it asks for the unset variables, enter:
   - `MONGO_URI`: the Atlas string from step 1.
   - `CLIENT_URL`: put `http://localhost:5173` for now. You will replace it in step 5.
   - `AI_API_KEY`: a Gemini key from <https://aistudio.google.com/apikey>. This is optional; without it, the coach uses its engine-grounded template explanations.
   - `JWT_SECRET` is generated for you.
3. Wait until the deploy is live, then open `https://<your-service>.onrender.com/api/v1/health`. It should return `{"success":true,"data":{"ok":true,...}}`.

## 4. Vercel (client)

1. <https://vercel.com> → **Add New → Project** → import the same repo.
2. **Root Directory**: `client`. The framework is detected as Vite; keep the default build settings.
3. **Environment Variables**: set `VITE_API_URL` = `https://<your-service>.onrender.com`, with no trailing slash.
4. Click **Deploy**. `client/vercel.json` already rewrites every route to `index.html`, so deep links like `/game/:id` work.

## 5. Connect the two

On Render, go to the service → **Environment** and set `CLIENT_URL` to the Vercel URL, for example `https://endgame.vercel.app`.
Render redeploys on its own. CORS and Socket.io accept only this origin. To allow several origins, separate them with commas.

## Smoke check (2 minutes)

- Open the Vercel URL. The landing journey should load. Click **Enter arena** and log in as a demo user.
- Open a second browser (or a private window) and log in as another demo user. Pick the same pool in both; they should be matched.
- Play a few moves, then reload one window. The game should resume.
- Resign, then open **Game review**. Accuracy, the eval graph and coach notes appear within a few seconds.
- Play vs AI. Stockfish runs in the browser, so this works even when the API is slow.

## Notes

- **Cold starts:** Render's free tier sleeps after 15 minutes of inactivity and takes about 30–50 s to wake.
  The client shows a "Waking up the game server…" notice while it waits, so the first load is not a blank screen.
  Open the site a minute before a live demo.
- **Gemini key:** set `AI_API_KEY` only on Render. The client never sees it.
- **Redeploys:** pushing to `main` redeploys both Render and Vercel automatically.
