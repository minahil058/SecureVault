# SecureVault — Complete Technical Handoff & Project Knowledge Report

**Project:** SecureVault — Secure File Storage & Encryption System  
**Type:** University Semester Project (Full-Stack)  
**Context:** Academic, defense-in-depth baseline  
**Repository root:** `C:\Users\Mano\Desktop\SecureVault`  
**Status:** Implementation complete; security logs and some preferences are preview/sample UI. Signed CSRF protection, configurable persistent storage, and basic auth rate limiting are implemented.

> **Update note:** Storage now uses a configurable `STORAGE_DIR` (absolute paths supported; Render example `/var/data/storage`) and unsafe API requests require signed CSRF tokens plus exact-origin validation. Test counts and build artifacts below have been updated. Render disk persistence and the deployed Vercel → Render cookie/CSRF flow remain unverified. See `README.md` and `docs/PROJECT_REPORT.md` for the authoritative current state.  

---

## 1. PROJECT OVERVIEW

### Project Introduction
SecureVault is a full-stack secure file storage and encryption system built with React (frontend), Express 4 (backend), and MongoDB (database). Every file uploaded to the vault is encrypted in memory with AES-256-GCM before being written as ciphertext to a private, non-public storage directory on the server. User sessions are handled via signed JWTs stored in HTTP-only cookies. File ownership is enforced on every list, download, and delete operation.

### Problem Statement
Users need a way to store sensitive files on a server such that:
- Files are never stored in plaintext on disk.
- Only the file owner can list, download, or delete their own files.
- User passwords are never stored in plaintext.
- Sessions cannot be stolen via JavaScript (XSS) because they live in HTTP-only cookies.
- Tampered encrypted files are detected and rejected rather than silently returned as corrupted data.

Existing solutions often expose files through direct URL serving, rely on transport-layer encryption only (no at-rest encryption), or lack clear boundaries between implemented security and sample/demo UI. SecureVault aims to implement real protections and explicitly label what is preview-only.

### Main Purpose
To provide authenticated users with private, AES-256-GCM encrypted file storage where ciphertext is isolated from public web access, ownership is enforced per request, and decryption on download verifies integrity before returning original bytes.

### Objectives
1. Real user registration, login, logout, and session restoration using bcrypt password hashing and HTTP-only cookie JWTs.
2. Encrypt every uploaded file with authenticated encryption (AES-256-GCM) before writing to disk.
3. Keep encrypted payloads outside any statically served directory; enforce per-user ownership on list, download, delete.
4. Prevent path traversal, unsafe filenames, oversized uploads, and unauthenticated API access.
5. Expose an Encryption Lab where AES-256-GCM primitives (encrypt/decrypt/tamper-test) can be inspected using the same server-side key as the file pipeline.
6. Protect cookie-authenticated unsafe requests with signed, expiring CSRF tokens bound to an HttpOnly cookie and user ID, with exact-origin validation.
7. Allow encrypted payloads on a configurable private storage root, including an absolute persistent-disk path.
8. Document implemented protections versus preview/sample UI and remaining risks.

### Scope
**In scope:**
- React SPA frontend (Vite build tool)
- Express 4 REST API backend (ES modules)
- MongoDB with Mongoose 8 for user and file metadata
- bcrypt password hashing (12 salt rounds)
- JWT (HS256) sessions in HTTP-only cookies
- AES-256-GCM file encryption via Node.js `crypto`
- Private storage directory (`STORAGE_DIR`, default `backend/storage`) never mounted via `express.static`
- Multer-based single-file upload with size limit
- Signed CSRF tokens with expiry and browser/user binding, an exact-origin guard on unsafe methods, and automatic frontend token refresh
- Basic per-IP login/registration rate limiting
- Encryption Lab encrypt/decrypt/tamper demo
- Public health diagnostics endpoint
- Backend tests (`node --test`); frontend lint and production build

**Out of scope (not implemented):**
- Email verification, password reset, MFA, account lockout, distributed/upload rate limiting
- Role-based access control or sharing permissions
- Key rotation / per-user data keys
- Malware scanning or content-type inspection
- Streaming encryption (uploads buffered in memory)
- Persistent security audit logging (Security Logs is sample data)
- Automated frontend unit or end-to-end browser tests

### Target Users
- University students and academic project members storing confidential documents
- Individuals needing personal encrypted file vault with owner-only access
- Academic evaluators reviewing defense-in-depth implementation in a semester project

### Real-World Use Cases
- A student uploads a semester project proposal PDF; it is stored as ciphertext, and only that student can download or delete it.
- A user encrypts a short text note in the Encryption Lab to observe ciphertext, IV, and auth tag output, then verifies tampering is rejected.
- An instructor checks backend health via `GET /api/health` to confirm API, MongoDB, and uptime status.
- A registered user logs in, views their file list, downloads the original plaintext file (decrypted on the fly with GCM tag verification), and logs out.


---

## 2. TECHNOLOGY STACK

### Frontend Technologies

| Technology | Purpose |
|---|---|
| React 19 | UI library for single-page application |
| Vite 8 | Build tool, dev server, and production bundler |
| React Router | Client-side routing with protected/public route guards |
| Axios | HTTP client with `withCredentials` for cookie forwarding and response interceptors |
| lucide-react | Icon library (Lock, FolderLock, KeyRound, UploadCloud, etc.) |
| Custom CSS | Component styling and layout tokens |
| ESLint | Linting (frontend `npm run lint` passed with no errors) |

Frontend versions confirmed from `frontend/package.json`: React 19, Vite 8.4.1.

### Backend Technologies

| Technology | Purpose |
|---|---|
| Node.js | Runtime (verified v24.12.0) |
| Express 4 | REST API web framework (ES modules) |
| Mongoose 8 | MongoDB object modeling |
| bcryptjs | Password hashing |
| jsonwebtoken | JWT signing and verification (HS256) |
| cookie-parser | Parsing HTTP-only session cookies |
| Multer | `multipart/form-data` single-file upload handling with size limit |
| Helmet | Security HTTP headers |
| CORS | Cross-origin resource sharing with credentials |
| Morgan | HTTP request logging |
| Node.js `crypto` | AES-256-GCM encryption, random IV generation, random key generation |

Backend versions confirmed from `backend/package.json`: Express 4, Mongoose 8, bcryptjs, jsonwebtoken, cookie-parser, Multer, Helmet, CORS.

### Database
- **MongoDB** with **Mongoose 8**
- Purpose: Persist user accounts (name, email, bcrypt password hash) and file metadata (original filename, mime type, size, IV hex, auth tag hex, owner reference, timestamps). No plaintext file content is stored in MongoDB.

### Important Libraries and Dependencies

Backend (`backend/package.json`):
- `express` — web framework
- `mongoose` — MongoDB ODM
- `bcryptjs` — password hashing
- `jsonwebtoken` — JWT auth
- `cookie-parser` — cookie parsing
- `multer` — file upload middleware
- `helmet` — security headers
- `cors` — CORS configuration
- `morgan` — request logger
- `dotenv` — environment variable loading

Frontend (`frontend/package.json`):
- `react` — UI framework
- `react-dom` — DOM rendering
- `react-router-dom` — client routing
- `axios` — API client
- `lucide-react` — icons
- `vite` — build tool

### Development Tools Used
- `node --test` — built-in Node test runner for backend tests
- `eslint` — frontend linting
- `vite build` — frontend production build
- `nodemon` — backend dev server (`npm run dev`)
- `node` — backend production start (`npm start`)

---

## 3. COMPLETE PROJECT ARCHITECTURE

### Components
1. **Frontend (React SPA):** Runs in the browser on `http://localhost:5173` (dev). Handles UI, route protection, API calls with Axios (`withCredentials: true` so the HTTP-only cookie is sent), form state, file upload queue, and Encryption Lab interaction.
2. **Backend (Express API):** Runs on `http://localhost:5000`. Exposes `/api/health`, `/api/csrf`, `/api/auth`, `/api/files`, `/api/encryption-lab`. Applies Helmet, exact-origin CORS with credentials, JSON body limit, cookie parsing, Morgan logging, and a signed-CSRF/exact-Origin guard for unsafe methods.
3. **Database (MongoDB):** Stores `users` and `vaultfiles` collections via Mongoose. Connection via `MONGO_URI`.
4. **File Storage (disk):** `STORAGE_DIR` (local default `backend/storage/`) holds `.enc` ciphertext files with server-generated UUID names. Never mounted via `express.static`. Original filenames are stored only as metadata.

