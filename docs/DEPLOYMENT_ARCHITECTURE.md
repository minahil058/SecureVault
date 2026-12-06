# SecureVault — Deployment Architecture (Vercel + Render + MongoDB Atlas)

**Status:** Application code, local backend tests, frontend lint, and frontend build pass. Deployment is **not verified**. No deployment was performed as part of this work.

**Authoritative sources:** `README.md`, `docs/PROJECT_REPORT.md`, and `render.yaml`. If this document disagrees with those files, they win.

---

## 1. Target architecture

```text
Browser (React SPA on Vercel)
   │  HTTPS, Axios withCredentials
   │  HttpOnly session cookie + HttpOnly CSRF binding cookie
   │  X-CSRF-Token on POST/PUT/PATCH/DELETE
   ▼
Render Web Service (Express API)
   ├── Helmet, exact-origin CORS, cookie parser, JSON limit
   ├── CSRF/Origin guard for unsafe /api requests
   ├── /api/health, /api/csrf, /api/auth, /api/files, /api/encryption-lab
   ├── MongoDB Atlas (users + file metadata)
   └── Render Persistent Disk
         mount: /var/data
         STORAGE_DIR: /var/data/storage
         contents: <uuid>.enc ciphertext only
```

- MongoDB Atlas is external. No database process or database files live on the Render disk.
- The private storage directory is never exposed with `express.static`.

---

## 2. Vercel frontend configuration

| Setting | Value |
| --- | --- |
| Root directory | `frontend` |
| Framework preset | Vite |
| Build command | `npm run build` |
| Output directory | `dist` |
| Install command | `npm install` (or Vercel default) |

Environment variable names for Vercel:

| Variable | Notes |
| --- | --- |
| `VITE_API_BASE_URL` | Full Render API URL including `/api`, for example `https://<your-render-service>.onrender.com/api` |

Rules:

- Only `VITE_`-prefixed variables are embedded in the browser bundle.
- Never put `MONGO_URI`, `JWT_SECRET`, `FILE_ENCRYPTION_KEY`, or cookie/CSRF secrets in Vercel.
- `NODE_ENV` is not required in Vercel for this app; the Vite build already produces a production bundle.
- Vercel handles SPA fallback routing for React Router.

---

## 3. Render backend configuration

| Setting | Value |
| --- | --- |
| Service type | Web Service (Node) |
| Root directory | `backend` |
| Build command | `npm ci` |
| Start command | `npm start` |
| Health check path | `/api/health` |
| Persistent disk mount path | `/var/data` |
| `STORAGE_DIR` | `/var/data/storage` |

`render.yaml` at the repository root is a Blueprint example for this setup. Render Persistent Disks require a paid instance type.

### Storage behavior

- `STORAGE_DIR` may be relative (local development, default `./storage`) or absolute (Render).
- Absolute paths are used unchanged.
- Relative paths resolve from the backend root.
- The API creates the storage directory recursively at startup.
- Upload, download, and delete all resolve through the same configured directory.
- Encrypted payloads are `<uuid>.enc` files. MongoDB stores metadata plus IV/auth-tag values.
- The directory is never mounted with `express.static`.

### Important startup-validation note

The server does **not** currently fail fast for every secret:

- `MONGO_URI` is optional at startup. The server warns and continues; database-backed features fail at runtime if MongoDB is unavailable.
- `FILE_ENCRYPTION_KEY` is validated when first used by file/lab encryption, not at process startup.
- `JWT_SECRET` is checked when a JWT is signed or verified (minimum 16 characters), not at process startup.

Fail-fast startup validation remains a recommended hardening item.

---

## 4. Environment variable names

### Backend (Render)

| Variable | Required | Notes |
| --- | --- | --- |
| `NODE_ENV` | Yes | `production` |
| `PORT` | No | Render supplies the listening port; app default is `5000` |
| `CORS_ORIGIN` | Yes | Exact deployed frontend origin, no wildcard, no trailing slash |
| `MONGO_URI` | Yes | MongoDB Atlas connection string |
| `JWT_SECRET` | Yes | Strong random secret, minimum 16 characters |
| `JWT_EXPIRES_IN` | No | Example `7d` |
| `COOKIE_NAME` | No | Default `sv_token` |
| `COOKIE_SAMESITE` | Production | `none` for cross-site Vercel to Render cookies |
| `CSRF_COOKIE_NAME` | No | Default `sv_csrf` |
| `CSRF_TOKEN_TTL_SECONDS` | No | Default `3600`; capped at 24 hours |
| `FILE_ENCRYPTION_KEY` | Yes | Exactly 64 hexadecimal characters (32 bytes) |
| `MAX_FILE_SIZE_MB` | No | Default `10` |
| `STORAGE_DIR` | Yes on Render | `/var/data/storage` |

