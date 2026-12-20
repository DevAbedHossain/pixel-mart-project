# PixelMart – Requirements

> **Purpose:** The authoritative list of functional and non-functional requirements, with IDs used by every other document.
> **Scope:** All features. **Status:** Draft v0.2. Labels: see [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md#1-labels-used-in-every-document).

## 1. Functional Requirements

### 1.1 Assignment requirements (`REQ`)
| ID | Requirement | Role | Module | Priority | Open details |
|----|-------------|------|--------|----------|--------------|
| FR-01 | Users can register for an account | Visitor | M1 | D-02 | Fields, auth provider (D-01) |
| FR-02 | A registered user can become a seller | User | M3 | D-02 | Self-serve or approval (D-03) |
| FR-03 | Buyers can discover digital products | Buyer | M5 | D-02 | Search, filters, categories (D-02) |
| FR-04 | Buyers can purchase digital products | Buyer | M6, M7 | D-02 | Payment (D-04), delivery (D-05) |
| FR-05 | Sellers can manage their own products | Seller | M4 | D-02 | Fields, files, lifecycle (D-06, D-10) |
| FR-06 | An Admin role oversees the platform | Admin | M8 | D-02 | Powers (D-07) |
| FR-07 | The platform provides AI-based product recommendations | Buyer | M9 | D-02 | Scope, inputs, provider (D-11) |

### 1.2 Engineering recommendations (`REC`)
| ID | Recommendation | Supports |
|----|----------------|----------|
| FR-P01 | Login, logout and "current user" session check | FR-02, FR-04, FR-05 |
| FR-P02 | Buyers can re-download purchased products from a Library page | FR-04 |
| FR-P03 | Sellers can see their own sales | FR-05 |
| FR-P04 | Visitors can browse products without signing in | FR-03 |

## 2. Non-Functional Requirements
**`REQ`:** C-03 six collections; C-05 AI feature. All others pending the brief.

| ID | Category | Recommendation (`REC`) | Measure |
|----|----------|------------------------|---------|
| NFR-P01 | Security | Every role and ownership check enforced on the server | AC-05, AC-08, AC-16 pass via direct API calls |
| NFR-P02 | Security | Product files reachable only by buyers with a paid order | AC-14 passes |
| NFR-P03 | Responsiveness | Usable at 360px, 768px and 1280px widths | No horizontal scroll; all actions reachable |
| NFR-P04 | Accessibility | WCAG 2.1 AA contrast; keyboard-operable controls | Automated audit has no contrast errors |
| NFR-P05 | Resilience | Every data view handles loading, empty, error, unauthorised states | Checked per page in PAGE_STRUCTURE |
| NFR-P06 | Performance | Product list API responds in under 500 ms for one page of 12 items | Measured in staging |
| NFR-P07 | Secrets | No secret keys in the client bundle or repository | CI secret scan passes |

## 3. Scope Classification
| Group | Items | Label |
|-------|-------|-------|
| Mandatory | Expected: FR-01 to FR-07, C-03 | `OPEN D-02` |
| Optional | Unknown | `OPEN D-02` |
| Challenge | Unknown | `OPEN D-02` |
| Out of scope | Any feature not listed above | `REC` |

## 4. Traceability
| Requirement | Business rules | Workflow | Acceptance criteria |
|-------------|----------------|----------|---------------------|
| FR-01 | BR-01, BR-02 | AUTHENTICATION_FLOW | AC-01 to AC-03 |
| FR-02 | BR-03 | SELLER_ONBOARDING_FLOW | AC-04, AC-05 |
| FR-03 | BR-07 | — | AC-09 to AC-11 |
| FR-04 | BR-08 to BR-12 | ORDER_AND_PAYMENT_FLOW, DIGITAL_DOWNLOAD_FLOW | AC-12 to AC-15, AC-15a to AC-15c |
| FR-05 | BR-04 to BR-06 | PRODUCT_LIFECYCLE | AC-06 to AC-08 |
| FR-06 | BR-13 | — | AC-16, AC-17 |
| FR-07 | BR-14 | AI_RECOMMENDATION_FLOW | AC-18 |