### Component Communication
- Browser → Backend: HTTPS/HTTP REST calls via Axios; session cookie sent automatically with `withCredentials`; `X-CSRF-Token` sent on unsafe methods.
- Backend → MongoDB: Mongoose queries over `MONGO_URI`.
- Backend → disk: Node `fs` reads/writes ciphertext under `STORAGE_DIR`.
- Frontend does **not** talk directly to MongoDB or disk; all data access goes through the Express API.

### Request-Response Workflow (Upload Example)
1. Browser selects file(s); frontend builds `FormData` with a single `file` field.
2. Axios obtains/caches a CSRF token, then POSTs `multipart/form-data` to `POST /api/files/upload` with `withCredentials: true` and `X-CSRF-Token`.
3. Express applies CORS and cookie parsing; the CSRF guard verifies the exact Origin, signed token, and browser-binding cookie.
4. `requireAuth` validates the JWT cookie, loads the authenticated user, and confirms the CSRF token is bound to that user.
5. Multer processes the single file and enforces the size limit.
6. The service sanitizes the original filename, encrypts the buffer with AES-256-GCM (fresh 12-byte IV), writes `<uuid>.enc` under `STORAGE_DIR`, and saves metadata (IV hex, auth tag hex, owner) to MongoDB.
7. If MongoDB creation fails, the ciphertext file is deleted to avoid orphans.
8. Backend returns metadata envelope `{ success, message, data }` omitting IV/auth tag/storage path.
9. Frontend updates the file list; the user sees an encrypted-file entry.

### Mermaid Architecture Diagram

```mermaid
flowchart TD
    Browser[Browser: React SPA<br/>localhost:5173] -->|Axios withCredentials<br/>HTTP-only cookies + X-CSRF-Token| API[Express API<br/>localhost:5000]
    API -->|Helmet, CORS, cookie-parser,<br/>Morgan, CSRF/Origin guard| Middleware[Middleware:<br/>CSRF, requireAuth, Multer,<br/>errorHandler]
    Middleware -->|JWT verify| AuthSvc[Auth Service<br/>bcrypt + JWT]
    Middleware -->|MongoDB via Mongoose| DB[(MongoDB<br/>users + vaultfiles)]
    Middleware -->|fs read/write| Storage[(STORAGE_DIR/<br/><uuid>.enc ciphertext only)]
    AuthSvc --> DB
    API --> Health[GET /api/health<br/>public diagnostics]
    API --> Csrf[GET /api/csrf/token<br/>signed token + binding cookie]
    API --> Lab[POST /api/encryption-lab<br/>AES-256-GCM demo]
    Lab -->|same FILE_ENCRYPTION_KEY| Crypto[Node.js crypto<br/>AES-256-GCM]
    Middleware --> Crypto
    style Storage fill:#f96,stroke:#333
    style DB fill:#bbf,stroke:#333
    style Browser fill:#bfb,stroke:#333
    style API fill:#fbb,stroke:#333
```

### Folder Structure and Important Source Files

```
SecureVault/
├── README.md
├── docs/
│   └── COMPLETE_PROJECT_HANDOFF.md   (this report)
├── backend/
│   ├── .env.example                  (env variable names only; no values)
│   ├── package.json
│   ├── storage/                      (private .enc ciphertext storage)
│   ├── tests/
│   │   ├── fileCrypto.test.js
│   │   ├── encryptionLab.test.js
│   │   └── fileRoutes.test.js
│   └── src/
│       ├── app.js                    (Express app assembly, middleware)
│       ├── server.js                 (server start, storage dir creation)
│       ├── config/
│       │   ├── env.js                (env validation & export)
│       │   └── database.js           (Mongoose connection)
│       ├── controllers/
│       │   ├── authController.js
│       │   ├── fileController.js
│       │   ├── healthController.js
│       │   └── encryptionLabController.js
│       ├── middleware/
│       │   ├── authMiddleware.js     (requireAuth cookie JWT)
│       │   ├── uploadMiddleware.js   (Multer config)
│       │   └── errorHandler.js       (centralized errors)
│       ├── models/
│       │   ├── User.js
│       │   └── VaultFile.js
│       ├── routes/
│       │   ├── index.js
│       │   ├── authRoutes.js
│       │   ├── fileRoutes.js
│       │   ├── encryptionLabRoutes.js
│       │   └── healthRoutes.js
│       ├── services/
│       │   ├── authService.js
│       │   ├── fileService.js
│       │   ├── encryptionLabService.js
│       │   └── healthService.js
│       └── utils/
│           ├── apiResponse.js        (consistent success/error envelopes)
│           ├── AppError.js           (operational error class)
│           ├── asyncHandler.js       (route async wrapper)
│           ├── fileCrypto.js         (AES-256-GCM encrypt/decrypt)
│           ├── filePath.js           (path safety & containment)
│           ├── jwt.js                (sign/verify helpers)
│           └── validators.js         (request validation)
└── frontend/
    ├── .env.example                  (VITE_API_BASE_URL)
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── eslint.config.js
    └── src/
        ├── App.jsx                   (route composition)
        ├── main.jsx                  (entry point)
        ├── config/
        │   ├── env.js                (client env)
        │   └── routes.js             (route constants)
        ├── context/
        │   ├── AuthContext.jsx       (AuthProvider)
        │   ├── authContextObject.js
        │   └── useAuth.js            (auth hook)
        ├── services/
        │   ├── apiClient.js          (Axios instance + interceptors)
        │   ├── authService.js
        │   ├── fileService.js
        │   ├── encryptionLabService.js
        │   └── healthService.js
        ├── components/               (Navbar, Sidebar, DashboardLayout, ProtectedRoute, etc.)
        ├── pages/                    (Home, Login, Register, Dashboard, MyFiles, Upload, EncryptionLab, SecurityLogs, Profile, SystemHealth, NotFound)
        ├── data/                     (previewData.js — explicitly sample data)
        ├── utils/                    (formatters.js)
        └── styles/                   (design tokens & layout CSS)
```


---

## 4. AUTHENTICATION SYSTEM

### Registration Workflow
1. User submits `POST /api/auth/register` with `{ name, email, password }`.
2. Frontend validates locally: name ≥ 2 chars, password ≥ 8 chars, password confirmation match.
3. Backend controller validates: name 2–80 chars, email ≤ 254 chars, password 8–128 chars.
4. `authService.register` checks for duplicate email in MongoDB; rejects if exists.
5. Password is hashed with bcrypt (12 salt rounds) and stored as `passwordHash` (with `select: false` so it is never returned in queries by default).
6. A JWT is signed with HS256 using `JWT_SECRET`, expiring after `JWT_EXPIRES_IN` (default `7d`).
7. The JWT is set as an HTTP-only cookie (`COOKIE_NAME`, default `sv_token`), with `secure` enabled in production and `sameSite` configurable (`lax` default in development, `none` in production).
8. Backend returns `{ success, message, data: { user: { id, name, email } } }` (password hash excluded).
9. Frontend `AuthContext` restores session by calling `GET /api/auth/me` on app load; the cookie is sent automatically.

### Login Workflow
1. User submits `POST /api/auth/login` with `{ email, password }`.
2. Backend looks up user by email; rejects with generic "Invalid credentials" if not found (no user enumeration).
3. bcrypt `compare` checks the supplied password against the stored hash.
4. On success, a JWT is signed and set as an HTTP-only cookie (same attributes as registration).
5. Backend returns `{ success, message, data: { user: { id, name, email } } }`.
6. Frontend redirects to dashboard (or the `from` path stored in location state).

### Password Hashing Algorithm and Implementation
- **Algorithm:** bcrypt via `bcryptjs`.
- **Salt rounds:** 12.
- **Storage field:** `passwordHash` on the `User` Mongoose model, with `select: false`.
- **Verification:** `bcrypt.compare(plainPassword, storedHash)` during login.
- The plaintext password is never logged or returned.

### JWT Generation and Verification
- **Algorithm:** HS256 only (pinned; no algorithm confusion).
- **Secret:** `JWT_SECRET` from environment. The JWT helper enforces a minimum length of 16 characters when signing or verifying, not at process startup.
- **Payload:** contains user `id`.
- **Expiry:** `JWT_EXPIRES_IN` (default `7d`).
- **Verification:** `jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] })` in `jwt.js` utility.
- **Verification location:** `authMiddleware.js` `requireAuth` reads the cookie (`COOKIE_NAME`), verifies the JWT, loads the user from MongoDB by ID, and attaches `req.user`.

