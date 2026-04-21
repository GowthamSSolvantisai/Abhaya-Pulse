# Deploy AbhayaPulse for your organization

This guide gets **Next.js (web)** + **NestJS (api)** + **PostgreSQL** online so teammates can sign in.

**Order:** GitHub → Database → API → Migrations → Frontend (Vercel) → CORS & testing.

---

## What you will have at the end

| Service        | Where (example)        | Purpose        |
|----------------|------------------------|----------------|
| Source code    | GitHub                 | Collaboration  |
| PostgreSQL     | Neon / Supabase / GCP  | Data           |
| API            | Railway / Render / GCP | REST + auth    |
| Web app        | Vercel                 | UI for users   |

---

## Step 1 — Push the code to GitHub

1. Create a **new repository** (private recommended) under your org: e.g. `abhayapulse`.
2. On your machine:

```bash
cd "/path/to/AbhayaPulse"

git init
git add .
git commit -m "Initial commit"

git remote add origin https://github.com/YOUR_ORG/abhayapulse.git
git branch -M main
git push -u origin main
```

3. Invite org members: repo **Settings → Collaborators** (or org **Teams**).

You’ll connect **Vercel** and your **API host** to this repo in later steps.

---

## Step 2 — Create a production PostgreSQL database

Pick **one** managed Postgres (all work with Prisma):

