# PixelMart – Environment Configuration

> **Purpose:** Every environment variable, where it lives and how it is protected.
> **Scope:** Local, staging, production. **Status:** `REC`. Provider-specific variables are named after D-01, D-04, D-11, D-12 close; the generic names below are placeholders.

## 1. Environments
| Env | Purpose | Data | Payments |
|-----|---------|------|----------|
| `local` | Development | Local or dev database | Provider test mode |
| `staging` | Pre-release checks | Separate database | Test mode |
| `production` | Live | Production database | Per D-04 (test or live) |

## 2. Server Variables (`api/.env`, never committed)
| Variable | Example | Required | Notes |
|----------|---------|----------|-------|
| `NODE_ENV` or equivalent | `production` | yes | Runtime per D-01 |
| `PORT` | `5000` | yes | |
| `CLIENT_ORIGIN` | `https://pixelmart.example` | yes | CORS + Origin check |
| `MONGODB_URL` | `mongodb+srv://…` | yes | MongoDB connection string |
| `DB_NAME` | `pixelmartDB` | no | Database name |
| `SESSION_SECRET` | 32+ random bytes | yes | Signs session tokens |
| `SESSION_TTL` | `1d` | no | Default 1 day |
| `AUTH_PROVIDER_*` | — | if D-01 | External auth provider keys |
| `PAYMENT_SECRET_KEY` | — | yes | D-04 |
| `PAYMENT_WEBHOOK_SECRET` | — | yes | Verifies webhook signatures |
| `STORAGE_*` (bucket, keys, region) | — | yes | D-12; separate public and private areas |
| `DOWNLOAD_URL_TTL_SECONDS` | `600` | no | D-05 |
| `AI_API_KEY`, `AI_MODEL` | — | yes | D-11 |
| `AI_TIMEOUT_MS` | `5000` | no | |
| `LOG_LEVEL` | `info` | no | |
| `TRUST_PROXY` | `1` | if behind a proxy | Correct client IP for rate limits |
| `COOKIE_SAMESITE` | `lax` | no | `none` only for cross-site hosting (D-13) |
| `UPLOAD_TOKEN_TTL_SECONDS` | `3600` | no | `fileUploadId` lifetime (S-16) |

## 3. Client Variables (public, bundled)
| Variable | Example | Notes |
|----------|---------|-------|
| `API_BASE_URL` | `https://api.pixelmart.example/api/v1` | Prefix per build tool (D-01) |
| `PAYMENT_PUBLIC_KEY` | — | Only if the provider needs a publishable key |

**Rule:** client variables are visible to anyone. No secret ever goes in the client.

## 4. Practices
- Commit `api/.env.example` and `client/.env.example` with names only, no values.
- `.env*` (except examples) in `.gitignore`.
- The server validates all required variables at startup and exits with a clear message if one is missing.
- Production secrets are stored in the hosting platform's secret settings (D-13), not in files.
