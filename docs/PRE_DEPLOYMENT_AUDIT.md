# SecureVault — Pre-Deployment Audit Report

**Project:** SecureVault — Secure File Storage & Encryption System  
**Location:** `C:\Users\Mano\Desktop\SecureVault`  
**Auditor role:** Senior Full-Stack Engineer / Security Auditor  
**Audit date:** 12/6/2026  
**Action taken:** Initial audit followed by authorized fixes for storage configuration, rate limiting, and CSRF protection. Tests, lint, and build were re-run. **Nothing was deployed.**

> **Status update (post-fix):** The original findings below are retained as an audit trail. B2 and B3 have been implemented and verified by tests. B1 now supports an absolute `STORAGE_DIR` and includes a Render Persistent Disk example, but real disk persistence has not been verified on Render. Startup validation of `MONGO_URI`/`FILE_ENCRYPTION_KEY` remains a recommendation. See `README.md` and `docs/PROJECT_REPORT.md` for the current authoritative state.

---

## A. OVERALL DEPLOYMENT READINESS

**VERDICT: READY FOR DEPLOYMENT TESTING AFTER DASHBOARD SETUP** (not production-verified)

The application is functionally sound and well-structured. The backend suite now passes 36/36 tests, frontend lint passes, and the frontend production build passes. Cryptography (AES-256-GCM), authentication (bcrypt + JWT in HTTP-only cookies), authorization (ownership checks), path safety, and signed CSRF protection are implemented.

Remaining deployment items are configuration/verification, not missing application code:

1. Attach a real persistent disk (or object storage) and confirm file survival across a restart. The code now honors an absolute `STORAGE_DIR` such as `/var/data/storage`.
2. Configure real Render/Vercel origins and secrets, then verify the cross-origin cookie and CSRF flow in a browser.
3. Optional hardening: fail-fast startup validation for `MONGO_URI` and `FILE_ENCRYPTION_KEY`.


---

## B. CRITICAL ISSUES — MUST FIX BEFORE DEPLOYMENT

### B1. Ephemeral local file storage (RESOLVED IN CODE; DEPLOYMENT VERIFICATION PENDING)

**Original finding:** Encrypted files were written to `backend/storage/` (local filesystem) via `env.storageDir` (default `./storage`).

**Current state:** `STORAGE_DIR` now supports absolute paths unchanged and relative paths resolved from the backend root. A single storage helper creates the directory safely, and upload/download/delete all resolve through the same configured root. `render.yaml` documents a Persistent Disk mounted at `/var/data` with `STORAGE_DIR=/var/data/storage`.

**Remaining risk:** On hosts with ephemeral filesystems, files are still lost unless a real persistent volume or object storage is attached. Attaching the Render disk and confirming a file survives a restart is still required. Object storage would require a storage-adapter change.

### B2. Rate limiting / brute-force protection (RESOLVED)

**Original finding:** `/api/auth/register` and `/api/auth/login` had no rate limiting.

**Current state:** `express-rate-limit` is applied to registration (5 attempts per 15 minutes) and login (10 attempts per 15 minutes). Limits are per IP and use the default in-memory store, so they are not shared across multiple server instances; uploads are not rate limited.

### B3. CSRF token protection (RESOLVED IN CODE; DEPLOYMENT VERIFICATION PENDING)

**Original finding:** Authentication relied solely on the HTTP-only `SameSite` cookie.

**Current state:** A global guard protects unsafe `/api` methods with an exact-origin check and an HMAC-signed, expiring token bound to an HttpOnly browser cookie and (for authenticated routes) the user ID. The token is delivered by `GET /api/csrf/token`, required in `X-CSRF-Token`, and refreshed once by the Axios client on CSRF-specific failures. Safe methods and CORS preflight are unaffected.

**Remaining risk:** The deployed Vercel → Render cookie/CSRF flow must still be tested with the real origins and HTTPS. Cross-origin cookies require `SameSite=None` plus `Secure`.

---

## C. MEDIUM AND LOW PRIORITY ISSUES

### Medium