### HTTP-only Cookie Usage
- Cookie name: `COOKIE_NAME` (default `sv_token`).
- `httpOnly: true` — not accessible via `document.cookie` or JavaScript (mitigates XSS token theft).
- `secure: true` in production (`NODE_ENV === 'production'`); `false` in development (allows `http://localhost`).
- `sameSite`: configurable via `COOKIE_SAMESITE`; defaults to `lax` in development, `none` in production.
- `path: /`.
- Frontend Axios instance is created with `withCredentials: true`, so the cookie is sent on cross-origin requests to the backend.

### Logout Process
1. Frontend calls `POST /api/auth/logout` (no auth required; clears the cookie regardless).
2. Backend clears the session cookie via `res.clearCookie(COOKIE_NAME)` with matching attributes.
3. Frontend `logout()` in `AuthContext` clears local auth state and redirects to `/login`.
4. Since the cookie is HTTP-only, logout is purely server-side cookie clearing; no token blacklist is needed because JWTs are stateless and short-lived.

### Protected Routes
- **Backend:** All routes under `/api/files` and `/api/encryption-lab` require `requireAuth` middleware. `GET /api/auth/me` also requires authentication. `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, and `GET /api/health` are public.
- **Frontend:** `ProtectedRoute` component wraps dashboard, files, upload, encryption-lab, security-logs, and profile. If `isAuthenticated` is false, it redirects to `/login` with `from` state for post-login redirect.
- Public routes: home, login, register, system-health, not-found.

### Session Handling
- Session state is derived from the HTTP-only cookie, not `localStorage`/`sessionStorage`.
- On app load, `AuthProvider` calls `GET /api/auth/me` to restore the user session from the cookie.
- If the cookie is missing or invalid, `requireAuth` returns `401`; the frontend interceptor redirects to `/login` on `401`.
- No server-side session store; JWTs are stateless. Session lifetime is controlled by `JWT_EXPIRES_IN`.


---

## 5. ENCRYPTION SYSTEM

### AES-256-GCM Explained
AES-256-GCM (Galois/Counter Mode) is an **authenticated encryption** mode. It provides both:
- **Confidentiality:** ciphertext cannot be read without the key.
- **Integrity/authenticity:** an authentication tag proves the ciphertext and associated data have not been altered.

Unlike plain AES-CBC (encryption only), GCM detects tampering: if any bit of ciphertext, IV, or auth tag is changed, decryption fails and an error is thrown rather than returning corrupted plaintext.

### 256-bit Key, 12-byte IV, and 16-byte Authentication Tag
- **Key:** 32 bytes (256 bits). Supplied as 64 hexadecimal characters via `FILE_ENCRYPTION_KEY`. Read from the environment on demand; never returned in API responses.
- **IV (nonce):** 12 bytes (96 bits). Generated fresh with `crypto.randomBytes(12)` for every encryption operation. 12 bytes is the recommended GCM nonce length.
- **Authentication tag:** 16 bytes (128 bits). Produced by the GCM cipher during encryption and verified during decryption.

### Encryption Workflow (fileCrypto.js `encryptFile`)
1. Load the 32-byte key from `FILE_ENCRYPTION_KEY` (hex-decoded). Reject if missing or not exactly 32 bytes.
2. Generate a fresh 12-byte IV with `crypto.randomBytes(12)`.
3. Create a cipher with `crypto.createCipheriv('aes-256-gcm', key, iv)`.
4. Encrypt the plaintext buffer: `cipher.update(plaintextBuffer)` + `cipher.final()`.
5. Extract the authentication tag: `cipher.getAuthTag()` (16 bytes).
6. Return `{ ciphertext, iv, authTag }` as buffers (converted to hex for storage/metadata).
7. The same function is used by both the file pipeline (`fileService`) and the Encryption Lab service — the lab reflects the real implementation, not a mock.

### Decryption Workflow (fileCrypto.js `decryptFile`)
1. Load the same 32-byte key from `FILE_ENCRYPTION_KEY`.
2. Create a decipher with `crypto.createDecipheriv('aes-256-gcm', key, iv)`.
3. Set the authentication tag: `decipher.setAuthTag(authTagBuffer)`.
4. Decrypt: `decipher.update(ciphertextBuffer)` + `decipher.final()`.
5. `decipher.final()` verifies the GCM tag; if ciphertext/IV/tag were tampered, it throws an error.
6. Return the recovered plaintext buffer.

### How the Encryption Key is Loaded and Protected
- `fileCrypto.js` reads `process.env.FILE_ENCRYPTION_KEY` on each operation.
- The value must be exactly 64 hex characters (32 bytes). It is validated when first used (upload/download/lab encryption) and throws a clear configuration error if invalid/missing — without echoing key material.
- No fallback or default key exists.
- The key is never logged, never returned in API responses, and never sent to the frontend.
- The same key encrypts all file payloads (single server-side key, not per-user).

### Ciphertext Storage
- Encrypted file buffer is written under `STORAGE_DIR` as `<uuid>.enc` (server-generated UUID filename, `.enc` extension).
- On Render, `STORAGE_DIR=/var/data/storage` with a Persistent Disk mounted at `/var/data`; local default is `backend/storage/`.
- The IV (hex) and auth tag (hex) are stored in the `vaultfiles` MongoDB document, not in the `.enc` file itself.
- Original filename is stored only as metadata (sanitized); it is never used as a disk path.
- `STORAGE_DIR` is never mounted via `express.static`, so ciphertext cannot be fetched directly by URL.

### Integrity Verification and Tampering Detection
- GCM authentication tag is verified on every decryption (`decipher.setAuthTag` + `decipher.final()`).
- If the ciphertext, IV, or auth tag is altered in any way, `decipher.final()` throws.
- File download: tampered on-disk ciphertext → `500` error, file not returned.
- Encryption Lab decrypt: tampered input → `400 Authentication failed`.
- Corrupted plaintext is never returned to the user.

### Why Each Encryption Uses a Fresh IV
- GCM requires a unique nonce (IV) for every encryption under the same key.
- Reusing an IV with the same key compromises security and can reveal authentication-key information.
- `crypto.randomBytes(12)` generates a cryptographically random IV per call.
- The IV is stored alongside the ciphertext metadata so decryption can use the exact same IV.
- A fresh IV also means identical plaintext files produce different ciphertext each time (no pattern leakage).


---

## 6. FILE MANAGEMENT

### Upload Workflow Step by Step
1. User selects file(s) on the Upload page; frontend builds `FormData` with a single `file` field per file.
2. Frontend validates locally: rejects empty (0 B) files before queuing.
3. Axios obtains/caches a CSRF token and POSTs `multipart/form-data` to `POST /api/files/upload` with `withCredentials: true` and `X-CSRF-Token`.
4. The global CSRF guard verifies the exact Origin, signed token, and browser-binding cookie; `requireAuth` then validates the JWT cookie, loads `req.user`, and confirms the token is user-bound.
5. `uploadMiddleware` (Multer) processes the single `file` field and enforces `MAX_FILE_SIZE_MB` (default 10 MB).
6. `fileService.storeEncryptedFile`:
   a. Sanitizes the original filename (metadata only).
   b. Encrypts the file buffer with AES-256-GCM (fresh 12-byte IV).
   c. Generates a server-side UUID filename with `.enc` extension.
   d. Ensures the storage directory exists and writes ciphertext to `STORAGE_DIR/<uuid>.enc`.
   e. Creates a `VaultFile` MongoDB document: originalFilename, mimeType, size, storageFilename, iv (hex), authTag (hex), owner (user ID).
   f. If MongoDB creation fails, deletes the ciphertext file from disk to avoid orphans.
7. Backend returns `{ success, message, data: { file: { id, originalFilename, mimeType, size, createdAt } } }` — IV, authTag, and storage path are omitted.
8. Frontend refreshes the file list.

### Download Workflow Step by Step
1. User clicks Download on a file in My Files; frontend calls `downloadFile(fileId)` → `GET /api/files/:id/download`.
2. `requireAuth` resolves the caller.
3. `fileService.downloadFile` loads the `VaultFile` document by ID:
   - Missing document → `404`.
   - `file.owner !== authenticated user id` → `403` (no file existence revealed).
4. Reads `STORAGE_DIR/<storageFilename>` from disk.
5. Decrypts with AES-256-GCM using stored IV and auth tag; `decipher.final()` verifies the tag.
   - Tampered ciphertext → `500` error (file not returned).
6. Returns plaintext buffer with headers:
   - `Content-Disposition: attachment; filename="<originalFilename>"`
   - `X-Content-Type-Options: nosniff`
   - `Cache-Control: no-store`
7. Frontend creates a blob URL, triggers a browser download with the original filename, then revokes the object URL.

### Delete Workflow
1. User clicks Delete on a file; confirms in a modal dialog.
2. Frontend calls `deleteFile(fileId)` → `DELETE /api/files/:id` with a CSRF token.
3. The CSRF guard validates Origin/token/binding; `requireAuth` resolves the caller and user binding.
4. `fileService.deleteFile` loads the document by ID:
   - Missing → `404`; wrong owner → `403`.
5. Deletes the ciphertext file from `STORAGE_DIR/<storageFilename>` (if it exists).
6. Deletes the `VaultFile` MongoDB document.
7. Returns `{ success, message }`; frontend refreshes the file list.

### File Metadata Stored in MongoDB (VaultFile model)
- `originalFilename` — sanitized user filename (metadata only, not a disk path)
- `mimeType` — MIME type from the upload request
- `size` — file size in bytes
- `storageFilename` — server-generated UUID `.enc` name
- `iv` — hex string of the 12-byte GCM IV
- `authTag` — hex string of the 16-byte GCM authentication tag
- `owner` — ObjectId reference to the `User` who uploaded the file
- `createdAt` / `updatedAt` — Mongoose timestamps

### Encrypted File Storage on Disk
- Directory: `backend/storage/` (relative or absolute via `STORAGE_DIR`, default `./storage`)
- Filename: `<uuid>.enc` (server-generated, not user-controlled)
- Content: AES-256-GCM ciphertext only; plaintext never written to disk
- Not mounted via `express.static` — no direct URL access to `.enc` files

### File Ownership Verification
- Every file operation (list, download, delete) resolves the document by ID and checks `file.owner === req.user.id`.
- List (`GET /api/files`): query filtered by `owner: req.user.id`, so a user only sees their own files.
- Download/Delete: `403` returned if the authenticated user is not the owner; `404` if the document does not exist (no distinction revealed).
- Cross-user access is denied without revealing whether the file exists.

### File Size Limits
- `MAX_FILE_SIZE_MB` environment variable (default `10`).
- Multer enforces the byte limit on the single `file` field.
- Oversized uploads are rejected by Multer before reaching the controller.
- Frontend pre-rejects empty (0 B) files in the upload queue.

### Path Safety
- Original filenames are sanitized for metadata only; they are never used to build disk paths.
- Disk filenames are server-generated UUIDs (`crypto.randomBytes`), not derived from user input.
- `filePath.js` provides a strict stored-filename pattern (`^[0-9a-f-]{36}\.enc$`) and a resolved-path containment check ensuring the resolved path stays within `STORAGE_DIR`.
- This prevents path traversal (e.g., `../` in filenames) and arbitrary file read/write.

### Why Downloaded Files Are Decrypted Originals
- The disk stores only AES-256-GCM ciphertext.
- On download, the server decrypts in memory and returns the plaintext buffer with `Content-Disposition: attachment`.
- The browser receives the original file bytes (original filename, original content), not ciphertext.
- The GCM tag is verified before returning, so tampered files are rejected rather than served as corrupted data.


---

## 7. ENCRYPTION LAB

### Purpose
The Encryption Lab is an authenticated demo page that exposes the same AES-256-GCM primitives used by the file encryption pipeline. Users can encrypt arbitrary plaintext, view the ciphertext/IV/auth tag, decrypt to recover the original text, and test tamper detection. It uses the same server-side `FILE_ENCRYPTION_KEY` as file storage — not a mock implementation.

### UI Components and Features
- **Plaintext input** (textarea): accepts original text to encrypt. Shows byte count against a 64 KB (`65,536 B`) limit.
- **Output format toggle:** Hex (default) or Base64. Resets the form when switched.
- **Encrypt button:** submits plaintext to `POST /api/encryption-lab/encrypt`.
- **Ciphertext display** (textarea): shows the encrypted output in the selected format.
- **IV input** (text): shows the 12-byte IV (24 hex chars when hex format).
- **Authentication Tag input** (text): shows the 16-byte auth tag (32 hex chars when hex format).
- **Recovered plaintext output** (read-only box): shows decrypted text after successful tag verification.
- **Simulate 1-Char Tamper button:** flips the first character of the ciphertext to demonstrate GCM rejection.
- **Decrypt button:** submits ciphertext + IV + auth tag to `POST /api/encryption-lab/decrypt`.
- **Status messages:** success/warning/danger banners with operation feedback.
- **Clear button:** resets all fields.

### Encrypt API Workflow
1. Frontend validates plaintext is non-empty and ≤ 64 KB.
2. POST `POST /api/encryption-lab/encrypt` with `{ plaintext, outputFormat: 'hex' | 'base64' }` (auth required via cookie).
3. Backend `encryptionLabController` → `encryptionLabService.encryptLabText`:
   a. Loads key from `FILE_ENCRYPTION_KEY`.
   b. Generates fresh 12-byte IV.
   c. Encrypts with AES-256-GCM.
   d. Returns `{ algorithm, format, ciphertext, iv, authTag, plaintextBytes, ciphertextBytes }`.
4. Frontend stores ciphertext, IV, auth tag; clears recovered plaintext.

### Decrypt API Workflow
1. Frontend requires ciphertext, IV, and auth tag all non-empty.
2. POST `POST /api/encryption-lab/decrypt` with `{ ciphertext, iv, authTag, inputFormat }` (auth required).
3. Backend `encryptionLabController` → `encryptionLabService.decryptLabText`:
   a. Loads key from `FILE_ENCRYPTION_KEY`.
   b. Decrypts with AES-256-GCM, verifying the auth tag.
   c. Returns `{ algorithm, plaintext, plaintextBytes }` on success.
   d. Tampered input → throws → `400 Authentication failed`.
4. Frontend displays recovered plaintext; shows "Verified Exact Match" badge if it matches the original plaintext.

### Ciphertext, IV, Authentication Tag, and Recovered Plaintext
- **Ciphertext:** the encrypted output (hex or base64). Changes with every encrypt call due to the fresh IV.
- **IV:** 12-byte nonce (24 hex chars). Required for decryption; must match the one used during encryption.
- **Authentication Tag:** 16-byte GCM tag (32 hex chars). Proves integrity; any modification causes decryption failure.
- **Recovered Plaintext:** the original text recovered after successful tag verification. Displayed only when decryption succeeds.

### Tamper Testing
- The "Simulate 1-Char Tamper" button modifies the first character of the ciphertext (e.g., 'a'→'b' or 'A'→'B').
- After tampering, clicking Decrypt causes the backend to reject with `400 Authentication failed` because the GCM tag no longer matches.
- This demonstrates that GCM detects ciphertext, IV, or tag modification.

### Relationship to the File Encryption System
- The Encryption Lab uses the **same** `fileCrypto.js` AES-256-GCM functions and the **same** `FILE_ENCRYPTION_KEY` as the file pipeline.
- It is a demonstration of the real encryption primitive, not a separate mock.
- Files uploaded to the vault are encrypted with the identical algorithm/key/IV/tag approach.
- The lab is limited to 64 KB text (demonstration), whereas file uploads are limited by `MAX_FILE_SIZE_MB` (default 10 MB) and handle binary data.


---

## 8. DATABASE DESIGN

### Collections
Two Mongoose models/collections are used: `users` and `vaultfiles`. No other collections exist. There is no audit-log or security-logs collection (Security Logs is frontend sample data only).

### User Model (`User.js` / `users` collection)
Fields:
- `name` — String, required, trimmed, minLength 2, maxLength 80.
- `email` — String, required, lowercase, trimmed, unique, maxLength 254.
- `passwordHash` — String, required, `select: false` (never returned in query results by default).
- `createdAt`, `updatedAt` — Mongoose `timestamps`.

No role field, no emailVerified field, no passwordReset token field. Authorization is ownership-based only.

### VaultFile Model (`VaultFile.js` / `vaultfiles` collection)
Fields:
- `originalFilename` — String, required (sanitized user filename, metadata only).
- `mimeType` — String, required.
- `size` — Number, required (bytes).
- `storageFilename` — String, required (server-generated UUID `.enc` name).
- `iv` — String, required (hex string of the 12-byte GCM IV).
- `authTag` — String, required (hex string of the 16-byte GCM authentication tag).
- `owner` — Schema.Types.ObjectId, required, ref `User` (the user who uploaded the file).
- `createdAt`, `updatedAt` — Mongoose `timestamps`.

No plaintext content field. No storage path field (path is derived from `STORAGE_DIR` + `storageFilename`).

### Relationships and Ownership
- `vaultfiles.owner` references `users._id` (one-to-many: one user can own many files).
- Every file query filters by `owner` so users only see their own files.
- Download/delete verify `file.owner === authenticated user id` before acting.
- No sharing, no admin roles, no collaborative ownership.

### Fields NOT Present (not invented)
- No `password` plaintext field.
- No `filePath` or `storagePath` field (derived at runtime from env `STORAGE_DIR`).
- No `downloadCount`, `lastAccessed`, or audit fields.
- No `encryptedFileSize` separate from `size` (size refers to plaintext size; ciphertext size is not separately stored).
- No security-logs or audit collection.


---

## 9. API DOCUMENTATION

### Response Envelopes
All responses use a consistent JSON envelope.

Success:
```json
{ "success": true, "message": "...", "data": { } }
```
Error:
```json
{ "success": false, "message": "..." }
```

Production 5xx errors are masked to `"Internal server error."` to avoid leaking internals.

---

### Health

| Field | Value |
|---|---|
| Method | `GET` |
| Route | `/api/health` |
| Auth | No |
| Purpose | Public diagnostics: service status, environment, uptime, MongoDB configured/connection state |
| Request fields | None |
| Response | `{ success, message, data: { service, status, environment, uptimeSeconds, timestamp, database: { configured, status } } }` |
| Errors | 500 if unable to determine health |

---

### Authentication

#### Register
| Field | Value |
|---|---|
| Method | `POST` |
| Route | `/api/auth/register` |
| Auth | No |
| Purpose | Create account; sets session cookie on success |
| Request fields | `{ name, email, password }` |
| Validation | name 2–80 chars; email ≤ 254 chars; password 8–128 chars; duplicate email rejected |
| Response success | `{ success, message, data: { user: { id, name, email } } }` + HTTP-only cookie set |
| Response error | 400 validation error; 409 duplicate email; 500 server error |

#### Login
| Field | Value |
|---|---|
| Method | `POST` |
| Route | `/api/auth/login` |
| Auth | No |
| Purpose | Authenticate; sets session cookie on success |
| Request fields | `{ email, password }` |
| Validation | email required; password required; login rejects passwords > 128 chars |
| Response success | `{ success, message, data: { user: { id, name, email } } }` + HTTP-only cookie set |
| Response error | 401 "Invalid credentials" (generic, no user enumeration) |

#### Logout
| Field | Value |
|---|---|
| Method | `POST` |
| Route | `/api/auth/logout` |
| Auth | No (clears cookie regardless) |
| Purpose | Clear the session cookie |
| Request fields | None |
| Response success | `{ success, message }` + cookie cleared |
| Response error | 500 server error |

#### Me
| Field | Value |
|---|---|
| Method | `GET` |
| Route | `/api/auth/me` |
| Auth | Yes (cookie JWT) |
| Purpose | Return current public user profile (used for session restoration) |
| Request fields | None |
| Response success | `{ success, message, data: { user: { id, name, email } } }` |
| Response error | 401 if not authenticated |

---

### Files (all require authentication via cookie)

#### Upload
| Field | Value |
|---|---|
| Method | `POST` |
| Route | `/api/files/upload` |
| Auth | Yes |
| Purpose | Encrypt and store a single file |
| Request | `multipart/form-data` with one non-empty file in the `file` field |
| Validation | single file; non-empty; size ≤ `MAX_FILE_SIZE_MB` (default 10 MB) |
| Response success | `{ success, message, data: { file: { id, originalFilename, mimeType, size, createdAt } } }` (IV/authTag/path omitted) |
| Response error | 400 missing/empty file or oversized; 401 unauthenticated; 500 server error |

#### List
| Field | Value |
|---|---|
| Method | `GET` |
| Route | `/api/files` |
| Auth | Yes |
| Purpose | List only the authenticated user's files, newest first |
| Request fields | None (query `owner` is enforced server-side from session) |
| Response success | `{ success, message, data: [ { id, originalFilename, mimeType, size, createdAt } ] }` |
| Response error | 401 unauthenticated; 500 server error |

#### Download
| Field | Value |
|---|---|
| Method | `GET` |
| Route | `/api/files/:id/download` |
| Auth | Yes |
| Purpose | Verify ownership, decrypt, return original bytes as attachment |
| Request fields | `:id` (MongoDB ObjectId) |
| Validation | `:id` must be valid ObjectId → 400 otherwise; file must exist → 404; caller must be owner → 403 |
| Response success | Plaintext buffer with headers: `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store` |
| Response error | 400 invalid ID; 404 missing file; 403 wrong owner; 500 tampered ciphertext |

#### Delete
| Field | Value |
|---|---|
| Method | `DELETE` |
| Route | `/api/files/:id` |
| Auth | Yes |
| Purpose | Verify ownership, remove ciphertext from disk, delete metadata |
| Request fields | `:id` (MongoDB ObjectId) |
| Validation | `:id` must be valid ObjectId → 400; file must exist → 404; caller must be owner → 403 |
| Response success | `{ success, message }` (disk file + MongoDB doc removed) |
| Response error | 400 invalid ID; 404 missing file; 403 wrong owner; 500 server error |

---

### Encryption Lab (both require authentication)

#### Encrypt
| Field | Value |
|---|---|
| Method | `POST` |
| Route | `/api/encryption-lab/encrypt` |
| Auth | Yes |
| Purpose | Encrypt up to 64 KB of UTF-8 text |
| Request fields | `{ plaintext, outputFormat? }` (`outputFormat`: `hex` default or `base64`) |
| Validation | plaintext required; ≤ 64 KB; format must be `hex` or `base64` |
| Response success | `{ success, message, data: { algorithm, format, ciphertext, iv, authTag, plaintextBytes, ciphertextBytes } }` |
| Response error | 400 validation; 401 unauthenticated; 500 server error |

#### Decrypt
| Field | Value |
|---|---|
| Method | `POST` |
| Route | `/api/encryption-lab/decrypt` |
| Auth | Yes |
| Purpose | Verify and decrypt ciphertext; tampering rejected |
| Request fields | `{ ciphertext, iv, authTag, inputFormat? }` (`inputFormat`: `hex` or `base64`) |
| Validation | all three required; format must be `hex` or `base64` |
| Response success | `{ success, message, data: { algorithm, plaintext, plaintextBytes } }` |
| Response error | 400 validation or authentication failure (tampered); 401 unauthenticated; 500 server error |


---

## 10. SECURITY FEATURES

### Implemented Protections

| Protection | Implementation |
|---|---|
| Password hashing | bcryptjs, 12 salt rounds; `passwordHash` stored with `select: false`; plaintext never logged/returned |
| JWT authentication | HS256 only (algorithm pinned); signed with `JWT_SECRET`; expiry `JWT_EXPIRES_IN`; verified in `requireAuth` middleware |
| Cookie security | HTTP-only (`httpOnly: true`); `secure` in production; `sameSite` configurable (`lax` dev / `none` prod); `path: /`; Axios `withCredentials: true` |
| AES-256-GCM | Node.js `crypto`; 32-byte key from `FILE_ENCRYPTION_KEY`; fresh 12-byte IV per call; 16-byte auth tag verified on decrypt |
| File ownership | Every list/download/delete checks `file.owner === authenticated user id`; list filtered by owner at DB level |
| Input validation | `validators.js` for auth (name/email/password lengths); Multer single-file + size limit; frontend pre-validation |
| Error handling | Centralized `errorHandler.js`; `AppError` operational errors; masked 5xx in production; no stack traces leaked |
| Path traversal protection | Server-generated UUID disk filenames; `filePath.js` strict pattern `^[0-9a-f-]{36}\.enc$` + resolved-path containment within `STORAGE_DIR`; original filenames sanitized, metadata only |
| Upload security | Multer single `file` field; `MAX_FILE_SIZE_MB` limit; empty (0 B) files rejected; ciphertext written to non-public dir |
| Storage configuration | `STORAGE_DIR` supports relative or absolute paths (Render example `/var/data/storage`); one resolved root for upload/download/delete; directory created safely; never statically served |
| CSRF protection | Signed, expiring token bound to HttpOnly `sv_csrf` cookie and user ID; exact `Origin` check; `X-CSRF-Token` required on unsafe methods; safe methods/preflight unaffected |
| Auth throttling | Per-IP login (10/15 min) and registration (5/15 min) via `express-rate-limit` |
| Secret management | All secrets via environment variables (`JWT_SECRET`, `FILE_ENCRYPTION_KEY`, `MONGO_URI`, `COOKIE_SAMESITE`, etc.); `.env` gitignored; no hardcoded secrets; no fallback/default encryption key |
| No client-side token storage | No JWT or file data in `localStorage`/`sessionStorage`; session restored from HTTP-only cookie via `GET /api/auth/me`; CSRF token cached in memory only |
| Secure download headers | `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store` |
| Security headers | Helmet applied to Express app |
| CORS | One exact configured origin (`CORS_ORIGIN`) with credentials enabled; no wildcard; `X-CSRF-Token` allowed |

### Missing Protections (not implemented)
| Protection | Status | Notes |
|---|---|---|
| Distributed / upload rate limiting | Missing | Basic per-IP auth limits exist, but uploads are not throttled and the default store is per process |
| Account lockout | Missing | No lockout after repeated failed logins |
| Multi-factor authentication (MFA) | Missing | Not implemented |
| Email verification | Missing | Not implemented |
| Password reset | Missing | Not implemented |
| Role-based access control (RBAC) | Missing | Ownership-based authorization only; no admin roles |
| File sharing / collaborative access | Missing | Not implemented |
| Key rotation / per-user data keys | Missing | Single server-side `FILE_ENCRYPTION_KEY` for all files |
| Malware scanning | Missing | Not implemented |
| Content-type inspection beyond upload MIME | Missing | MIME taken from request, stored as metadata |
| Streaming encryption | Missing | Uploads buffered in memory up to `MAX_FILE_SIZE_MB` |
| Persistent security audit logging | Missing | Security Logs page is frontend sample data only |
| Render disk / deployed CSRF verification | Pending | Code paths and local tests exist; real Render restart and Vercel → Render browser flow not yet verified |
| Automated frontend E2E/browser tests | Missing | No frontend unit or end-to-end test suite |

### Secret Management Notes
- Environment variable **names** used: `NODE_ENV`, `PORT`, `CORS_ORIGIN`, `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `COOKIE_NAME`, `COOKIE_SAMESITE`, `CSRF_COOKIE_NAME`, `CSRF_TOKEN_TTL_SECONDS`, `FILE_ENCRYPTION_KEY`, `MAX_FILE_SIZE_MB`, `STORAGE_DIR`, `VITE_API_BASE_URL`.
- No secret **values** are stored in this report or in version control. `.env` files are gitignored.
- `FILE_ENCRYPTION_KEY` must be exactly 64 hex characters (32 bytes); it is validated on first encryption/decryption without echoing the key, not at process startup.
- Losing `FILE_ENCRYPTION_KEY` makes all stored ciphertext permanently unrecoverable.


