# PixelMart – Task Breakdown

> **Purpose:** Implementation tasks by phase, each traceable to requirements and checkable when done.
> **Scope:** Phases in [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md). **Status:** `REC`. Tasks marked *blocked* wait on the listed decision. Size: S (< ½ day) · M (≈1 day) · L (2+ days).

## P0 Unblock
- [ ] T-001 Add brief to `reference/`; re-verify all `REQ` items · S
- [ ] T-002 Resolve D-09 and complete 04-database mapping and schemas · M · *blocked D-09*
- [ ] T-003 Record D-01, D-02 in ARCHITECTURE_DECISIONS · S

## P1 Foundation
- [ ] T-101 Scaffold `api/` per PROJECT_STRUCTURE · M (folder layout done 2026-12-21; packages, config and code not yet)
- [ ] T-102 Scaffold `client/` with layouts and router · M · *blocked D-01 (frontend)*
- [ ] T-103 Config loader with env validation · S
- [ ] T-104 Error handler, `AppError`, request ID, logger · S
- [ ] T-105 Design tokens and base components (Button, fields, Toast, Skeleton, EmptyState, ErrorState) · M · *blocked D-08*
- [ ] T-106 CI pipeline (lint, test, build, secret scan) · S · *blocked D-13*

## P2 Identity (M1, M2)
- [ ] T-201 EP-01–EP-04 auth endpoints + rate limit · M · FR-01, AC-01–03
- [ ] T-202 `authenticate`, `requireRole` middleware · S · NFR-P01
- [ ] T-203 Register/login pages, `/auth/me` bootstrap, route guards · M
- [ ] T-204 EP-05–EP-06 profile · S

## P3 Selling (M3, M4)
- [ ] T-301 Onboarding endpoint + page · M · FR-02, AC-04–05 · *blocked D-03*
- [ ] T-302 Upload endpoint with type/size checks, public + private storage · L · *blocked D-06, D-12*
- [ ] T-303 Seller product CRUD EP-09–EP-13 with ownership filter · M · FR-05, AC-06–08
- [ ] T-304 Seller dashboard, product table, product form · L
- [ ] T-305 Seller sales EP-15 + page · M · FR-P03

## P4 Discovery (M5)
- [ ] T-401 EP-16–EP-17 with pagination and visibility rules · M · FR-03, AC-09–10
- [ ] T-402 Home, product list, product detail pages · L
- [ ] T-403 Search and filters · M · AC-11 · *blocked D-02*

## P5 Buying (M6, M7)
- [ ] T-501 Payment adapter + EP-18 checkout with idempotency · L · AC-12, AC-15a/b · *blocked D-04*
- [ ] T-502 EP-21 webhook: signature, conditional status update · M · S-05, E-07
- [ ] T-503 Checkout and payment result pages (polling) · M
- [ ] T-504 EP-19–EP-20 orders + Orders page · S
- [ ] T-505 EP-22–EP-23 library and signed download links · M · AC-13–14 · *blocked D-05*
- [ ] T-506 Library page with DownloadButton · S

## P6 Admin and AI (M8, M9)
- [ ] T-601 Admin endpoints and pages · L · FR-06, AC-16–17 · *blocked D-07*
- [ ] T-602 AI adapter, cache, fallback, EP-24 · M · FR-07, AC-18 · *blocked D-11*
- [ ] T-603 RecommendationStrip on home and product detail · S

## P7 Hardening · P8 Release
- [ ] T-701 All must-have tests in TESTING_STRATEGY §2 · M
- [ ] T-702 Responsive and accessibility pass · M
- [ ] T-703 README per README_PLAN · S
- [ ] T-801 Production deploy per DEPLOYMENT_PLAN · M · *blocked D-13*
- [ ] T-802 Smoke test production; submit · S