| Provider   | Notes                                      |
|------------|--------------------------------------------|
| **[Neon](https://neon.tech)**              | Fast setup, free tier, good for production |
| **[Supabase](https://supabase.com)**       | Postgres + extras                          |
| **Google Cloud SQL**                       | More ops, good for enterprise policies     |

1. Create a **database** and a **user** with a strong password.
2. Copy the **connection string**. It should look like:

```text
postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public
```

3. **Save it** as `DATABASE_URL` — you’ll use it for the API and for migrations (Step 4).

**Security:** Never commit this URL to git. Only paste it in hosting dashboards or CI secrets.

---

## Step 3 — Deploy the API (NestJS)

The API must be reachable on **HTTPS** with a stable URL (e.g. `https://api.yourcompany.com` or `https://xxx.up.railway.app`).

### Option A — Railway (simplest for teams)

1. Sign up at [railway.app](https://railway.app) with GitHub.
2. **New project → Deploy from GitHub** → select `abhayapulse`.
3. Add a **PostgreSQL** plugin *or* use the external DB from Step 2 (set `DATABASE_URL` in Variables).
4. Create a **new service** from the same repo with these settings:
   - **Root directory / Dockerfile:** use **Dockerfile** path: `docker/Dockerfile.api` and build context **repository root** (Railway: set Dockerfile path + root).
   - Or use **Nixpacks** / Node if you prefer; Dockerfile is already in `docker/Dockerfile.api`.

5. **Variables** (Production) — minimum:

| Name | Example / notes |
|------|------------------|
| `DATABASE_URL` | From Step 2 |
| `JWT_SECRET` | Long random string (generate with `openssl rand -hex 32`) |
| `JWT_REFRESH_SECRET` | Another long random string |
| `JWT_EXPIRATION` | `15m` |
| `JWT_REFRESH_EXPIRATION` | `7d` |
| `API_PORT` | `3001` (or the port your platform sets; use `PORT` if the host injects it — see note below) |
| `API_PREFIX` | `api/v1` |
| `NODE_ENV` | `production` |
| `CORS_ORIGINS` | Your **Vercel URL** from Step 6, e.g. `https://your-app.vercel.app` (comma-separated if multiple) |

6. **Public networking:** generate a public URL or attach a custom domain.
7. Confirm the API responds: open `https://YOUR-API-HOST/docs` (Swagger).

**Port note:** Some platforms set `PORT`. If the container fails to listen, check Railway docs — you may need to map `PORT` → `API_PORT` in the Dockerfile `CMD` or in `main.ts`. Default in this repo is `API_PORT=3001`.

### Option B — Google Cloud Run

**Full step-by-step (Cloud SQL + Artifact Registry + Cloud Run + secrets):**  
see **[docs/GOOGLE_CLOUD.md](./docs/GOOGLE_CLOUD.md)**.

Short version:

1. Enable **Artifact Registry**, **Cloud Run**, **Cloud SQL** (Postgres).
2. Build and push the API image from **repo root**:

```bash
gcloud builds submit . --config docker/cloudbuild.api.yaml --substitutions=_IMAGE=REGION-docker.pkg.dev/PROJECT/REPO/api:latest
```

3. Deploy to Cloud Run with **Cloud SQL** attached and env/secrets as in the doc.
4. Use **Secret Manager** for `JWT_SECRET` and `DATABASE_URL` in production.

---

## Step 4 — Create tables in production (required)

The API needs the Prisma schema applied to your production database.

### If your repo has `packages/database/prisma/migrations/` (recommended long-term)

```bash
cd "/path/to/AbhayaPulse"
export DATABASE_URL="postgresql://..."   # production only in this shell

pnpm install
pnpm db:generate
pnpm --filter @abhayapulse/database exec prisma migrate deploy
```

### If there are no migration files yet (first production deploy)

Apply the schema **once** to production:

```bash
export DATABASE_URL="postgresql://..."
pnpm install
pnpm db:generate
pnpm --filter @abhayapulse/database exec prisma db push
```

**Better for ongoing releases:** from a dev database, create an initial migration and commit it:

```bash
pnpm --filter @abhayapulse/database exec prisma migrate dev --name init
```

Then use `prisma migrate deploy` in CI/production instead of `db push`.

### Optional — seed demo users

```bash
export DATABASE_URL="postgresql://..."
pnpm db:seed
```

---

## Step 5 — Deploy the frontend on Vercel

1. Go to [vercel.com](https://vercel.com) → **Sign up with GitHub**.
2. **Add New → Project** → Import `YOUR_ORG/abhayapulse`.
3. **Configure:**
   - **Framework Preset:** Next.js  
   - **Root Directory:** `apps/web`  
   - Install/build commands are set in `apps/web/vercel.json` (runs `pnpm` from monorepo root).

4. **Environment variables** (Production):

| Name | Value |
|------|--------|
| `NEXT_PUBLIC_API_URL` | `https://YOUR-API-HOST/api/v1` (no trailing slash issues — match your API) |
| `NEXT_PUBLIC_APP_URL` | `https://YOUR-APP.vercel.app` (or custom domain) |

5. **Deploy**. When it finishes, open the Vercel URL and try **Login**.

6. (Optional) **Domains:** Project → **Settings → Domains** → add `app.yourcompany.com`.

---

## Step 6 — CORS and final checks

1. In the API env, set **`CORS_ORIGINS`** to your exact Vercel URL(s), e.g.  
   `https://your-app.vercel.app,https://app.yourcompany.com`
2. Redeploy the API if you change CORS.
3. Test:
   - Open the web app → login.
   - Browser **Network** tab: API calls go to `NEXT_PUBLIC_API_URL` and return **200**, not CORS errors.

---

## Step 7 — Share with the org

1. Send everyone the **Vercel URL** (or custom domain).
2. Share **one** admin account or use **Forgot password** if you configured email (optional).
3. For new environments (staging), duplicate the project on Vercel + a second API service + a separate database.

---

## Troubleshooting

| Problem | What to check |
|---------|----------------|
| CORS error | `CORS_ORIGINS` must include the exact browser origin (scheme + host, no path). |
| 401 on API | Token / `JWT_SECRET` mismatch between deploys; users may need to log in again. |
| DB connection failed | `DATABASE_URL`, firewall, Cloud SQL “authorized networks” or connector. |
| Empty DB | Run Step 4 `prisma migrate deploy`; optionally `pnpm db:seed`. |
| Vercel build fails | Node **20+**, `pnpm` 9 — Vercel can use **Corepack** or set **Install Command** to match `vercel.json`. |

---

## Environment summary (copy checklist)

**API (Railway / Cloud Run / etc.)**

- [ ] `DATABASE_URL`
- [ ] `JWT_SECRET`, `JWT_REFRESH_SECRET`
- [ ] `JWT_EXPIRATION`, `JWT_REFRESH_EXPIRATION`
- [ ] `API_PREFIX=api/v1`
- [ ] `CORS_ORIGINS` = Vercel URL(s)
- [ ] `NODE_ENV=production`

**Vercel (web)**

- [ ] `NEXT_PUBLIC_API_URL=https://.../api/v1`
- [ ] `NEXT_PUBLIC_APP_URL=https://...`

---

## Next improvements

- **GitHub Actions:** run `prisma migrate deploy` and tests on merge to `main`.
- **Google Cloud:** move API + Cloud SQL under org policy; use **Secret Manager**.
- **Custom domains + TLS:** Vercel and Cloud Run both support managed HTTPS.
