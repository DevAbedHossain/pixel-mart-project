# PixelMart – Project Overview

> **Purpose:** Single entry point to the PixelMart documentation: what the product is, who uses it, the labels and terms every document uses.
> **Scope:** Whole project. **Status:** Draft v0.2. The assignment brief ([reference/assignment-requirements.md](../../reference/assignment-requirements.md)) is still empty, so every `REQ` item comes from the project owner's instructions and must be re-verified against the brief.

## 1. Labels (used in every document)
| Label | Meaning |
|-------|---------|
| `REQ` | Assignment requirement, as stated by the project owner. Verify against the brief. |
| `REC` | Engineering recommendation. Not binding until approved. |
| `OPEN D-xx` | Unresolved decision, tracked in [ARCHITECTURE_DECISIONS.md](../03-system-architecture/ARCHITECTURE_DECISIONS.md). Not decided anywhere else. |
| `BLOCKING` | An open decision that prevents work in that area from being finalised |

## 2. Purpose
`REQ` PixelMart is a multi-vendor marketplace for digital products. Sellers list digital products; buyers discover, purchase and download them.

## 3. Stakeholders and Roles
| Role | Description | Label |
|------|-------------|-------|
| Visitor | Not signed in; can browse (`REC`, D-02) | `REC` |
| Buyer | Registered user who discovers and purchases products | `REQ` |
| Seller | Registered user who lists and manages their own products | `REQ` |
| Admin | Oversees the platform; powers are `OPEN D-07` | `REQ` |
| Assessor | Reviews and grades the submission | `REQ` |

Full permission matrix: [USER_ROLES_AND_PERMISSIONS.md](USER_ROLES_AND_PERMISSIONS.md).

## 4. Glossary
| Term | Definition |
|------|------------|
| User | Any registered account, whatever its role |
| Product | A digital item listed by one seller, with metadata, a price, preview media and a product file |
| Preview | Public media shown in listings and product pages |
| Product file | The paid deliverable. Never public. |
| Order | A record that a buyer bought one or more products (cart vs single: `OPEN D-04`) |
| Payment | The provider-side transaction that confirms an order |
| Download link | A short-lived, authorised URL to a product file (`REC`) |
| Library | The list of products a buyer has purchased (`REC`, FR-P02) |

## 5. Constraints
| ID | Constraint | Label |
|----|------------|-------|
| C-01 | Separate `client/` (frontend) and `api/` (backend) applications | `REQ` |
| C-02 | No application code before documentation is approved | `REQ` |
| C-03 | **Exactly six database collections** (mandatory). Which six is not defined | `REQ` · `BLOCKING D-09` |
| C-04 | Tech stack, auth provider, hosting, deadline | `OPEN D-01`, `D-13` |
| C-05 | An AI recommendation feature is part of the project | `REQ` · details `OPEN D-11` |

## 6. Repository Structure
| Path | Purpose |
|------|---------|
| `client/` | Frontend application (not started) |
| `api/` | Backend application: runs (Express 5 + TypeScript + MongoDB), health route only, no features yet |
| `docs/` | This documentation package |
| `reference/` | Original assignment brief (source of truth) |

## 7. Document Map
| Folder | Contents |
|--------|----------|
| [01-project-discovery](.) | Requirements, modules, roles, business rules, acceptance criteria |
| [02-product-design](../02-product-design/) | Design system, sitemap, pages, user flows, components |
| [03-system-architecture](../03-system-architecture/) | Architecture, structure, auth, security, **decision register** |
| [04-database](../04-database/) | Data design, schemas, relationships, indexes, validation |
| [05-api-design](../05-api-design/) | API standards, endpoints, contracts, errors |
| [06-business-workflows](../06-business-workflows/) | Auth, onboarding, product, order/payment, download, AI flows |
| [07-development](../07-development/) | Standards, environment, testing, roadmap, tasks |
| [08-deployment](../08-deployment/) | Deployment, CI/CD, monitoring, README plan |
