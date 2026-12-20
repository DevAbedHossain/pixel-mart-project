# PixelMart – CI/CD Strategy

> **Purpose:** The automated checks every change goes through and how deployment is triggered.
> **Scope:** Both apps. **Status:** `REC`. CI platform is **`OPEN D-13`**.

## 1. Pipeline
```mermaid
flowchart LR
  PR[Pull request] --> L[Install + lint + format check]
  L --> T[Unit + integration tests]
  T --> B[Build client and server]
  B --> S[Secret scan + dependency audit]
  S --> OK{All green?}
  OK -- no --> X[Block merge]
  OK -- yes --> M[Merge to main]
  M --> DS[Deploy staging] --> E2E[E2E tests] --> DP[Deploy production]
```

## 2. Jobs
| Job | Runs on | Fails when |
|-----|---------|------------|
| Lint / format | PR, `main` | Any lint error |
| Unit + integration | PR, `main` | Any failing test; must-have tests in TESTING_STRATEGY §2 |
| Build | PR, `main` | Build error |
| Secret scan | PR, `main` | Any detected secret (NFR-P07) |
| Dependency audit | PR, weekly | High or critical vulnerability |
| Deploy staging | `main` | — |
| E2E | After staging deploy | Any UF test fails |
| Deploy production | After E2E (manual approval `REC`) | — |

## 3. Rules
- `client/` and `server/` jobs run only when their folder changed (path filters).
- CI uses its own test database and provider test keys stored as CI secrets.
- No deploy from a branch other than `main`.
