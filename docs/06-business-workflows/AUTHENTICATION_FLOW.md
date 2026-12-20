# PixelMart – Authentication Flow

> **Purpose:** System behaviour for register, login, session check and logout.
> **Scope:** M1 (FR-01, FR-P01). Mechanism: [AUTHENTICATION_AND_AUTHORIZATION.md](../03-system-architecture/AUTHENTICATION_AND_AUTHORIZATION.md). **Status:** `REC`; provider `OPEN D-01` (this flow assumes the server handles credentials; with an external provider, steps 2–3 become "verify provider token").

## 1. Register and Login
```mermaid
sequenceDiagram
  participant C as Client
  participant API as API server
  participant DB as Database
  C->>API: POST /auth/register {name, email, password}
  API->>API: rate limit, validate
  API->>DB: email exists?
  alt exists
    API-->>C: 409 CONFLICT
  else new
    API->>API: hash password
    API->>DB: create user (role = buyer)
    API-->>C: 201 user + Set-Cookie session
  end
  C->>API: POST /auth/login {email, password}
  API->>DB: find user by email
  API->>API: compare hash
  alt mismatch or unknown
    API-->>C: 401 UNAUTHENTICATED (same message)
  else ok
    API-->>C: 200 user + Set-Cookie session
  end
```

## 2. Session Check and Logout
| Step | Behaviour |
|------|-----------|
| App start | Client calls `GET /auth/me`; 200 → store user in memory; 401 → treat as visitor |
| Protected request | Cookie sent automatically; server loads user and current role |
| Session expired | API returns 401; client clears user and redirects to `/login?next=` |
| Logout | `POST /auth/logout` clears cookie; client clears user and goes to `/` |

## 3. Rules
- New accounts start as `buyer` (BR-03: seller only via onboarding). Admin creation: `OPEN D-14`.
- Login errors never reveal whether the email exists.
- Rate limit: 10 attempts / 15 min / IP on register and login.