### Frontend (Vercel)

| Variable | Required | Notes |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Yes | Render API URL including `/api` |

Only names and example paths are documented here. Never commit or print secret values.

---

## 5. Cross-origin cookies and CSRF

1. The frontend calls the Render API directly through `VITE_API_BASE_URL`.
2. `CORS_ORIGIN` must exactly match the deployed Vercel production origin. Preview deployment URLs are different origins and must be allowed deliberately or tested against production.
3. Production cookies are `Secure`, `HttpOnly`, and default to `SameSite=None`, which is required for cross-site Vercel to Render requests. HTTPS is mandatory.
4. CORS enables credentials and allows the `X-CSRF-Token` header.
5. The Axios client fetches `GET /api/csrf/token` with credentials, caches the token in memory, attaches it only to unsafe methods, and retries once after a CSRF-specific `403`.
6. The signed token is bound to an HttpOnly browser-binding cookie and, when signed in, to the authenticated user ID.
7. Unsafe methods require both an exact `Origin` and a valid token. Safe `GET`/`HEAD`/`OPTIONS` requests and CORS preflight are unaffected.
8. The JWT, session cookie, CSRF secrets, and CSRF binding cookie are never exposed to JavaScript.

Basic per-IP rate limiting is enabled for registration (5 per 15 minutes) and login (10 per 15 minutes). Uploads are not rate limited, and the default in-memory limiter is not shared across multiple server instances.

---

## 6. Manual dashboard steps still required

1. **Render:** create or apply the Blueprint for a Node web service with root directory `backend`.
2. **Render:** add a Persistent Disk with mount path `/var/data` on a paid plan.
3. **Render:** set `STORAGE_DIR=/var/data/storage`.
4. **Render:** set `MONGO_URI`, `JWT_SECRET`, and `FILE_ENCRYPTION_KEY`.
5. **Render:** set `CORS_ORIGIN` to the exact Vercel production origin.
6. **Render:** confirm production cookie settings (`NODE_ENV=production`, `COOKIE_SAMESITE=none`, optional `CSRF_COOKIE_NAME` and `CSRF_TOKEN_TTL_SECONDS`).
7. **MongoDB Atlas:** allow the Render service to connect through the network access list and verify the connection.
8. **Vercel:** set root directory `frontend`, build command `npm run build`, output directory `dist`, and `VITE_API_BASE_URL` ending in `/api`.
9. **Redeploy** so Vite embeds the current API URL.
10. **Verify in a browser:** login, upload, restart/redeploy Render, download the same file, logout, delete, and confirm a wrong-origin CSRF request is rejected.

Until steps 1–10 are completed and observed, the deployment must be treated as unverified rather than production-ready.

---

## 7. Validation status

### Backend

```text
tests 36
suites 7
pass 36
fail 0
cancelled 0
skipped 0
duration_ms 18215.1289
```

Coverage includes signed CSRF utility/API behavior, exact-origin rejection, file encryption and integrity, ownership enforcement, encryption-lab behavior, and absolute/relative `STORAGE_DIR` handling.

Database-backed tests connected to the configured MongoDB instance. They skip when `MONGO_URI` is absent.

### Frontend

- `npm run lint` — passed with no reported errors.
- `npm run build` — passed with Vite 8.4.1; 1669 modules transformed.
- Current artifact: `dist/assets/index-Bjqo72TT.js` (405.53 kB, 124.25 kB gzip), `dist/assets/index-DIZDG7cz.css` (19.03 kB, 4.40 kB gzip).

### Not verified

- Real Render Persistent Disk survival across a service restart or redeploy.
- Real Vercel to Render cross-origin cookie and CSRF flow in a browser.
- MongoDB Atlas connectivity from the deployed Render service.
- Load, stress, or penetration testing.
- Automated frontend unit or end-to-end browser tests.

---

## 8. Deployment checklist

- [ ] Render service root directory is `backend`.
- [ ] Render Persistent Disk is attached at `/var/data`.
- [ ] `STORAGE_DIR=/var/data/storage`.
- [ ] `MONGO_URI`, `JWT_SECRET`, and `FILE_ENCRYPTION_KEY` are set in the Render dashboard.
- [ ] `CORS_ORIGIN` is the exact Vercel production origin.
- [ ] `NODE_ENV=production` and `COOKIE_SAMESITE=none`.
- [ ] MongoDB Atlas network access allows Render.
- [ ] Vercel root directory is `frontend`, output directory is `dist`.
- [ ] `VITE_API_BASE_URL` ends in `/api`.
- [ ] Backend tests, frontend lint, and frontend build pass after any change.
- [ ] File survives a Render restart/redeploy.
- [ ] Login, upload, download, logout, and delete work from the deployed frontend.
- [ ] Wrong-origin unsafe requests are rejected with a CSRF error.