**M1. MongoDB URI not validated at startup**
- `connectDatabase()` logs a warning and returns `false` if `MONGO_URI` is unset; `server.js` continues listening anyway. Auth and file features then fail at runtime with confusing database errors.
- Recommendation: Fail fast at startup if `MONGO_URI` is required, or clearly log that DB-backed features are unavailable.

**M2. Encryption key not validated at startup**
- `FILE_ENCRYPTION_KEY` is validated lazily on first encryption/decryption (`fileCrypto.js` `getFileEncryptionKey`). If missing/invalid, the server starts but returns 500 on any file/lab operation.
- Recommendation: Validate `FILE_ENCRYPTION_KEY` at startup (same strict 64-hex-char check) and refuse to start if invalid.

**M3. JWT expiry default is 7 days**
- `JWT_EXPIRES_IN` defaults to `7d`. A stolen session cookie remains valid for up to 7 days.
- Recommendation: Reduce to a shorter window (e.g., `1d` or `12h`) and consider refresh-token rotation for production.

**M4. No MFA, password reset, or email verification**
- Standard account-recovery flows are absent. A lost password means locked account (no reset path).
- Recommendation: Document as post-MVP; add if required by your security policy.

**M5. Single server-side encryption key (no key rotation / per-user keys)**
- One `FILE_ENCRYPTION_KEY` encrypts all files. Compromise of the key exposes all ciphertext. No rotation path exists (rotating would require re-encrypting all existing files).
- Recommendation: Document key-backup requirement; plan key management for v2.

**M6. MIME type trusted from client; no malware scan**
- `file.mimetype` from the upload request is stored as metadata and served back in `Content-Type` on download. No file-type validation, magic-byte checking, or antivirus scanning.
- Recommendation: Add an allow-list of permitted MIME types/extensions if your use case requires it.

**M7. No security audit logging**
- `/security-logs` renders **sample data only** (`frontend/src/data/previewData.js`). Auth/login, upload, download, and delete events are not persisted to any audit collection.
- Recommendation: Implement a real audit-log collection/API if compliance requires it.

### Low

**L1. Dev-only settings present**
- `vite.config.js` proxies `/api` to `http://localhost:5000` (dev only).
- `frontend/.env.example` shows `VITE_API_BASE_URL=http://localhost:5000/api` (example only).
- These are development conveniences; production should set `VITE_API_BASE_URL` to the real backend origin. Not a bug, but ensure `.env` is used in production.

**L2. Memory-buffered uploads (bounded)**
- Multer uses `memoryStorage()`, buffering the whole file in RAM. Limited by `MAX_FILE_SIZE_MB` (default 10 MB), so risk is bounded. Not suitable for large files.
- Recommendation: Accept for current scope; add streaming/multipart-to-disk if larger uploads are needed.

**L3. No automated frontend tests**
- No Vitest/Jest/Playwright suite. Frontend confidence comes from lint + build only.
- Recommendation: Add frontend unit/E2E tests post-MVP.

**L4. Error stack exposed in development**
- `errorHandler.js` includes `err.stack` in responses when `nodeEnv === 'development'` and status >= 500. Appropriate for dev; must ensure `NODE_ENV=production` in production (which it is, by design).


---

## D. EXACT FILES CHANGED AND FIXES MADE

The original audit made no changes. The authorized follow-up changed:

- `backend/src/config/env.js` — absolute/relative `STORAGE_DIR` resolution and CSRF configuration names.
- `backend/src/utils/storage.js` — shared storage-directory creation helper.
- `backend/src/services/fileService.js` and `backend/src/server.js` — use the shared storage helper.
- `backend/src/utils/csrf.js`, `backend/src/middleware/csrfMiddleware.js`, `backend/src/controllers/csrfController.js`, `backend/src/routes/csrfRoutes.js` — signed token issuance, validation, and route.
- `backend/src/app.js`, `backend/src/routes/index.js`, `backend/src/middleware/authMiddleware.js`, `backend/src/controllers/authController.js`, `backend/src/middleware/errorHandler.js` — CSRF/Origin enforcement, user binding, logout cookie clearing, stable error codes.
- `backend/src/routes/authRoutes.js` — cleaned route composition with login/registration rate limiters.
- `frontend/src/services/csrfService.js` and `frontend/src/services/apiClient.js` — in-memory token caching, request header injection, one-time retry.
- `frontend/src/context/AuthContext.jsx` — refresh token after login/register, clear on logout.
- `backend/.env.example`, `render.yaml`, `README.md`, `docs/PROJECT_REPORT.md` — environment names, Render disk/CSRF deployment guidance, verified results.
- `backend/tests/csrf.test.js`, `backend/tests/storageConfig.test.js`, `backend/tests/helpers/csrfClient.js` — new tests; existing tests updated for CSRF.

No secret values were printed or committed.


---

## E. TEST, LINT AND BUILD RESULTS

All commands were actually executed. Results:

### Backend tests (`cd backend && node --test tests/*.test.js`)
| Suite | Tests | Pass | Fail | Skipped |
|---|---|---|---|---|
| `tests/csrf.test.js` | 12 | 12 | 0 | 0 |
| `tests/fileCrypto.test.js` | 6 | 6 | 0 | 0 |
| `tests/encryptionLab.test.js` | 6 | 6 | 0 | 0 |
| `tests/fileRoutes.test.js` | 8 | 8 | 0 | 0 |
| `tests/storageConfig.test.js` | 4 | 4 | 0 | 0 |
| **Total** | **36** | **36** | **0** | **0** |

Database-backed tests connected to MongoDB successfully. Encryption, ownership, path-safety, tamper-detection, CSRF/origin, and absolute-storage behaviors were verified. Recorded `duration_ms 18215.1289`.

### Frontend lint (`cd frontend && npm run lint`)
- `eslint .` → **passed**, no errors reported.

### Frontend production build (`cd frontend && npm run build`)
- Vite v8.4.1 → **passed**, 1669 modules transformed.
- Output: `dist/index.html` (0.44 kB), `dist/assets/index-DIZDG7cz.css` (19.03 kB), `dist/assets/index-Bjqo72TT.js` (405.53 kB, 124.25 kB gzip).

### No crashes / unhandled rejections observed
- `asyncHandler` wraps all route handlers; `server.js` has startup try/catch; `errorHandler.js` centralizes errors.


---

## F. PRODUCTION ENVIRONMENT VARIABLES REQUIRED (NAMES ONLY — NEVER VALUES)

Backend (`backend/.env`):
- `NODE_ENV` — set to `production` in production
- `PORT`
- `CORS_ORIGIN` — production frontend origin (not `*` when credentials used)
- `MONGO_URI` — MongoDB connection string (required)
- `JWT_SECRET` — strong secret, min 16 chars enforced
- `JWT_EXPIRES_IN`
- `COOKIE_NAME`
- `COOKIE_SAMESITE` — `none` recommended for cross-origin prod
- `CSRF_COOKIE_NAME`
- `CSRF_TOKEN_TTL_SECONDS`
- `FILE_ENCRYPTION_KEY` — exactly 64 hex chars (32 bytes); **back up separately**
- `MAX_FILE_SIZE_MB`
- `STORAGE_DIR` — must point to persistent disk outside any web root; Render example `/var/data/storage`

Frontend (`frontend/.env`):
- `VITE_API_BASE_URL` — production backend API origin

**Never commit `.env`.** Both `.env` files are already gitignored.


---

## G. HOSTING / STORAGE REQUIREMENTS AND DEPLOYMENT BLOCKERS

### Hosting requirements
1. **Node.js runtime** (v20.19.0+ or >=22.12.0; verified v24.12.0).
2. **MongoDB** reachable via `MONGO_URI` (local, Atlas, or managed).
3. **Persistent writable storage** at `STORAGE_DIR` for `.enc` ciphertext files.
4. **Reverse proxy / TLS termination** for HTTPS (required for `secure` cookies).
5. **npm install** in both `backend/` and `frontend/`.

