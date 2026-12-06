# SecureVault — Secure File Storage & Encryption System

SecureVault is a full-stack academic project that stores user files in an isolated, configurable backend directory as AES-256-GCM ciphertext. It combines a React single-page client, an Express REST API, MongoDB metadata persistence, cookie-based JWT authentication, signed CSRF protection for unsafe requests, and ownership checks on every file operation.

The project is intended to demonstrate a practical defense-in-depth baseline: authentication, authorization, authenticated encryption, path-traversal protection, upload limits, CSRF protection, and tamper detection. It is **not** a production-hardened product; the limitations section below is explicit about that.

---

## Table of Contents

- [Overview & Objectives](#overview--objectives)
- [Features](#features)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Environment Setup](#environment-setup)
- [Installation](#installation)
- [Running the Application](#running-the-application)
- [Deployment (Render + Vercel)](#deployment-render--vercel)
- [API Reference](#api-reference)
- [AES-256-GCM Encryption](#aes-256-gcm-encryption)
- [Testing](#testing)
- [Security Considerations](#security-considerations)
- [Current Limitations](#current-limitations)

---

## Overview & Objectives

The project was built to answer a simple question: how much real security can be implemented in a semester-sized full-stack application without hiding behind simulated features?

Objectives:

1. Provide real user registration, login, logout, and session restoration using hashed passwords and HTTP-only cookies.
2. Encrypt every uploaded file with authenticated encryption before writing it to disk.
3. Keep encrypted payloads outside any statically served directory and enforce per-user ownership on list, download, and delete.
4. Prevent path traversal, unsafe filenames, oversized uploads, and unauthenticated API access.
5. Expose an Encryption Lab where the AES-256-GCM primitives used by the file pipeline can be inspected, exercised, and tamper-tested.
6. Protect cookie-authenticated unsafe requests with signed CSRF tokens and exact-origin validation while preserving cross-origin deployment.
7. Keep encrypted payloads on a configurable private storage root so a cloud persistent disk can be attached without code changes.
8. Document what is implemented, what is only preview UI, and where the remaining risks are.

---

## Features

### Implemented

- **Account registration and login** with bcrypt password hashing (12 salt rounds) and duplicate-email protection.
- **JWT sessions stored in HTTP-only cookies** (`secure` and `sameSite` behavior driven by environment configuration).
- **Protected API routes** for files and the Encryption Lab, plus protected React routes that redirect unauthenticated visitors to `/login`.
- **Encrypted uploads** — files are read into memory, encrypted with AES-256-GCM, and written under a random UUID filename with a `.enc` extension.
- **Ownership enforcement** — list, download, and delete operations resolve the file by ID and reject access unless `file.owner === authenticated user`.
- **Authenticated decryption on download** — the GCM authentication tag is verified; tampered payloads are rejected instead of returned.
- **Private storage isolation** — encrypted payloads are written to the directory resolved from `STORAGE_DIR` (default `backend/storage`). That directory is never mounted with `express.static`.
- **Upload validation** — single-file upload under the `file` field, configurable size limit (default 10 MB), non-empty payload check.
- **Filename and path safety** — user filenames are sanitized for metadata only; stored names are server-generated UUIDs and re-validated before path resolution.
- **Encryption Lab** — authenticated encrypt/decrypt endpoints with hex/base64 output, IV and auth-tag display, a 64 KB plaintext limit, and explicit tamper-error feedback.
- **Health diagnostics** — public `GET /api/health` reporting uptime, environment, and MongoDB connection state.
- **Basic login/registration throttling** — per-IP rate limits (registration 5 per 15 minutes, login 10 per 15 minutes) via `express-rate-limit`. Uploads are not rate limited.
- **Signed CSRF protection** — `GET /api/csrf/token` issues a short-lived HMAC-signed token bound to an HttpOnly browser cookie and, when signed in, to the authenticated user ID. Unsafe API requests require that token in `X-CSRF-Token` and an exact configured `Origin`; safe `GET`/`HEAD`/`OPTIONS` requests and CORS preflight are unaffected.
- **Security headers and centralized error handling** — Helmet, credential-aware CORS restricted to one configured origin, JSON body limit, consistent API error envelopes, stable CSRF error codes, and masked production 5xx messages.

### Preview or demonstration-only UI

- **Security Logs** (`/security-logs`) renders sample data from `frontend/src/data/previewData.js`. No backend audit-log collection or log API exists yet.
- Some dashboard/profile preference controls are local UI state only and are not persisted to the server.
- The unused sample exports in `previewData.js` are illustrative layout data, not real backend records.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 8, React Router, Axios, Lucide icons, custom CSS |
| Backend | Node.js, Express 4, ES modules |
| Database | MongoDB with Mongoose 8 |
| Authentication | JSON Web Tokens (HS256), bcryptjs, HTTP-only cookies |
| Cryptography | Node.js `crypto` — AES-256-GCM, random 12-byte IVs, 16-byte auth tags |
| Security middleware | Helmet, CORS, cookie-parser, Multer limits, express-rate-limit, signed CSRF middleware |
| Testing | Node.js built-in test runner (`node --test`) |

Verified during this audit: Node.js `v24.12.0`, Vite `8.4.1` installed in `frontend/node_modules`.

---

## Architecture

```text
Browser (React + Vite)
   │  Axios with withCredentials
   │  HTTP-only session cookie + HttpOnly CSRF binding cookie
   │  X-CSRF-Token header on POST/PUT/PATCH/DELETE
   ▼
Express API (/api)
   ├── Helmet, CORS (one exact origin), JSON limit, cookie parser, Morgan
   ├── CSRF guard       unsafe methods: Origin + signed token validation
   ├── /api/health      public diagnostics
   ├── /api/csrf        public token endpoint (user-bound when signed in)
   ├── /api/auth        register / login / logout / me
   ├── /api/files       auth + Multer + ownership checks
   └── /api/encryption-lab  auth + AES-256-GCM demo endpoints
   │
   ├── MongoDB
   │     ├── users      name, email, bcrypt passwordHash, timestamps
   │     └── vaultfiles metadata + iv + authTag + owner (never plaintext)
   │
   └── Private storage (STORAGE_DIR; local default backend/storage)
         └── <uuid>.enc  AES-256-GCM ciphertext only
```

Request flow for an upload:

1. The browser obtains a CSRF token from `GET /api/csrf/token` (automatically, via the Axios client).
2. The browser sends `multipart/form-data` with a single `file`, the `X-CSRF-Token` header, and a browser `Origin`.
3. The CSRF guard checks the exact origin, the signed token, and the HttpOnly binding cookie before the route runs.
4. `requireAuth` validates the cookie JWT, loads the user, and confirms the CSRF token is bound to that user.
5. Multer buffers the file in memory and enforces the size limit.
6. `storeEncryptedFile` sanitizes the original filename, encrypts the buffer, generates a UUID `.enc` name, writes the ciphertext into `STORAGE_DIR`, and stores metadata plus IV/auth tag in MongoDB.
7. If MongoDB creation fails, the already-written ciphertext file is deleted to avoid orphans.

Download flow:

1. `requireAuth` resolves the caller.
2. The file document is loaded by ID; a missing document returns `404`, a different owner returns `403`.
3. The stored `.enc` file is read, decrypted, and its GCM tag verified.
4. The plaintext is returned with `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, and `Cache-Control: no-store`.

---

## Project Structure

```text
SecureVault/
├── README.md
├── render.yaml                  # Render Blueprint (API + persistent disk example)
├── .gitignore
├── docs/
│   └── PROJECT_REPORT.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── storage/                 # local default for private ciphertext (.enc files only)
│   ├── tests/
│   │   ├── helpers/csrfClient.js
│   │   ├── csrf.test.js
│   │   ├── storageConfig.test.js
│   │   ├── encryptionLab.test.js
│   │   ├── fileCrypto.test.js
│   │   └── fileRoutes.test.js
│   └── src/
│       ├── app.js
│       ├── server.js
│       ├── config/              # env loading, storage resolution, MongoDB connection
│       ├── controllers/         # auth, csrf, files, health, encryption lab
│       ├── middleware/          # auth, csrf, upload, error handling
│       ├── models/              # User, VaultFile
│       ├── routes/              # /api route composition
│       ├── services/            # auth, file, health, encryption lab logic
│       └── utils/               # crypto, JWT, CSRF, storage, paths, validators, responses
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── components/          # layout, route guard, UI primitives
        ├── config/              # route constants and client env
        ├── context/             # AuthProvider and auth hook
        ├── data/                # explicitly labeled sample preview data
        ├── pages/               # public and protected views
        ├── services/            # Axios client, CSRF service, endpoint wrappers
        ├── styles/              # design tokens and layout CSS
        └── utils/               # byte and timestamp formatters
```

---

## Prerequisites

- **Node.js** `^20.19.0` or `>=22.12.0` (required by the installed Vite 8; verified with `v24.12.0`)
- **npm** 9 or newer
- **MongoDB** — a local server or a MongoDB Atlas connection string
- OpenSSL-style 32-byte hex key generation is not required; Node's `crypto` module is used

---

## Environment Setup

Environment files are ignored by `.gitignore`. Never commit real credentials or keys.

### Backend — `backend/.env`

Copy `backend/.env.example` to `backend/.env` and fill in the values. The recognized variable names are:

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | `development`, `production`, or `test`; controls secure cookies and error masking |
| `PORT` | Express listening port (default `5000`) |
| `CORS_ORIGIN` | Allowed frontend origin, e.g. `http://localhost:5173` |
| `MONGO_URI` | MongoDB connection string; required for database-backed features |
| `JWT_SECRET` | Strong random signing secret (minimum 16 characters enforced) |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `7d` |
| `COOKIE_NAME` | Session cookie name (default `sv_token`) |
| `COOKIE_SAMESITE` | Optional `lax`, `strict`, or `none`; defaults to `lax` in development and `none` in production |
| `CSRF_COOKIE_NAME` | HttpOnly CSRF binding cookie name (default `sv_csrf`) |
| `CSRF_TOKEN_TTL_SECONDS` | Signed CSRF token lifetime in seconds (default `3600`, capped at 24 hours) |
| `FILE_ENCRYPTION_KEY` | 64 hexadecimal characters representing exactly 32 bytes |
| `MAX_FILE_SIZE_MB` | Per-upload limit in megabytes (default `10`) |
| `STORAGE_DIR` | Private storage root. Relative paths resolve from `backend/`; absolute paths are used as-is. Must never be inside a static/public web root. Render example: `/var/data/storage` |

Generate placeholders securely rather than choosing guessable values:

```bash
# JWT secret
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

# 32-byte AES-256 key as 64 hex characters
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Frontend — `frontend/.env`

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | Backend API base URL; falls back to `/api` (the Vite dev proxy forwards `/api` to `http://localhost:5000`) |

---

## Installation

```bash
cd backend
npm install

cd ../frontend
npm install
```

---

## Running the Application

Open two terminals from the project root.

### Terminal 1 — Backend

```bash
cd backend
npm run dev
```

Or run without nodemon:

```bash
cd backend
npm start
```

Expected startup sequence:

1. `backend/storage` is created if missing.
2. MongoDB connects when `MONGO_URI` is set; otherwise the server warns and continues.
3. The API listens on `http://localhost:5000`.

Health check:

```bash
curl http://localhost:5000/api/health
```

### Terminal 2 — Frontend

```bash
cd frontend
npm run dev
```

Open `http://localhost:5173`.

Useful frontend routes:

| Route | Access |
| --- | --- |
| `/` | Public landing page |
| `/login`, `/register` | Public authentication |
| `/system-health` | Public diagnostics view |
| `/dashboard` | Protected |
| `/files` | Protected |
| `/upload` | Protected |
| `/encryption-lab` | Protected |
| `/security-logs` | Protected, sample-data preview |
| `/profile` | Protected |

---

## Deployment (Render + Vercel)

The intended split deployment is:

- **Frontend:** Vercel (static Vite build)
- **Backend:** Render web service (Node/Express)
- **Database:** MongoDB Atlas (external; no database process runs on the Render disk)

A `render.yaml` Blueprint is included at the repository root. It defines the API service, a persistent disk at `/var/data`, and non-secret environment variables. Secret values must be entered in the Render dashboard and are never committed.

### Persistent file storage on Render

Render Persistent Disks require a paid instance type. Attach a disk and use one exact storage root for the API:

| Setting | Value |
| --- | --- |
| Render disk mount path | `/var/data` |
| `STORAGE_DIR` | `/var/data/storage` |

How the backend uses it:

- `STORAGE_DIR` may be relative (local development, default `./storage`) or absolute (Render). Absolute paths are used unchanged.
- The API creates `/var/data/storage` recursively at startup if it does not exist, and uploads/downloads/deletes all resolve through the same configured directory.
- Encrypted payloads remain `<uuid>.enc` files under that directory. The directory is never exposed with `express.static`.
- MongoDB stores only metadata; it is not stored on the Render disk.

**Persistence has not been verified on a real Render deployment.** The configuration and tests confirm that an absolute `STORAGE_DIR` is honored, but only attaching a real Persistent Disk on Render and redeploying/restarting can prove that files survive an instance restart.

### Cross-origin cookies and CSRF on Vercel + Render

1. The frontend calls the Render API directly (`VITE_API_BASE_URL`, ending in `/api`).
2. `CORS_ORIGIN` must be the **exact** Vercel production origin, for example `https://your-app.vercel.app` — no wildcard, no trailing slash. Preview deployment URLs are different origins and must be added deliberately or tested against production.
3. In production the session and CSRF binding cookies are `Secure` and default to `SameSite=None`, which is required for a cross-site Vercel → Render request. HTTPS is mandatory on both sides.
4. CORS enables credentials and allows the `X-CSRF-Token` header.
5. The Axios client fetches `GET /api/csrf/token` with credentials, caches the token in memory, attaches it only to unsafe methods, and retries once after a CSRF-specific `403`. It never reads the HttpOnly cookies or writes tokens to `localStorage`/`sessionStorage`.

### Manual dashboard steps still required

1. **Render:** create (or apply the Blueprint for) a Node web service from this repository with root directory `backend`.
2. **Render:** add a Persistent Disk with mount path `/var/data` on a paid plan.
3. **Render:** set `STORAGE_DIR=/var/data/storage`.
4. **Render:** set the secret environment variables `MONGO_URI`, `JWT_SECRET`, `FILE_ENCRYPTION_KEY`, and the non-secret `CORS_ORIGIN` for the deployed Vercel origin.
5. **Render:** confirm production cookie settings (`NODE_ENV=production`, `COOKIE_SAMESITE=none`, optional `CSRF_COOKIE_NAME`/`CSRF_TOKEN_TTL_SECONDS`).
6. **MongoDB Atlas:** allow the Render service to connect (network access/IP allowlist or equivalent) and verify the connection.
7. **Vercel:** set `VITE_API_BASE_URL` to the deployed API URL including `/api`, then redeploy so Vite embeds it.
8. **Verify:** sign in from the deployed frontend, upload a file, restart/redeploy the Render service, and confirm the file still downloads. Also confirm logout, delete, and a CSRF rejection from a wrong origin in the browser network log.

Until steps 1–8 are completed and observed, deployment should be treated as unverified rather than production-ready.

---

## API Reference

All API endpoints return a consistent envelope:

```json
{ "success": true, "message": "...", "data": { } }
```

Errors return:

```json
{ "success": false, "message": "...", "code": "OPTIONAL_MACHINE_CODE" }
```

`code` is present when the server exposes a stable reason, such as `CSRF_TOKEN_MISSING`, `CSRF_TOKEN_INVALID`, `CSRF_TOKEN_EXPIRED`, or `CSRF_ORIGIN_INVALID`.

### CSRF

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/csrf/token` | Optional cookie | Issues a signed, expiring CSRF token and, when absent, an HttpOnly `sv_csrf` binding cookie. When a valid session cookie is present the token is also bound to that user ID. Callable before login/registration. |

Unsafe methods (`POST`, `PUT`, `PATCH`, `DELETE`) under `/api` require:

- an exact `Origin` equal to `CORS_ORIGIN`; and
- the token returned by the CSRF endpoint in the `X-CSRF-Token` header.

Safe methods (`GET`, `HEAD`, `OPTIONS`) do not require a token, and CORS preflight continues to work. A token is bound to the browser's HttpOnly binding cookie and, for authenticated routes, to the signed-in user; a token issued for one browser or user is rejected for another.

### Health

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | No | Service status, environment, uptime, database configured/connection state |

### Authentication

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | No | Create account; body `{ name, email, password }`; sets session cookie |
| `POST` | `/api/auth/login` | No | Authenticate; body `{ email, password }`; sets session cookie |
| `POST` | `/api/auth/logout` | No | Clears the session cookie |
| `GET` | `/api/auth/me` | Cookie | Returns the current public user profile |

Validation limits: name 2–80 characters, email up to 254 characters, password 8–128 characters for registration, and login rejects passwords over 128 characters.

### Files

All file endpoints require a valid session cookie.

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/files/upload` | `multipart/form-data` with one non-empty file in the `file` field; returns encrypted-file metadata |
| `GET` | `/api/files` | Lists only the authenticated user's files, newest first |
| `GET` | `/api/files/:id/download` | Verifies ownership, decrypts, and returns the original bytes as an attachment |
| `DELETE` | `/api/files/:id` | Verifies ownership, removes the ciphertext from disk, and deletes the metadata |

Responses for file metadata intentionally omit `iv`, `authTag`, and storage paths.

### Encryption Lab

Both endpoints require authentication.

| Method | Endpoint | Body | Description |
| --- | --- | --- | --- |
| `POST` | `/api/encryption-lab/encrypt` | `{ plaintext, outputFormat? }` | Encrypts up to 64 KB of UTF-8 text; `outputFormat` is `hex` (default) or `base64` |
| `POST` | `/api/encryption-lab/decrypt` | `{ ciphertext, iv, authTag, inputFormat? }` | Verifies and decrypts; tampering returns `400` |

Encrypt response fields: `algorithm`, `format`, `ciphertext`, `iv`, `authTag`, `plaintextBytes`, `ciphertextBytes`.

Decrypt response fields: `algorithm`, `plaintext`, `plaintextBytes`.

---

## AES-256-GCM Encryption

SecureVault uses **AES-256-GCM**, an authenticated encryption mode. GCM provides both confidentiality and integrity, unlike plain AES-CBC.

- **Key:** 32 bytes (256 bits), supplied as 64 hex characters through `FILE_ENCRYPTION_KEY`. The key is read from the environment on demand and never returned in API responses.
- **IV / nonce:** a fresh `crypto.randomBytes(12)` value per encryption call. The 12-byte size is the recommended GCM nonce length.
- **Authentication tag:** 16 bytes produced by the cipher and verified during decryption.
- **Storage:** the encrypted buffer is written to `<uuid>.enc`; the IV and auth tag are stored as hex strings in MongoDB metadata.
- **Failure behavior:** modifying the ciphertext, IV, or auth tag causes `decipher.final()` to throw. File downloads return an error rather than corrupted plaintext, and the Encryption Lab returns `400 Authentication failed`.

Key-handling properties observed in the code:

- No fallback or default encryption key exists.
- Invalid or missing keys raise a configuration error without echoing key material.
- The same primitive is used by both the file pipeline and the Encryption Lab, so the lab reflects the real implementation rather than a parallel mock.

---

## Testing

### Backend

```bash
cd backend
npm test
```

The suite uses `node --test` and skips database-backed tests when `MONGO_URI` is absent. With a reachable MongoDB connection, the recorded result on this audit was:

```text
tests 36
suites 7
pass 36
fail 0
cancelled 0
skipped 0
duration_ms 18215.1289
```

Covered behavior:

- **Signed CSRF utility:** valid tokens bound to a browser and user are accepted; expired, tampered, wrong-browser, and wrong-user tokens are rejected.
- **CSRF API:** safe `GET` works without a token; the token endpoint returns a signed token and HttpOnly binding cookie; unsafe requests without a token, with an invalid/expired token, with a wrong `Origin`, or with another browser's token are rejected; registration, session restoration, logout, and login work with CSRF; an anonymous token cannot be used for an authenticated upload.
- **Encryption Lab service:** ciphertext differs from plaintext and round-trips in hex/base64; fresh 12-byte IV each call; tampered ciphertext/IV/tag rejected; 64 KB limit and empty plaintext rejected.
- **Encryption Lab API:** unauthenticated requests receive `401`; authenticated encrypt/decrypt work; tampered ciphertext returns `400`.
- **File crypto and paths:** text and binary round-trips; unique IVs; tampered ciphertext, tag, and IV rejected; missing/invalid `FILE_ENCRYPTION_KEY` rejected; path traversal and malformed stored filenames rejected.
- **File API:** unauthenticated requests blocked; empty uploads rejected; disk contains only ciphertext while metadata hides crypto fields; cross-user list/download/delete denied; decrypts binary downloads with secure headers; tampered on-disk ciphertext rejected; invalid IDs return `400`; missing files return `404`; delete removes both disk and MongoDB records.
- **Storage configuration:** a configured absolute `STORAGE_DIR` becomes the shared storage root; relative paths resolve from the backend root; nested directories are created idempotently; upload/download/delete filename resolution stays inside the configured root.

### Frontend

```bash
cd frontend
npm run lint
npm run build
```

Recorded results on this audit:

- `npm run lint` — passed with no reported ESLint errors.
- `npm run build` — passed; Vite reported 1669 modules transformed and produced `dist/index.html`, `dist/assets/index-DIZDG7cz.css` (19.03 kB, 4.40 kB gzip), and `dist/assets/index-Bjqo72TT.js` (405.53 kB, 124.25 kB gzip).

No automated frontend unit or end-to-end test suite exists yet; the lint and production build are the current frontend checks.

---

## Security Considerations

Implemented protections:

- Passwords are hashed with bcrypt and never selected by default (`passwordHash` uses `select: false`).
- JWTs are signed and verified with HS256 only; verification is pinned to the expected algorithm.
- Sessions live in HTTP-only cookies; `secure` is enabled in production and `sameSite` is configurable.
- All file and lab routes require authentication; frontend protected routes guard the corresponding views.
- File access is owner-scoped, and cross-user attempts return `403` without revealing the file.
- Files are encrypted before disk persistence; plaintext never reaches `backend/storage`.
- Download responses disable MIME sniffing and caching.
- Stored filenames are server-generated UUIDs, and stored references are validated against a strict pattern plus a resolved-path containment check.
- Original filenames are sanitized and only stored as metadata; they are never used as disk paths.
- Multer limits uploads to one file and enforces the configured byte limit.
- Helmet sets common security headers; CORS allows only the configured origin with credentials and no wildcard.
- Unsafe API requests require an exact `Origin` match plus an HMAC-signed CSRF token in `X-CSRF-Token`. The token has an expiry, is bound to an HttpOnly browser cookie, and is bound to the authenticated user ID on protected routes.
- CSRF signing uses a key derived from `JWT_SECRET` with HMAC rather than reusing the JWT secret directly; the raw secret, session cookie, and CSRF binding cookie are never exposed to JavaScript.
- The Axios client caches the CSRF token only in memory, requests it with credentials, and retries at most once after a CSRF-specific `403` to handle expiry without loops.
- Unexpected production `5xx` messages are replaced with `Internal server error.` to avoid leaking filesystem or driver details.
- `.env`, build output, and stored files are excluded from version control.
- No JWT or file data is written to `localStorage` or `sessionStorage`; authentication state is restored from the HTTP-only cookie.

Operational guidance:

- Use a unique, high-entropy `JWT_SECRET` and `FILE_ENCRYPTION_KEY` per deployment.
- Serve the app over HTTPS in production so `secure` cookies and `sameSite=none` behave correctly.
- Keep `STORAGE_DIR` outside any directory served by a web server.
- Back up the encryption key separately from encrypted files; losing the key makes stored files unrecoverable.

---

## Current Limitations

These are deliberate scope boundaries, not claims of completeness:

1. **Security Logs is preview UI only.** It displays sample data; authentication and file events are not persisted to an audit collection.
2. **No email verification, password reset, account lockout, or MFA.** Login and registration have basic per-IP rate limiting, but uploads are not throttled and the default in-memory limiter is not shared across multiple server instances.
3. **No key rotation or per-user data keys.** A single server-side `FILE_ENCRYPTION_KEY` encrypts all file payloads; rotating it would require re-encrypting existing files.
4. **No role-based access control.** Authorization is ownership-based only; there are no admin roles or sharing permissions.
5. **No malware scanning or content-type inspection.** MIME types come from the upload request and are stored as metadata.
6. **No streaming encryption.** Uploads are buffered in memory up to the configured limit, which keeps the current design simple but bounds practical file sizes.
7. **No automated frontend tests.** Coverage is limited to backend unit/integration tests plus frontend lint and production build.
8. **Persistent-disk behavior is configured but not deployment-verified.** The API supports an absolute `STORAGE_DIR` such as `/var/data/storage`, but persistence across a real Render restart must be confirmed with an attached disk.
9. **Cross-origin deployment is not deployment-verified.** The code supports `SameSite=None`, credentialed CORS, and signed CSRF tokens, but the Vercel → Render cookie/CSRF flow must be exercised against the real deployed origins.
10. **Sample preview data remains in the client.** `frontend/src/data/previewData.js` is explicitly labeled as sample UI data.

---

## Academic Context

SecureVault was developed as a university semester project. The documentation reflects the code and commands actually present in this repository; features that exist only in the UI are labeled as preview/sample data above.