---

## 11. TESTING AND RESULTS

### Backend Tests
Test runner: `node --test` (Node.js built-in). Run with `cd backend && npm test`.

Seven test suites exist across five test files:

1. `tests/csrf.test.js` — Signed CSRF token utility + CSRF API protection
2. `tests/fileCrypto.test.js` — AES-256-GCM File Encryption & Path Safety
3. `tests/encryptionLab.test.js` — Encryption Lab Service + API Endpoints
4. `tests/fileRoutes.test.js` — File Encryption Storage & Ownership API
5. `tests/storageConfig.test.js` — Persistent file storage configuration

### What Each Test Suite Verifies

**csrf.test.js (12 tests):**
- Signed CSRF utility: valid browser/user-bound tokens accepted; expired, tampered, wrong-browser, and wrong-user tokens rejected.
- CSRF API: safe GET works without CSRF/Origin; token endpoint returns a signed token and HttpOnly binding cookie; missing/invalid/expired token, wrong Origin, and another browser's token are rejected; register/me/logout/login work with CSRF; anonymous token cannot be used for authenticated upload.

**fileCrypto.test.js (6 tests):**
- encrypts and decrypts text and binary payloads accurately
- generates a unique 12-byte IV for each encryption operation
- rejects tampered ciphertext
- rejects tampered authentication tag or IV
- rejects missing or invalid `FILE_ENCRYPTION_KEY`
- prevents path traversal and validates stored filenames

