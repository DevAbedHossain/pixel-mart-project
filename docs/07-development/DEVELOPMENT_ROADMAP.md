# PixelMart – Development Roadmap

> **Purpose:** Build phases, the decisions each phase needs, and delivery risks.
> **Scope:** From documentation approval to submission. **Status:** `REC`. Durations are relative; the deadline is `OPEN D-01`.

## 1. Phases
| Phase | Modules | Output | Gate: decisions needed before starting |
|-------|---------|--------|----------------------------------------|
| P0 Unblock | — | Brief added; docs re-verified | Brief provided; **D-09**, D-01, D-02 |
| P1 Foundation | — | Both apps scaffolded, config, CI, error handling, design tokens | D-01, D-08, D-13 |
| P2 Identity | M1, M2 | Register, login, session, guards | D-14 |
| P3 Selling | M3, M4 | Onboarding, product CRUD, uploads | D-03, D-06, D-10, D-12 |
| P4 Discovery | M5 | List, detail, search/filters | D-02 |
| P5 Buying | M6, M7 | Checkout, webhook, library, downloads | D-04, D-05 |
| P6 Admin and AI | M8, M9 | Admin features, recommendations | D-07, D-11 |
| P7 Hardening | All | Must-have tests, responsive and accessibility pass, README | — |
| P8 Release | — | Production deploy, submission | D-13 |

```mermaid
gantt
  dateFormat X
  axisFormat %s
  section Phases
  P0 Unblock      :p0, 0, 1
  P1 Foundation   :p1, after p0, 2
  P2 Identity     :p2, after p1, 2
  P3 Selling      :p3, after p2, 3
  P4 Discovery    :p4, after p3, 2
  P5 Buying       :p5, after p4, 3
  P6 Admin and AI :p6, after p5, 3
  P7 Hardening    :p7, after p6, 2
  P8 Release      :p8, after p7, 1
```
Units are relative effort, not calendar days.

## 2. Delivery Risks
| ID | Risk | Impact | Likelihood | Mitigation |
|----|------|--------|------------|------------|
| R-01 | Brief still missing; requirements may change | High | High | Phase P0 gate; nothing built before it |
| R-02 | Six-collection mapping (D-09) forces model changes | High | Medium | Finalise 04-database before P2 |
| R-03 | Payment integration slower than planned | High | Medium | Decide D-04 early; adapter pattern; test mode first |
| R-04 | Large files hit upload/storage limits | Medium | Medium | Decide D-06, D-12 before P3 |
| R-05 | AI provider cost, latency or outage | Medium | Medium | Timeout, cache, fallback (ADR-09) |
| R-06 | Scope creep beyond the brief | Medium | Medium | Only FR/REC items in REQUIREMENTS; new ideas go to D-02 |