### Deployment blockers
| Blocker | Severity | Resolution |
|---|---|---|
| Ephemeral local filesystem unless a persistent disk is attached | HIGH | Attach Render Persistent Disk at `/var/data`, set `STORAGE_DIR=/var/data/storage`, then verify restart persistence |
| Real cross-origin cookie/CSRF flow not deployment-tested | HIGH | Set exact `CORS_ORIGIN` and `VITE_API_BASE_URL`, use HTTPS, verify in browser |
| `MONGO_URI` optional at startup | MEDIUM | Fail fast if required |
| `FILE_ENCRYPTION_KEY` lazy validation | MEDIUM | Validate at startup |

### Cookie / CORS / HTTPS notes (from actual code)
- Cookies: `httpOnly: true`, `secure: true` only when `NODE_ENV === 'production'`, `sameSite` configurable (dev `lax`, prod `none`).
- `SameSite=None` **requires** `Secure` (HTTPS) — do not deploy production over plain HTTP.
- CORS: single configured origin, `credentials: true` — not wildcard.
- Axios: `withCredentials: true`, so cookies are sent cross-origin; `X-CSRF-Token` is added to unsafe requests.
- Unsafe requests also require an exact `Origin` and a signed CSRF token bound to the HttpOnly CSRF binding cookie and authenticated user.
- `STORAGE_DIR` must never be inside a directory served by a web server (`express.static` is not used for it — good).

### Do not deploy anything yet
This audit identifies requirements only. No deployment action has been taken.


---

## H. FINAL CHECKLIST BEFORE DEPLOYMENT

- [x] Add rate-limiting middleware to `/api/auth/*` routes
- [x] Add signed CSRF protection for state-changing endpoints
- [ ] Attach a real persistent disk at `/var/data` and set `STORAGE_DIR=/var/data/storage`
- [ ] Verify file survives a Render restart
- [ ] Set `NODE_ENV=production` in backend environment
- [ ] Set `CORS_ORIGIN` to the exact production frontend origin (not `*`, no trailing slash)
- [ ] Generate strong `JWT_SECRET` (min 16 chars) and `FILE_ENCRYPTION_KEY` (64 hex chars)
- [ ] Back up `FILE_ENCRYPTION_KEY` separately from encrypted files (loss = permanent data loss)
- [ ] Configure HTTPS/TLS termination so `Secure` and `SameSite=None` cookies work
- [ ] Set `VITE_API_BASE_URL` to the production backend API URL including `/api`
- [ ] Verify the Vercel → Render login/upload/download/delete/CSRF flow in a browser
- [ ] Verify MongoDB is reachable from Render via `MONGO_URI`
- [ ] Re-run backend tests (`node --test`), frontend lint, and frontend build after any changes
- [ ] Document the Security Logs limitation (sample data only) for stakeholders

---

## WHAT YOU SHOULD DO NEXT

1. **Provision the persistent disk** on Render at `/var/data` and set `STORAGE_DIR=/var/data/storage`.
2. **Set production environment variables** (names listed in Section F; values you provide) and the exact deployed `CORS_ORIGIN`.
3. **Deploy the backend and frontend**, then verify the cross-origin session/CSRF flow and restart persistence.
4. **Re-run validation** (backend tests, frontend lint, frontend build) after any changes.
5. Treat the deployment as unverified until the real disk and browser CSRF/cookie checks pass.

---

## AUDIT SUMMARY

- **36/36** backend tests pass (CSRF, storage configuration, file crypto, encryption lab, file routes).
- **Frontend lint** passes.
- **Frontend production build** passes (1669 modules transformed).
- Signed CSRF protection and basic auth rate limiting are implemented.
- Absolute `STORAGE_DIR` support and a Render disk example are implemented; actual persistence is not deployment-verified.
- **Secrets were never exposed**: only environment variable **names** were reported, never values.

The application is well-architected for its intended scope (university semester project with a defense-in-depth baseline). Before calling it production-ready, attach and test the real persistent disk and verify the deployed Vercel → Render cookie/CSRF flow.