**encryptionLab.test.js (6 tests):**
- Encryption Lab Service: produces ciphertext differing from plaintext and round-trips in hex/base64; fresh 12-byte IV each call; rejects tampered ciphertext/IV/authTag; enforces plaintext presence and max 64 KB limit
- Encryption Lab API: unauthenticated requests receive 401; authenticated encrypt/decrypt work; tampered ciphertext returns 400

**fileRoutes.test.js (8 tests):**
- blocks unauthenticated access to all file endpoints
- rejects missing or empty file uploads
- stores only encrypted ciphertext on disk and hides internal crypto fields in metadata
- enforces file ownership on list, download, and delete across users
- decrypts uploaded binary content accurately with secure download headers
- rejects tampered ciphertext on disk during download
- returns 400 for invalid IDs and 404 for missing files
- deletes encrypted file from both disk and MongoDB

**storageConfig.test.js (4 tests):**
- uses a configured absolute `STORAGE_DIR` as the shared storage root
- resolves relative paths from the backend root while preserving absolute paths
- creates nested storage directories safely and idempotently
- resolves upload/download/delete filenames inside the configured root and rejects traversal

### Latest Known Test Results (Verified)
All backend tests were run against a live MongoDB connection in this environment:
- Total: **36 tests pass, 0 fail, 7 suites**, recorded `duration_ms 18215.1289`

