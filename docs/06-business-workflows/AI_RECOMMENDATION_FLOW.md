# PixelMart – AI Recommendation Flow

> **Purpose:** How AI recommendations are produced and shown safely.
> **Scope:** M9 (FR-07). **Status:** The feature is `REQ` (C-05); **what is recommended, from which inputs, by which provider, to whom and where is `OPEN D-11`**. This document fixes only the safe integration pattern (`REC`, ADR-09) that any D-11 choice will use.

## 1. Flow
```mermaid
sequenceDiagram
  participant C as Client
  participant API as API server
  participant Cache as Cache (optional)
  participant DB as Database
  participant AI as AI service (D-11)
  C->>API: GET /recommendations?context=home
  API->>Cache: cached result for (user/context)?
  alt hit
    API-->>C: 200 {source: ai, items}
  else miss
    API->>DB: load candidate products (visible only) + inputs per D-11
    API->>AI: request (product data only, timeout 5 s)
    alt AI ok
      AI-->>API: ranked product IDs
      API->>API: keep only IDs that exist and are visible
      API->>Cache: store (TTL 1 h)
      API-->>C: 200 {source: ai, items}
    else timeout / error
      API->>DB: fallback list (e.g. newest)
      API-->>C: 200 {source: fallback, items}
    end
  end
```

## 2. Rules (`REC`)
| Rule | Why |
|------|-----|
| AI is called only from the server; API key in server env | S-14 |
| Send product data and, only if D-11 allows, anonymised behaviour signals; never emails or names | S-15, privacy |
| The AI returns product IDs; the server builds the response from the database | Prevents invented products |
| Output filtered to visible products; buyer's owned products excluded (if D-04 forbids repeats) | BR-07 |
| Timeout 5 s, then fallback | E-09 |
| Cache results in server memory (not a database collection, so C-03 is unaffected) to limit cost and latency | Cost |
| UI shows the strip only when items exist; no error shown to users on fallback | UX |

## 3. Decisions Needed (D-11)
- [ ] What is recommended (similar products, personalised, both)
- [ ] Inputs (product metadata, purchase history, browsing)
- [ ] AI provider / model and cost limits
- [ ] Visible to visitors or signed-in users only
- [ ] Placement (home, product detail, library)
