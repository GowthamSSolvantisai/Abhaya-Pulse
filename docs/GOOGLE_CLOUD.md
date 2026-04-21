# Deploy the API on Google Cloud (Cloud Run + Cloud SQL)

Use this after your code is on **GitHub**. This guide runs the **NestJS API** on **Cloud Run** with **Cloud SQL for PostgreSQL**.

**You will need:** a GCP project with **billing enabled**, and `gcloud` CLI installed (`brew install --cask google-cloud-sdk`).

---

## Finish API + frontend (you completed **§6 API image build**)

Do these **in order**. Skip steps you already finished (e.g. Cloud SQL + secrets from §2–4).

| Step | What | Doc section |
|------|------|-------------|
| A | Cloud SQL instance + DB + user + **`CLOUDSQL_CONNECTION`** | §2 |
| B | **`DATABASE_URL`** (socket format) + JWT secrets in **Secret Manager**; IAM for `secretAccessor` on **Cloud Run runtime SA** (`…-compute@developer…`) | §3–4 |
| C | **`gcloud run deploy abhayapulse-api`** with `--set-secrets`, `--add-cloudsql-instances`, **`CORS_ORIGINS`** (start with `http://localhost:3000` if web URL unknown) | §7 |
| D | **`prisma db push`** (or migrate) against prod DB | §8 |
| E | Copy **API URL** → `https://…run.app/api/v1` | §7 |
| F | **Build web image** with `NEXT_PUBLIC_API_URL` = that API base + **deploy `abhayapulse-web`** | §9 |
| G | **`gcloud run services update abhayapulse-api`** → `CORS_ORIGINS` includes your **web** `https://…run.app` | §9.3 |

**One-liner reminders:**

```bash
# Always set these in your shell when working
export REGION="us-central1"   # your region
export REPO="abhayapulse"
export PROJECT_ID="$(gcloud config get-value project)"
export IMAGE="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO}/api:latest"
export IMAGE_WEB="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO}/web:latest"
```

---

## 0. One-time: install CLI and login

```bash
gcloud auth login
gcloud auth application-default login
```