Database-backed tests connect to MongoDB; they skip when `MONGO_URI` is absent.

### Frontend Checks
- `npm run lint` — **passed** (no ESLint errors)
- `npm run build` — **passed**; Vite v8.4.1 transformed 1669 modules; produced `dist/index.html`, `dist/assets/index-DIZDG7cz.css` (19.03 kB), `dist/assets/index-Bjqo72TT.js` (405.53 kB, 124.25 kB gzip)

### Tests NOT Performed
- No automated frontend unit test suite (Vitest/Jest not configured)
- No frontend browser automation / end-to-end tests (Playwright/Cypress not present)
- No load/performance testing
- No penetration testing
- No production deployment testing
- No test of a real Render Persistent Disk across an instance restart
- No browser test of the deployed Vercel → Render cookie/CSRF flow

---

## 12. LIMITATIONS AND FUTURE IMPROVEMENTS

### Missing Features
1. **Security Logs is sample data, not real persistent logging.** The `/security-logs` page renders `PREVIEW_SECURITY_LOGS` from `frontend/src/data/previewData.js`. No backend audit-log collection or log API exists. Authentication and file events are not persisted.
2. **No email verification, password reset, account lockout, or MFA.**
3. **Limited rate limiting.** Basic per-IP limits exist for login and registration, but uploads are not throttled, account lockout is absent, and the default in-memory limiter is not shared across server instances.
4. **No key rotation or per-user data keys.** A single `FILE_ENCRYPTION_KEY` encrypts all file payloads; rotating it would require re-encrypting existing files.
5. **No role-based access control.** Authorization is ownership-based only; no admin roles or sharing permissions.
6. **No malware scanning or content-type inspection.** MIME types come from the upload request and are stored as metadata.
7. **No streaming encryption.** Uploads are buffered in memory up to `MAX_FILE_SIZE_MB` (default 10 MB).
8. **No automated frontend tests.** Coverage is limited to backend tests plus frontend lint and production build.
9. **Persistent storage is configured but not deployment-verified.** `STORAGE_DIR` supports absolute paths and the Render example uses `/var/data/storage`, but file survival across a real Render restart must be tested with an attached disk.
10. **Cross-origin CSRF/cookies are configured but not deployment-verified.** Signed CSRF tokens, exact-origin checks, Secure cookies, and `SameSite=None` are implemented; the real Vercel → Render flow must be tested in a browser.
11. **Sample preview data remains in the client.** `frontend/src/data/previewData.js` is explicitly labeled as sample UI data.
12. **Some dashboard/profile preference controls are local UI state only** (session timeout, login alerts, strict integrity check toggles) and are not persisted to the server.

### Security Logs — Sample vs Real
The Security Logs page is **sample data only**. It displays static records from `previewData.js` (frontend-only). There is no persistent audit-log collection in MongoDB and no backend endpoint to write or read real security events. The page explicitly labels itself as "Sample Audit Preview."


---

## 13. DEMONSTRATION GUIDE

### Step-by-Step Live Demo Script

**Prerequisites:** Backend running on `http://localhost:5000` with `MONGO_URI`, `JWT_SECRET`, `FILE_ENCRYPTION_KEY` set; frontend running on `http://localhost:5173`.

