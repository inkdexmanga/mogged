# MOGGED. — your own website

**Rate. Improve. Compete. Mog.**

This folder is the full MOGGED website. It runs on free services. Every step happens in your web browser: no coding and no terminal.

| What | Service | Cost |
|---|---|---|
| The website itself | GitHub Pages | Free |
| Accounts (email + password), database, photos & videos | Supabase | Free tier, no card |
| AI scans, blueprint, coach | Google Gemini API | Free tier, no card |

Time needed: about 20–30 minutes the first time.

---

## Step 1 — Put the files on GitHub

1. Go to **github.com** → top-right **+** → **New repository**.
2. Name it `mogged` (or anything), set it to **Public**, and click **Create repository**.
3. On the new repo page, click **uploading an existing file**.
4. Unzip `mogged-website.zip` on your computer. Open the unzipped folder and drag **everything inside it** into the GitHub upload box: `index.html`, `config.js`, and the `css`, `js`, `icons` and `supabase` folders. Keep the folders as they are.
5. Click **Commit changes**.

## Step 2 — Turn on your website

1. In your repo: **Settings** → **Pages** (left side).
2. Under **Branch**, pick `main` and `/ (root)`, then **Save**.
3. Wait 1–2 minutes and refresh. Your link appears at the top, like `https://YOURNAME.github.io/mogged/`.

The site already works now in "device only" mode. Steps 3–5 turn on accounts, the shared community and AI.

## Step 3 — Create the database (Supabase)

1. Go to **supabase.com** → **Start your project** → sign in **with GitHub**.
2. **New project**. Give it a name and a database password (save it somewhere), pick the region closest to you, and choose the **Free** plan. Wait about 2 minutes while it sets up.
3. Left menu → **SQL Editor** → **New query**. Open `supabase/schema.sql` from this folder, copy **all** of it, paste it in, and click **Run**. You should see "Success".
4. Left menu → **Project Settings** → **API** (sometimes called **Data API** / **API Keys**). Copy two things:
   - **Project URL** (looks like `https://abcd1234.supabase.co`)
   - **anon public** key (a long text starting with `eyJ…`; newer projects may call it the **publishable** key)
5. Back on GitHub, open `config.js` → click the ✏️ pencil → paste them between the quotes:
   ```js
   supabaseUrl: 'https://abcd1234.supabase.co',
   supabaseAnonKey: 'eyJhbGciOi...',
   ```
   Then **Commit changes**. The anon key is *meant* to be public. Your data is protected by the rules in `schema.sql`.
6. In Supabase: **Authentication** → **URL Configuration** → set **Site URL** to your GitHub Pages link from Step 2. This makes the confirm-email and reset-password links point to your site.
7. Optional, for easier testing: **Authentication** → **Sign In / Providers** → **Email** → turn **off** "Confirm email". Otherwise every new user must click a link in their email first. Supabase's built-in email only sends a few emails per hour on the free plan.

## Step 4 — Turn on the AI (free)

Google requires you to be **18 or older** to get an API key. If you're under 18, ask a parent or guardian to do this step. You can also skip it: set `aiEnabled: false` in `config.js`, and everything except the AI features still works.

1. Go to **aistudio.google.com/apikey** → **Create API key** → copy it.
2. In Supabase: left menu → **Edge Functions** → **Deploy a new function** → **Via Editor**.
3. Name it exactly `ai`. Delete the sample code, paste in everything from `supabase/functions/ai/index.ts`, and click **Deploy**.
4. **Edge Functions** → **Secrets** (or **Manage secrets**) → add:
   - Name `GEMINI_API_KEY`, value = the key you copied.
5. Done. Every user gets up to 40 AI requests a day (change it with a secret named `AI_DAILY_LIMIT`).
   - If the AI says a model isn't found, check the current free "Flash" model name in Google AI Studio and add a secret `GEMINI_MODEL` with that name.
   - Later, if you want Claude to power the AI instead, add a secret `ANTHROPIC_API_KEY`. That one is paid; the function uses it automatically when it's set.

## Step 5 — Make yourself the developer

1. Open your website and **Create account**, then finish the setup (rules, username and so on).
2. In Supabase: **Authentication** → **Users** → copy your **User UID**.
3. **SQL Editor** → **New query** → paste this (with your UID) → **Run**:
   ```sql
   insert into public.app_config(key, value) values ('owner', 'PASTE-YOUR-USER-UID-HERE')
     on conflict (key) do update set value = excluded.value;
   ```
4. Reload your site. You get the **DEVELOPER** title, your posts are featured to everyone, and you get the moderation queue in Settings.

## Step 6 — Put it on your phone like an app

- **iPhone (Safari):** open your link → Share button → **Add to Home Screen**.
- **Android (Chrome):** open your link → ⋮ menu → **Install app** / **Add to Home screen**.

It opens full-screen with the MOGGED icon, like a real app.

---

## Good to know

- **Free-tier limits.** Supabase free gives about 500 MB of database and 1 GB of file storage. That's plenty to start, but videos use space fast (each short is up to 32 MB). Free Supabase projects **pause after 7 days with no activity**. If that happens, open the Supabase dashboard and click **Restore**.
- **Privacy.**
  - Private data (analyses, check-ins, habits, plans) can only be read by its owner, enforced by the database.
  - Messages are end-to-end encrypted.
  - Photos and videos are stored at random, unguessable links. Anyone who has a link can open it, so never post your check-in links publicly.
- **Separate from the claude.ai version.** This is a new database, so accounts and posts from the claude.ai version don't carry over.
- **Updating later.** Edit a file on GitHub (pencil icon) or upload a new version. The site updates within a minute or two.

## Troubleshooting

| Problem | Fix |
|---|---|
| Site says it isn't connected to its database | `config.js` is empty or has a typo. Re-check Step 3.5 |
| "Wrong email or password" right after signing up | Confirm your email first (check spam), or turn off "Confirm email" (Step 3.7) |
| Uploads fail | Re-run `schema.sql`. It creates the `media` storage bucket |
| AI says it isn't set up | Check the function is named exactly `ai` and the `GEMINI_API_KEY` secret is saved |
| Nothing updates live | Re-run `schema.sql`. It turns on live updates for the `docs` table |
