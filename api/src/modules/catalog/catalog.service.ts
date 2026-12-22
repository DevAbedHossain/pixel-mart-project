import type { Filter, Sort } from "mongodb";
import {
    productCollection,
    type CatalogItem,
    type CatalogPage,
    type CatalogQuery,
    type CatalogSort,
    type Product,
    type ServiceResult,
    type ValidationIssue,
} from "./catalog.model.ts";

/* ---------- Rules ---------- */

/** Pagination rules (API_STANDARDS.md §4, DATA_VALIDATION_RULES.md). */
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 48;

const SORT_VALUES: readonly CatalogSort[] = ["newest", "price_asc", "price_desc"];

/**
 * Accepted query keys. Search (`q`) and filters are added once D-02 confirms
 * them; until then they are rejected rather than silently ignored.
 */
const ALLOWED_QUERY_KEYS = ["page", "limit", "sort"];

/** Products buyers may see: active and not soft-deleted (BR-06, BR-07). */
const VISIBLE_FILTER: Filter<Product> = { status: "active", deletedAt: null };

/** `_id` is a tie-breaker so paging stays stable when values repeat. */
const SORT_ORDER: Record<CatalogSort, Sort> = {
    newest: { createdAt: -1, _id: -1 },
    price_asc: { "price.amount": 1, _id: 1 },
    price_desc: { "price.amount": -1, _id: -1 },
};

/** Only the fields a list needs. `file` (with its storageKey) is never read. */
const LIST_PROJECTION = {
    slug: 1,
    title: 1,
    price: 1,
    previewImages: { $slice: 1 },
    sellerId: 1,
    sellerName: 1,
} as const;

type ProductListRow = Pick<Product, "_id" | "slug" | "title" | "price" | "previewImages" | "sellerId" | "sellerName">;

/* ---------- Validation ---------- */

function parseWholeNumber(
    raw: unknown,
    field: string,
    fallback: number,
    issues: ValidationIssue[],
    max?: number
): number {
    if (raw === undefined) return fallback;

    const text = typeof raw === "string" ? raw.trim() : "";
    const value = Number(text);
    const valid = /^\d+$/.test(text) && Number.isSafeInteger(value) && value >= 1 && (max === undefined || value <= max);

    if (!valid) {
        issues.push({
            field,
            code: "INVALID_FIELD",
            message:
                max === undefined
                    ? `${field} must be a whole number of 1 or more.`
                    : `${field} must be a whole number from 1 to ${max}.`,
        });
        return fallback;
    }

    return value;
}

function parseSort(raw: unknown, issues: ValidationIssue[]): CatalogSort {
    if (raw === undefined) return "newest";

    if (typeof raw === "string" && (SORT_VALUES as readonly string[]).includes(raw)) {
        return raw as CatalogSort;
    }

    issues.push({ field: "sort", code: "INVALID_FIELD", message: `sort must be one of: ${SORT_VALUES.join(", ")}.` });
    return "newest";
}

/** Validates the query string and applies defaults. */
function parseCatalogQuery(query: Record<string, unknown>): { query: CatalogQuery; issues: ValidationIssue[] } {
    const issues: ValidationIssue[] = [];

    for (const key of Object.keys(query)) {
        if (!ALLOWED_QUERY_KEYS.includes(key)) {
            issues.push({ field: key, code: "UNKNOWN_FIELD", message: "Unknown query parameter." });
        }
    }

    return {
        query: {
            page: parseWholeNumber(query.page, "page", DEFAULT_PAGE, issues),
            limit: parseWholeNumber(query.limit, "limit", DEFAULT_LIMIT, issues, MAX_LIMIT),
            sort: parseSort(query.sort, issues),
        },
        issues,
    };
}

/* ---------- Mapping ---------- */

/** Maps a stored product to the public list item (no private fields). */
function toCatalogItem(row: ProductListRow): CatalogItem {
    return {
        id: String(row._id),
        slug: row.slug,
        title: row.title,
        price: row.price,
        previewImage: row.previewImages?.[0] ?? null,
        seller: { id: row.sellerId, name: row.sellerName },
    };
}

/* ---------- Service ---------- */

/** EP-16 · GET /api/v1/products — public, paginated list of visible products (FR-03). */
async function listProducts(rawQuery: Record<string, unknown>): Promise<ServiceResult<CatalogPage>> {
    const { query, issues } = parseCatalogQuery(rawQuery);

    if (issues.length > 0) {
        return {
            ok: false,
            status: 400,
            code: "VALIDATION_ERROR",
            message: "Some query parameters are invalid.",
            details: issues,
        };
    }

    const { page, limit, sort } = query;

    const [rows, total] = await Promise.all([
        productCollection
            .find<ProductListRow>(VISIBLE_FILTER, { projection: LIST_PROJECTION })
            .sort(SORT_ORDER[sort])
            .skip((page - 1) * limit)
            .limit(limit)
            .toArray(),
        productCollection.countDocuments(VISIBLE_FILTER),
    ]);

    return {
        ok: true,
        data: {
            items: rows.map(toCatalogItem),
            meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
        },
    };
}

export default {
    listProducts,
};