1. **Open application**
   - Navigate to `http://localhost:5173`.
   - Observe the public Home page showing security features (Non-Public Storage Isolation, Authenticated Encryption Pipeline, Ownership-Based Access Control, GCM Integrity Verification, Security Audit Trail [Sample Data], Live API Health Diagnostics).

2. **Register / Login**
   - Click "Create Account" → Register page. Enter name (≥2 chars), email, password (≥8 chars), confirm password. Submit.
   - Observe account created and redirected to Dashboard (session cookie set).
   - Or: go to Login page, enter email/password, submit → redirected to Dashboard.

3. **Upload a sample file**
   - From Dashboard or navigation, go to Upload Files.
   - Drag a file into the dropzone or click to browse. The file appears in the queue.
   - Click "Encrypt & Upload". Observe progress bar and per-file status (Ready → Uploading → Encrypted).
   - Confirm success message: files encrypted with AES-256-GCM and stored securely.

4. **Show file listing**
   - Navigate to My Files. Observe the table listing your encrypted files with Original Filename, MIME Type, Size, Upload Date, Encryption (AES-256-GCM badge), and Download/Delete actions.
   - Explain: the listing comes from `GET /api/files`, filtered by owner. File metadata (name, size, mime) is shown; IV/authTag/storage path are intentionally hidden.

5. **Explain encrypted storage**
   - Explain: the actual file on disk is `backend/storage/<uuid>.enc` — ciphertext only, not the original file.
   - The IV and auth tag are stored as hex in MongoDB, not in the `.enc` file.
   - The storage directory is not served via `express.static`, so no direct URL access.

6. **Download original file**
   - Click Download on a file. The browser downloads the original file with its original name and content.
   - Explain: the server read the `.enc` ciphertext, decrypted it with AES-256-GCM using the stored IV and auth tag, verified the tag, and returned the plaintext bytes with `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`.
   - If the ciphertext were tampered on disk, the download would fail instead of returning corrupted data.

7. **Open Encryption Lab**
   - Navigate to Encryption Lab. Observe the plaintext input, ciphertext/IV/auth tag outputs, and recovered plaintext area.
   - Note: this uses the same backend `FILE_ENCRYPTION_KEY` and `fileCrypto.js` AES-256-GCM as the file pipeline — not a mock.

8. **Encrypt text**
   - Type a confidential message (e.g., "SecureVault demo plaintext") into Original Plaintext.
   - Keep format as Hex. Click Encrypt.
   - Observe: Ciphertext, IV (24 hex chars), and Authentication Tag (32 hex chars) are generated. Status shows bytes encrypted with a fresh 12-byte IV.

9. **Show ciphertext, IV, and authentication tag**
   - Point out the three values displayed. Explain each is required for decryption; the IV is fresh per call; the tag proves integrity.

10. **Decrypt and verify original text**
    - Click Decrypt. Observe the Recovered Plaintext shows the original message exactly, with a "Verified Exact Match" badge.
    - Explain: `decipher.final()` verified the GCM authentication tag before returning plaintext.

11. **Demonstrate tampering detection**
    - Click "Simulate 1-Char Tamper" (flips the first ciphertext character).
    - Click Decrypt again. Observe the error: "Authentication failed: tampered or invalid ciphertext, IV, or auth tag." (Backend returns 400.)
    - Explain: any change to ciphertext, IV, or tag causes GCM verification to fail; corrupted plaintext is never returned.

12. **Logout**
    - Navigate to Profile and click Sign Out.
    - Observe: session cookie cleared, redirected to Login page.
    - Explain: `POST /api/auth/logout` clears the HTTP-only cookie; since the cookie is HTTP-only, logout is server-side cookie clearing.


---

## 14. DEPLOYMENT READINESS

### What Is Required Before Deployment
1. Node.js installed (v20.19.0+ or >=22.12.0; verified with v24.12.0).
2. MongoDB accessible (local or Atlas) with `MONGO_URI` configured.
3. Backend `.env` created from `backend/.env.example` with all values filled in.
4. Frontend `.env` created from `frontend/.env.example` (`VITE_API_BASE_URL` pointing to the backend).
5. `backend/storage/` directory created (or `STORAGE_DIR` set to a private path).
6. `npm install` in both `backend/` and `frontend/`.

### Required Environment Variable NAMES (values must be set by deployer — never revealed here)
Backend (`backend/.env`):
- `NODE_ENV`
- `PORT`
- `CORS_ORIGIN`
- `MONGO_URI`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `COOKIE_NAME`
- `COOKIE_SAMESITE`
- `CSRF_COOKIE_NAME`
- `CSRF_TOKEN_TTL_SECONDS`
- `FILE_ENCRYPTION_KEY`
- `MAX_FILE_SIZE_MB`
- `STORAGE_DIR`

Frontend (`frontend/.env`):
- `VITE_API_BASE_URL`

### Production Configuration Requirements
- `NODE_ENV=production` (enables `secure` cookies and error masking).
- `CORS_ORIGIN` set to the production frontend origin (not `*` when credentials are used).
- `JWT_SECRET` must be a strong, high-entropy secret (minimum 16 chars enforced).
- `FILE_ENCRYPTION_KEY` must be exactly 64 hex characters (32 bytes); unique per deployment.
- `COOKIE_SAMESITE=none` recommended for cross-origin production frontend/backend with `secure: true`.
- `CSRF_COOKIE_NAME` defaults to `sv_csrf`; `CSRF_TOKEN_TTL_SECONDS` defaults to `3600` and is capped at 24 hours.
- Serve over HTTPS so `secure` cookies work and traffic is encrypted in transit.
- `STORAGE_DIR` must be outside any directory served by a web server; never inside a public/static root. Render example: mount a Persistent Disk at `/var/data` and set `STORAGE_DIR=/var/data/storage`.
- Back up `FILE_ENCRYPTION_KEY` separately from encrypted files; losing the key makes all stored files unrecoverable.

### Cookie / CORS / HTTPS Considerations (based on actual code)
- Cookies are HTTP-only; `secure` is `true` only when `NODE_ENV === 'production'` (so HTTPS is required in prod for cookies to be sent over secure channels).
- `sameSite` defaults to `lax` in development and `none` in production; `none` requires `secure: true` (HTTPS).
- CORS allows only the configured `CORS_ORIGIN` with `credentials: true` — not wildcard.
- Axios uses `withCredentials: true`, so cookies are sent cross-origin to the backend.
- Unsafe API requests require an exact `Origin` plus a signed CSRF token in `X-CSRF-Token`; the token is bound to an HttpOnly binding cookie and the authenticated user.

### Deployment Blockers
- MongoDB must be reachable; file/auth features depend on it. Without `MONGO_URI`, the server warns and continues but database-backed features fail. Atlas network access must allow the Render service.
- `FILE_ENCRYPTION_KEY` is required; no default/fallback exists. A missing or invalid key returns a configuration error on the first file/lab encryption or decryption; the process does not fail fast at startup.
- A real Render Persistent Disk is not attached or verified yet. Configure mount `/var/data` and `STORAGE_DIR=/var/data/storage`, then prove a file survives a restart/redeploy.
- The deployed Vercel → Render cookie and CSRF flow is not verified. Set the exact `CORS_ORIGIN`, `VITE_API_BASE_URL`, and HTTPS cookies, then test in a browser.
- No automated deployment scripts or CI/CD configuration present in the repository.
- No Dockerfile, docker-compose, or process manager (PM2) configuration present.
- This is explicitly **not** a production-hardened product (per README); it is a semester-project defense-in-depth baseline.

### Do Not Deploy Anything
This report documents deployment requirements only. No deployment action is taken as part of this task.


---

## 15. VIVA PREPARATION

25 likely university viva questions with technically correct, easy-to-understand answers. All answers reflect the actual implementation.

**Q1: What is SecureVault?**
A: A full-stack secure file storage system where users register, log in, and upload files that are encrypted with AES-256-GCM before being stored as ciphertext on the server. Only the file owner can download or delete their files.

**Q2: What is the technology stack?**
A: React 19 + Vite 8 frontend; Express 4 + Node.js backend; MongoDB with Mongoose 8; bcryptjs for password hashing; JWT (HS256) with HTTP-only cookies; Node.js `crypto` for AES-256-GCM.

**Q3: How does authentication work?**
A: Users register with name/email/password. Passwords are hashed with bcrypt (12 rounds). On login, a JWT is signed and set as an HTTP-only cookie. Subsequent requests send the cookie automatically; `requireAuth` middleware verifies it.

