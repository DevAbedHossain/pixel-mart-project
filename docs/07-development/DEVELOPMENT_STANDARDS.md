# PixelMart – Development Standards

> **Purpose:** How code is written, reviewed and committed.
> **Scope:** `client/` and `server/`. **Status:** `REC`. Tool names (linter, formatter) are fixed after D-01; commit-count or submission rules from the brief (D-13) override this.

## 1. Git
| Item | Standard |
|------|----------|
| Branches | `main` (deployable) · `feature/<module>-<short-name>` · `fix/<short-name>` |
| Commits | Conventional Commits: `feat(products): add seller product list` · types `feat, fix, docs, refactor, test, chore` |
| Size | One logical change per commit; no commented-out code or secrets |
| Merging | Pull request, CI green, self-review checklist below |

## 2. Code
| Area | Rule |
|------|------|
| Structure | Follow [PROJECT_STRUCTURE.md](../03-system-architecture/PROJECT_STRUCTURE.md); routes → controller → service → model |
| Naming | camelCase variables/functions, PascalCase components/classes, kebab-case file names (or framework convention, D-01) |
| Formatting | Formatter + linter run on commit and in CI |
| Types | Use static typing if the D-01 stack supports it |
| Errors | Throw `AppError` with codes from ERROR_HANDLING; never swallow errors |
| Config | Read env only through `config/`; never `process.env`-style access elsewhere |
| Money | Integer minor units; format only in the UI |
| Comments | Explain *why*, not *what* |

## 3. Pull Request Checklist
- [ ] Linked to a task ID from TASK_BREAKDOWN
- [ ] Server enforces role and ownership for new endpoints
- [ ] Input validated with an endpoint schema; unknown fields rejected
- [ ] Loading, empty, error and unauthorised states handled in new UI
- [ ] Tests added per TESTING_STRATEGY
- [ ] No secrets, console noise or unused code
- [ ] Docs updated if an API, rule or decision changed