Pick your project (or create one in [Google Cloud Console](https://console.cloud.google.com)):

```bash
export PROJECT_ID="your-project-id"
export REGION="us-central1"   # or asia-south1, europe-west1, etc.
gcloud config set project $PROJECT_ID
```

---

## 1. Enable APIs

```bash
gcloud services enable \
  run.googleapis.com \
  sqladmin.googleapis.com \
  artifactregistry.googleapis.com \
  cloudbuild.googleapis.com \
  secretmanager.googleapis.com
```

---

## 2. Create Cloud SQL (PostgreSQL)

```bash
export INSTANCE_NAME="abhayapulse-db"
export DB_NAME="abhayapulse"
export DB_USER="abhaya"
# Choose a strong password; store it in Secret Manager later
export DB_PASS="REPLACE_WITH_STRONG_PASSWORD"

gcloud sql instances create $INSTANCE_NAME \
  --database-version=POSTGRES_15 \
  --tier=db-f1-micro \
  --region=$REGION \
  --root-password="$DB_PASS"
```

Create the database (not only the default `postgres`):

```bash
gcloud sql databases create $DB_NAME --instance=$INSTANCE_NAME
```

Create a **non-root** user for the app (recommended):

```bash
gcloud sql users create $DB_USER \
  --instance=$INSTANCE_NAME \
  --password="$DB_PASS"
```

**Connection name** (you need it for Cloud Run):

```bash
gcloud sql instances describe $INSTANCE_NAME --format='value(connectionName)'
```

It looks like: `PROJECT_ID:REGION:INSTANCE_NAME`. Save it as `CLOUDSQL_CONNECTION`.

---

## 3. `DATABASE_URL` for Cloud Run + Cloud SQL

Cloud Run connects to Cloud SQL via the **Unix socket** that Google mounts. Use this format for **Prisma**:

```text
postgresql://DB_USER:DB_PASS@localhost/DB_NAME?host=/cloudsql/CLOUDSQL_CONNECTION
```

Example:

```text
postgresql://abhaya:YOUR_PASS@localhost/abhayapulse?host=/cloudsql/my-project:us-central1:abhayapulse-db
```

**Note:** Special characters in the password must be **URL-encoded** (e.g. `@` → `%40`).

Put this in **Secret Manager** (next step), not in plain text in the repo.

---

## 4. Store secrets (recommended)

```bash
# JWT secrets — generate random values
openssl rand -hex 32   # use for JWT_SECRET
openssl rand -hex 32   # use for JWT_REFRESH_SECRET

echo -n 'postgresql://...' | gcloud secrets create abhayapulse-database-url --data-file=-
echo -n 'your-jwt-secret' | gcloud secrets create abhayapulse-jwt-secret --data-file=-
echo -n 'your-refresh-secret' | gcloud secrets create abhayapulse-jwt-refresh-secret --data-file=-

# Cloud Run’s default service account must access every secret you mount (same member for each):
export PROJECT_ID="$(gcloud config get-value project)"
export PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"
export RUNTIME_SA="${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"

for s in abhayapulse-database-url abhayapulse-jwt-secret abhayapulse-jwt-refresh-secret; do
  gcloud secrets add-iam-policy-binding "$s" \
    --member="serviceAccount:${RUNTIME_SA}" \
    --role="roles/secretmanager.secretAccessor"
done
```

---

## 5. Artifact Registry (Docker images)

```bash
export REPO="abhayapulse"
gcloud artifacts repositories create $REPO \
  --repository-format=docker \
  --location=$REGION \
  --description="AbhayaPulse images"

gcloud auth configure-docker ${REGION}-docker.pkg.dev
```

---

## 6. Build and push the API image

From your **machine**, in the **repo root** (where `docker/Dockerfile.api` lives).

Set **`PROJECT_ID`** correctly (hyphenated IDs must use a variable — do **not** write `$abhaya-pulse`):

```bash
export PROJECT_ID="$(gcloud config get-value project)"
export IMAGE="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO}/api:latest"
echo "$IMAGE"
```

Many `gcloud` versions **do not** support `--file` for `gcloud builds submit`. Use the included **Cloud Build** config instead (runs `docker build -f docker/Dockerfile.api`):

```bash
gcloud builds submit . \
  --config docker/cloudbuild.api.yaml \
  --substitutions=_IMAGE="$IMAGE"
```

If the build fails, test Docker locally:

```bash
docker build -f docker/Dockerfile.api -t test-api .
```

### Build error: `403` / `storage.objects.get` / `compute@developer.gserviceaccount.com`

Cloud Build uploads your source to a bucket like `gs://PROJECT_ID_cloudbuild/`. The **Cloud Build** and/or **default Compute** service accounts must be able to read that object.

**1. Enable APIs (if not already):**

```bash
gcloud services enable cloudbuild.googleapis.com storage.googleapis.com
```

**2. Grant the Cloud Build service account Storage access** (replace `PROJECT_ID`):

```bash
export PROJECT_ID="$(gcloud config get-value project)"
export PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:${PROJECT_NUMBER}@cloudbuild.gserviceaccount.com" \
  --role="roles/storage.objectAdmin"
```

**3. If the error names `-compute@developer.gserviceaccount.com`** (common), Cloud Build’s source step is using the **default Compute Engine** service account — granting **only** `@cloudbuild.gserviceaccount.com` is not enough. Grant that account Storage access:

```bash
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
  --role="roles/storage.objectViewer"
```

If it still fails, try `roles/storage.objectAdmin` on the project, or bind the same member on the bucket `gs://${PROJECT_ID}_cloudbuild`:

```bash
gcloud storage buckets add-iam-policy-binding "gs://${PROJECT_ID}_cloudbuild" \
  --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
  --role="roles/storage.objectViewer"
```

Wait **2–5 minutes** for IAM, then run `gcloud builds submit` again.

**4. Org policy:** If you use a Google Workspace org, an admin may need to allow **“Default Service Account”** or **Cloud Build** for the project. Ask in GCP Support / admin if IAM changes do nothing.

### Build error: `uploadArtifacts` / `artifactregistry.repositories.uploadArtifacts` denied

The Docker build succeeded, but **push** to Artifact Registry failed. Cloud Build’s service account needs permission to upload images. Grant **Artifact Registry Writer** at the project level (covers all repos in the project):

```bash
export PROJECT_ID="$(gcloud config get-value project)"
export PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:${PROJECT_NUMBER}@cloudbuild.gserviceaccount.com" \
  --role="roles/artifactregistry.writer"

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
  --role="roles/artifactregistry.writer"
```

The **Compute Engine default** account is included because Cloud Build sometimes runs steps under that identity; the build details page shows which **service account** was used.

Confirm the repository exists in the same **region** as your image (e.g. `us-central1`):

```bash
gcloud artifacts repositories describe "$REPO" --location="$REGION"
```

If that command fails, create the repository (§5). Wait **1–2 minutes** for IAM, then run `gcloud builds submit` again.

---

## 7. Deploy Cloud Run

**You do not need Vercel.** Host the web app on **Cloud Run** too (§9). Set **`CORS_ORIGINS`** to every browser origin that will call the API (comma-separated, **no spaces**):

| Situation | Example `CORS_ORIGINS` |
|-----------|-------------------------|
| **API + web both on Cloud Run (recommended path)** | Deploy the API first with a temporary value, then after §9.2 copy the **web** `https://…run.app` URL and run §9.3 so CORS includes that origin (optionally keep `http://localhost:3000` if you still use `pnpm dev` locally). |
| Only testing the API (curl, Postman, Swagger `/docs`) | CORS is often irrelevant; any placeholder is fine until browsers hit the API. |
| Local Next.js (`pnpm dev`) against **prod** API | Include `http://localhost:3000`. |
| Custom domain for the web app | Add `https://app.yourdomain.com` (see §9.5). |

Set **`CLOUDSQL_CONNECTION`** to your real **Cloud SQL connection name** (not the literal text `PROJECT_ID:REGION:INSTANCE_NAME`). It must match the instance you created in **Create Cloud SQL** above, e.g. `abhaya-pulse:us-central1:abhayapulse-db`. Resolve it with:

```bash
export INSTANCE_NAME="abhayapulse-db"
export CLOUDSQL_CONNECTION="$(gcloud sql instances describe "$INSTANCE_NAME" --format='value(connectionName)')"
echo "$CLOUDSQL_CONNECTION"
```

Use the same **`INSTANCE_NAME`** you used when creating the instance (default in this doc: `abhayapulse-db`). Do not paste section symbols into the shell.

For the first API deploy, `CORS_ORIGINS` can be `http://localhost:3000` only; add your Cloud Run web URL in §9.3 after the web app exists.

```bash
export CORS_ORIGINS="http://localhost:3000"

gcloud run deploy abhayapulse-api \
  --image $IMAGE \
  --region $REGION \
  --platform managed \
  --allow-unauthenticated \
  --port 8080 \
  --set-env-vars "NODE_ENV=production,API_PREFIX=api/v1,JWT_EXPIRATION=15m,JWT_REFRESH_EXPIRATION=7d,CORS_ORIGINS=${CORS_ORIGINS}" \
  --set-secrets "DATABASE_URL=abhayapulse-database-url:latest,JWT_SECRET=abhayapulse-jwt-secret:latest,JWT_REFRESH_SECRET=abhayapulse-jwt-refresh-secret:latest" \
  --add-cloudsql-instances "${CLOUDSQL_CONNECTION}"
```

**Port:** Cloud Run sets `PORT` (often `8080`). The API already reads `PORT` in `main.ts`. The `--port 8080` flag tells Cloud Run which port your container listens on.

If you prefer **plain env vars** for a first test (not for production):

```bash
# Example only — prefer secrets for DATABASE_URL and JWT
gcloud run deploy abhayapulse-api \
  --image $IMAGE \
  --region $REGION \
  --set-env-vars "DATABASE_URL=...,JWT_SECRET=...,..." \
  --add-cloudsql-instances "${CLOUDSQL_CONNECTION}"
```

Copy the **Service URL** from the output, e.g. `https://abhayapulse-api-xxxxx-uc.a.run.app`.

Your API base for the frontend is:

```text
https://YOUR-SERVICE-URL.run.app/api/v1
```

Swagger: `https://YOUR-SERVICE-URL.run.app/docs`

**Next (frontend on Google Cloud):** build and deploy the web app on Cloud Run (**§9**), then update **`CORS_ORIGINS`** on the API so it includes your **`https://…run.app`** web origin (**§9.3**). You never need Vercel for that path.

### Cloud SQL attachment must match `DATABASE_URL`

Cloud Run only needs the **one** instance whose connection name appears in your **`DATABASE_URL`** as `?host=/cloudsql/PROJECT:REGION:INSTANCE` (see §3). If **`--add-cloudsql-instances`** was run with different values over time, the revision can list **multiple** instances (e.g. a typo like `abhayapulse:…` vs the real project `abhaya-pulse:…`). Extra attachments are unnecessary and can confuse debugging.

**1. Expected connection name** (from your instance; `INSTANCE_NAME` must match what you used in **Create Cloud SQL**):

```bash
export INSTANCE_NAME="abhayapulse-db"
gcloud sql instances describe "$INSTANCE_NAME" --format='value(connectionName)'
```

**2. Connection name inside the secret** (must match §1 exactly):

```bash
gcloud secrets versions access latest --secret=abhayapulse-database-url
```

In that URL, the segment after `/cloudsql/` must equal the output of step 1 (same `PROJECT_ID:REGION:INSTANCE_NAME`).

**3. Fix Cloud Run** so only that instance is attached (replaces the whole list):

```bash
export REGION="us-central1"
export CLOUDSQL_CONNECTION="$(gcloud sql instances describe "$INSTANCE_NAME" --format='value(connectionName)')"

gcloud run services update abhayapulse-api --region "$REGION" \
  --set-cloudsql-instances "${CLOUDSQL_CONNECTION}"
```

Use **`--set-cloudsql-instances`** (not another **`--add-cloudsql-instances`**) so old typos are removed.

### Cloud Run must be allowed to connect to Cloud SQL (IAM)

The **runtime** service account (default: **`PROJECT_NUMBER-compute@developer.gserviceaccount.com`**) needs **`roles/cloudsql.client`** so the Cloud SQL Auth Proxy inside the container can reach the instance. Without it, Prisma may log **`403`**, **`NOT_AUTHORIZED`**, or **`cloudsql.instances.get`**, and the revision fails health checks.

```bash
export PROJECT_ID="$(gcloud config get-value project)"
export PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
  --role="roles/cloudsql.client"
```

If you use a **custom** Cloud Run service account, grant **`roles/cloudsql.client`** to that account instead.

---

## 8. Apply the database schema (migrations)

Run **once** against the same database Cloud Run uses.

**Option A — Cloud Shell + Cloud SQL Auth Proxy**

1. Open [Cloud Shell](https://shell.cloud.google.com).
2. Start the proxy and set `DATABASE_URL` to the **public IP** connection string (from Cloud SQL instance details), then:

```bash
# From your laptop with proxy, or use Cloud SQL Studio for simple cases
pnpm install
pnpm db:generate
pnpm --filter @abhayapulse/database exec prisma db push
# or: prisma migrate deploy — if you have migrations committed
```

**Option B — Local with proxy**

```bash
cloud-sql-proxy PROJECT_ID:REGION:INSTANCE_NAME
# In another terminal, DATABASE_URL=postgresql://USER:PASS@127.0.0.1:5432/DB_NAME
pnpm --filter @abhayapulse/database exec prisma db push
```

Enable **Public IP** on the Cloud SQL instance temporarily if you use TCP from your laptop (lock down authorized networks to your IP).

---

## 9. Host the frontend on Cloud Run (no Vercel)

Deploy the **API first** and note its URL, e.g. `https://abhayapulse-api-xxxxx-uc.a.run.app`. The web app needs that URL **when the Docker image is built** (`NEXT_PUBLIC_API_URL`).

### 9.1 Build the web image

From the **repo root**:

```bash
export PROJECT_ID="$(gcloud config get-value project)"
export NEXT_PUBLIC_API_URL="https://YOUR-API-SERVICE-URL.run.app/api/v1"
export IMAGE_WEB="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO}/web:latest"

gcloud builds submit . \
  --config docker/cloudbuild.web.yaml \
  --substitutions=_IMAGE="$IMAGE_WEB",_NEXT_PUBLIC_API_URL="$NEXT_PUBLIC_API_URL"
```

### 9.2 Deploy the web service on Cloud Run

```bash
gcloud run deploy abhayapulse-web \
  --image "$IMAGE_WEB" \
  --region "$REGION" \
  --platform managed \
  --allow-unauthenticated \
  --port 8080
```

Cloud Run sets **`PORT=8080`** at runtime; the Next.js standalone server respects it.

Copy the **web** service URL, e.g. `https://abhayapulse-web-xxxxx-uc.a.run.app`.

### 9.3 Point the API CORS at the web app

Update the **API** Cloud Run service so browsers can call the API from your web URL:

```bash
export WEB_URL="https://YOUR-WEB-SERVICE-URL.run.app"

gcloud run services update abhayapulse-api --region "$REGION" \
  --update-env-vars "CORS_ORIGINS=http://localhost:3000,${WEB_URL}"
```

(Adjust service name `abhayapulse-api` if you used a different name.)

### 9.4 Rebuild the web image if the public URL must match exactly

The app mainly uses `NEXT_PUBLIC_API_URL` for API calls. If you later add features that need the canonical site URL, rebuild `docker/cloudbuild.web.yaml` with an extra `--build-arg NEXT_PUBLIC_APP_URL=...` after editing `Dockerfile.web`.

### 9.5 Custom domain (optional)

In **Cloud Console → Cloud Run → your web service → Manage custom domains**, map `app.yourcompany.com` to the web service. Use **HTTPS** (managed certificate). Then rebuild CORS on the API to include `https://app.yourcompany.com`.

---

## 10. Checklist

- [ ] Cloud SQL instance running, DB + user created  
- [ ] `DATABASE_URL` uses `/cloudsql/CONNECTION_NAME` host format  
- [ ] API Cloud Run service has `--add-cloudsql-instances`  
- [ ] `JWT_SECRET` / `JWT_REFRESH_SECRET` set  
- [ ] `prisma db push` or `migrate deploy` ran against prod DB  
- [ ] API deployed; **web image built** with `NEXT_PUBLIC_API_URL=https://…/api/v1`  
- [ ] **Web** deployed on Cloud Run; **`CORS_ORIGINS`** on API includes the **web** `https://…run.app` origin  

---

## Troubleshooting

| Issue | What to try |
|--------|--------------|
| **Cloud Run: Image not found** | The image was never pushed. Run **`gcloud builds submit`** until it **succeeds**, then **`gcloud artifacts docker images list ...`** shows `api`. |
| **`uploadArtifacts` / Artifact Registry denied** | Grant **`roles/artifactregistry.writer`** to **`PROJECT_NUMBER@cloudbuild.gserviceaccount.com`** and **`PROJECT_NUMBER-compute@developer.gserviceaccount.com`** (see §6). |
| **Local `gcloud` log only shows `FailedBuildException`** | Open **Cloud Console → Cloud Build → your build → Step 0** for the real **Docker** error. Audit logs (`status.code: 9`) do not include Docker stderr. |
| 500 / DB errors | Check Cloud Run logs; verify `DATABASE_URL` and Cloud SQL attachment. |
| Prisma can’t connect | Password URL-encoding; socket path exactly `/cloudsql/PROJECT:REGION:INSTANCE`. |
| **Two Cloud SQL instances** on the service | Usually a **bad `CLOUDSQL_CONNECTION` once** (e.g. `abhayapulse` vs `abhaya-pulse`). Align secret §3 with **`gcloud sql instances describe`** and run **`gcloud run services update … --set-cloudsql-instances`** (see §7 “Cloud SQL attachment must match”). |
| **Prisma `P1001` / Cloud SQL `403` / `NOT_AUTHORIZED` / `cloudsql.instances.get`** | Grant **`roles/cloudsql.client`** to the Cloud Run **runtime** service account (often **`…-compute@developer.gserviceaccount.com`**), see §7 “Cloud Run must be allowed to connect to Cloud SQL”. |
| **Deploy failed / port 8080** after **`gcloud run services update` only** | **`services update` does not rebuild the image.** If logs still show **`Role` / `ASSOCIATE`**, rebuild the API image (**§6**) and **`gcloud run deploy --image $IMAGE`** so the fixed container is used. |
| **Invalid cloud sql instance names** / `PROJECT_ID:REGION:INSTANCE_NAME` | You pasted the **placeholder**. Set `CLOUDSQL_CONNECTION` from **`gcloud sql instances describe INSTANCE_NAME --format='value(connectionName)'`** (see §7). |
| **Permission denied on secret** / `secretAccessor` | Cloud Run’s runtime SA (**`PROJECT_NUMBER-compute@developer.gserviceaccount.com`**) needs **`roles/secretmanager.secretAccessor`** on **each** mounted secret (see §4 `for s in …` loop). |
| CORS | `CORS_ORIGINS` must match browser origin (scheme + host, no path). |
| Web app calls wrong API | Rebuild **web** image with correct `--substitutions=_NEXT_PUBLIC_API_URL=...` — it is baked in at build time. |
| Cold start | Normal on free tier; increase min instances if needed (paid). |

Optional **Vercel** path: see **[DEPLOYMENT.md](../DEPLOYMENT.md)**.