**Q4: Why HTTP-only cookies instead of localStorage?**
A: HTTP-only cookies cannot be read by JavaScript (`document.cookie`), which protects against XSS token theft. localStorage is accessible to any script running on the page.

**Q5: How is a user's session restored on refresh?**
A: The frontend calls `GET /api/auth/me` on app load, sending the HTTP-only cookie. If valid, the user profile is restored; otherwise the user is redirected to login.

**Q6: What encryption algorithm is used for files?**
A: AES-256-GCM (Galois/Counter Mode) via Node.js `crypto`. It provides both confidentiality and integrity (authenticated encryption).

**Q7: What are the key, IV, and auth tag sizes?**
A: Key = 32 bytes (256 bits); IV = 12 bytes (96 bits); Authentication tag = 16 bytes (128 bits).

**Q8: Why a fresh IV for every encryption?**
A: GCM requires a unique nonce per key. Reusing an IV with the same key weakens security. A fresh random IV also means identical files produce different ciphertext.

**Q9: Where is the encryption key stored?**
A: In the `FILE_ENCRYPTION_KEY` environment variable (64 hex characters = 32 bytes). It is read from the environment, never logged, never returned in API responses, and never sent to the frontend.

**Q10: Is the same key used for all files?**
A: Yes. A single server-side `FILE_ENCRYPTION_KEY` encrypts all file payloads. There is no per-user key or key rotation in the current implementation.

**Q11: How are encrypted files stored on disk?**
A: As `<uuid>.enc` files in `backend/storage/`. The filename is a server-generated UUID, not the user's filename. The directory is not served via `express.static`.

**Q12: What metadata is stored in MongoDB for each file?**
A: originalFilename, mimeType, size, storageFilename, iv (hex), authTag (hex), owner (user ObjectId), and timestamps. No plaintext content is stored.

**Q13: How is file ownership enforced?**
A: Every file operation resolves the document by ID and checks `file.owner === authenticated user.id`. Listing is filtered by owner at the database level. Cross-user access returns 403.

**Q14: What happens on file download?**
A: The server reads the `.enc` ciphertext, decrypts it with AES-256-GCM using the stored IV and auth tag, verifies the tag, and returns the original plaintext bytes as a download attachment with secure headers.

**Q15: How does the system detect tampering?**
A: The GCM authentication tag is verified on every decryption (`decipher.final()`). If ciphertext, IV, or tag is altered, decryption throws an error and the file/error is rejected — corrupted plaintext is never returned.

**Q16: What is the Encryption Lab?**
A: An authenticated demo page that uses the same AES-256-GCM functions and key as the file pipeline to encrypt/decrypt arbitrary text, show ciphertext/IV/auth tag, and test tamper detection.

**Q17: Is the Security Logs page real logging?**
A: No. It displays sample data from `frontend/src/data/previewData.js`. There is no backend audit-log collection or persistent logging API.

**Q18: What file upload limits exist?**
A: Single file in the `file` field; non-empty (0 B rejected); size limited by `MAX_FILE_SIZE_MB` (default 10 MB) via Multer.

**Q19: How is path traversal prevented?**
A: Disk filenames are server-generated UUIDs (not user-controlled). `filePath.js` enforces a strict stored-filename pattern and checks that the resolved path stays within `STORAGE_DIR`. Original filenames are sanitized and stored as metadata only.

**Q20: What security headers are set?**
A: Helmet applies common security headers. Download responses additionally set `X-Content-Type-Options: nosniff` and `Cache-Control: no-store`.

**Q21: What happens if the encryption key is lost?**
A: All stored ciphertext becomes permanently unrecoverable. The key should be backed up separately from encrypted files.

**Q22: What is not implemented (limitations)?**
A: No MFA, password reset, email verification, distributed/upload rate limiting, RBAC, key rotation, malware scanning, persistent audit logging, or frontend E2E tests. Basic per-IP login/registration throttling and signed CSRF protection are implemented.

**Q23: How are errors handled?**
A: Centralized `errorHandler.js` with `AppError` operational errors and stable codes for CSRF failures. Production 5xx messages are masked to "Internal server error." to avoid leaking internals.

**Q24: How was the system tested?**
A: Backend: `node --test` — 36 tests pass, 0 fail across 7 suites (CSRF utility/API, file crypto, encryption lab service + API, file routes, storage configuration). Frontend: ESLint lint passed; Vite production build passed.

**Q25: Is this production-ready?**
A: Not yet verified as production-ready. It is a semester-project defense-in-depth baseline with signed CSRF, basic auth throttling, and configurable persistent storage. The README explicitly states it is not production-hardened; a real Render Persistent Disk restart test and a browser test of the deployed Vercel → Render cookie/CSRF flow are still required, and MFA, key rotation, and audit logging are absent.


---

## 16. PRESENTATION CONTENT

Recommended 14-slide structure (12–15 slide target). Each slide includes title, key points, and suggested diagram/screenshot.

| # | Slide Title | Key Points | Suggested Diagram / Screenshot |
|---|---|---|---|
| 1 | Title Slide | Project name "SecureVault — Secure File Storage & Encryption System"; presenter name; university/semester; stack snapshot (React, Express, MongoDB, AES-256-GCM) | Project logo / title graphic |
| 2 | Problem Statement | Sensitive files stored in plaintext are vulnerable; owners need access control; passwords must be hashed; sessions must resist XSS; tampered files must be detected | Diagram: plaintext file on server vs encrypted file |
| 3 | Objectives & Scope | 8 objectives (auth, AES-256-GCM encryption, ownership enforcement, path safety, Encryption Lab, signed CSRF, configurable storage, documentation); scope in/out boundaries | Bullet list with checkmarks (in scope) and X (out of scope) |
| 4 | Technology Stack | Frontend: React 19, Vite 8, React Router, Axios, lucide-react; Backend: Express 4, Node.js, Mongoose 8, bcryptjs, jsonwebtoken, Multer, Helmet, CORS, express-rate-limit; DB: MongoDB | Layered stack diagram |
| 5 | System Architecture | Browser → Axios (withCredentials + CSRF header) → Express API (CSRF/Origin guard) → MongoDB + `STORAGE_DIR`; Mermaid flow; components and communication | Mermaid architecture diagram (from Section 3) |
| 6 | Authentication | Register/Login with bcrypt (12 rounds); JWT HS256 in HTTP-only cookie; `requireAuth` middleware; session restore via `GET /api/auth/me`; logout clears cookie | Sequence diagram: login → cookie set → API request |
| 7 | Encryption System (AES-256-GCM) | 32-byte key, 12-byte IV, 16-byte auth tag; fresh IV per call; GCM = confidentiality + integrity; key from `FILE_ENCRYPTION_KEY` env var | Diagram: plaintext → [AES-256-GCM + IV + tag] → ciphertext |
| 8 | File Management | Upload: encrypt → write `.enc` → save metadata; Download: verify ownership → decrypt → verify tag → return original; Delete: remove disk + MongoDB; ownership = 403 for others | Screenshot: My Files table |
| 9 | Encryption Lab | Encrypt/decrypt text; view ciphertext, IV, auth tag; 64 KB limit; Simulate 1-Char Tamper → 400 rejection; uses same key/code as file pipeline | Screenshot: Encryption Lab page |
| 10 | Database Design | `users` (name, email, passwordHash select:false); `vaultfiles` (originalFilename, mimeType, size, storageFilename, iv, authTag, owner); owner references user; no plaintext stored | ER diagram: users 1:N vaultfiles |
| 11 | API Endpoints | Health (public); CSRF token (optional auth, callable before login); Auth: register/login/logout/me; Files: upload/list/download/delete (auth+owner); Encryption Lab: encrypt/decrypt (auth); consistent JSON envelopes | Table of endpoints |
| 12 | Security Features | Implemented: bcrypt, JWT, HTTP-only cookie, AES-256-GCM, ownership, path safety, secure download headers, Helmet, exact-origin CORS, signed CSRF tokens, basic auth throttling, env secrets. Missing: MFA, key rotation, distributed/upload throttling, audit log, frontend E2E | Two-column table: Implemented vs Missing |
| 13 | Testing & Results | Backend: 36 tests pass / 0 fail across 7 suites (CSRF utility/API, fileCrypto, encryptionLab, fileRoutes, storageConfig); Frontend: lint passed, build passed; No frontend E2E; deployed disk/CSRF flow pending | Test results summary (36/36 pass) |
| 14 | Demo + Limitations + Q&A | Demo script recap; limitations (Security Logs = sample data, no key rotation, no RBAC); thank you / questions | Screenshot: app in action |

