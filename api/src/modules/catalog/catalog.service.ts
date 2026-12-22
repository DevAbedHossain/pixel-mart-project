import { randomBytes } from "node:crypto";
import { MongoServerError, ObjectId, type Filter, type Sort } from "mongodb";
import type { AuthUser } from "../identity/auth.guard.ts";
import { categoryCollection } from "../category/category.model.ts";
import { toSlug } from "../category/category.service.ts";
import {
    FILE_TYPES,
    PRODUCT_STATUSES,
    productCollection,
    type CatalogItem,
    type CatalogQuery,
    type CatalogSort,
    type FileType,
    type ManagedProductView,
    type Money,
    type Paged,
    type Product,
    type ProductStatus,
    type ServiceResult,
    type ValidationIssue,
} from "./catalog.model.ts";

/* ---------- Rules ---------- */

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 48;

const CURRENCY = "BDT";
/** SSLCommerz does not accept payments under 10 taka. */
const PRICE_MIN = 10;
const PRICE_MAX = 1_000_000;
const FILE_SIZE_MAX = 5 * 1024 ** 3; // 5 GB
const PREVIEW_MAX = 6;
const TAGS_MAX = 10;

const SORT_VALUES: readonly CatalogSort[] = ["newest", "price_asc", "price_desc"];

/** Products buyers may see: approved and not deleted. */
const VISIBLE_FILTER: Filter<Product> = { status: "approved", deletedAt: null };

/** `_id` is a tie-breaker so paging stays stable when values repeat. */
const SORT_ORDER: Record<CatalogSort, Sort> = {
    newest: { createdAt: -1, _id: -1 },
    price_asc: { "price.amount": 1, _id: 1 },
    price_desc: { "price.amount": -1, _id: -1 },
};

/** Only the fields a card needs. `file` (with its private link) is never read. */
const LIST_PROJECTION = {
    slug: 1,
    name: 1,
    category: 1,
    thumbnail: 1,
    price: 1,
    discountPrice: 1,
    rating: 1,
    sellerId: 1,
    sellerName: 1,
} as const;

type ProductListRow = Pick<
    Product,
    "_id" | "slug" | "name" | "category" | "thumbnail" | "price" | "discountPrice" | "rating" | "sellerId" | "sellerName"
>;

/** Fields a seller sends when adding or updating a product. */
const PRODUCT_FIELDS = [
    "name",
    "categoryId",
    "shortDescription",
    "description",
    "thumbnail",
    "previewImages",
    "fileUrl",
    "fileType",
    "fileSize",
    "price",
    "discountPrice",
    "tags",
] as const;

/** Fields the server owns. Sending them is refused, not ignored. */
const PROTECTED_FIELDS = ["status", "rejectionReason", "sellerId", "sellerName", "slug", "totalSales", "rating"];

/** Changing any of these sends an approved product back to pending for re-approval. */
const IMPORTANT_FIELDS: readonly ProductInputKey[] = [
    "name",
    "categoryId",
    "shortDescription",
    "description",
    "thumbnail",
    "previewImages",
    "fileUrl",
    "fileType",
];

/** Moves an admin may make from each status. */
const ADMIN_TRANSITIONS: Record<ProductStatus, ProductStatus[]> = {
    pending: ["approved", "rejected", "archived"],
    approved: ["rejected", "archived"],
    rejected: ["approved", "archived"],
    archived: ["approved"],
};

type ProductInputKey = (typeof PRODUCT_FIELDS)[number];

interface ProductInput {
    name: string;
    categoryId: ObjectId;
    shortDescription: string;
    description: string;
    thumbnail: string;
    previewImages: string[];
    fileUrl: string;
    fileType: FileType;
    fileSize: number;
    price: number;
    discountPrice: number | null;
    tags: string[];
}

const fail = (status: number, code: string, message: string, details?: ValidationIssue[]): ServiceResult<never> => ({
    ok: false,
    status,
    code,
    message,
    ...(details?.length ? { details } : {}),
});

const invalid = (details: ValidationIssue[], message = "Some fields are invalid.") =>
    fail(400, "VALIDATION_ERROR", message, details);

/* ---------- Small helpers ---------- */

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseId(id: unknown): ObjectId | null {
    return typeof id === "string" && /^[a-f0-9]{24}$/i.test(id) ? new ObjectId(id) : null;
}

function isHttpUrl(value: unknown): value is string {
    if (typeof value !== "string" || value.length > 2048) return false;
    try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
    } catch {
        return false;
    }
}

/** Taka amount with at most two decimals → paisa. */
function toMinor(taka: number): Money {
    return { amount: Math.round(taka * 100), currency: CURRENCY };
}

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const isDuplicateKey = (err: unknown) => err instanceof MongoServerError && err.code === 11000;

/* ---------- Query validation ---------- */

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

function rejectUnknownKeys(query: Record<string, unknown>, allowed: string[], issues: ValidationIssue[]): void {
    for (const key of Object.keys(query)) {
        if (!allowed.includes(key)) issues.push({ field: key, code: "UNKNOWN_FIELD", message: "Unknown query parameter." });
    }
}

function parseSort(raw: unknown, issues: ValidationIssue[]): CatalogSort {
    if (raw === undefined) return "newest";
    if (typeof raw === "string" && (SORT_VALUES as readonly string[]).includes(raw)) return raw as CatalogSort;

    issues.push({ field: "sort", code: "INVALID_FIELD", message: `sort must be one of: ${SORT_VALUES.join(", ")}.` });
    return "newest";
}

function parseStatusFilter(raw: unknown, issues: ValidationIssue[]): ProductStatus | undefined {
    if (raw === undefined) return undefined;
    if (typeof raw === "string" && (PRODUCT_STATUSES as readonly string[]).includes(raw)) return raw as ProductStatus;

    issues.push({ field: "status", code: "INVALID_FIELD", message: `status must be one of: ${PRODUCT_STATUSES.join(", ")}.` });
    return undefined;
}

/** Validates the public catalog query string and applies defaults. */
function parseCatalogQuery(query: Record<string, unknown>): { query: CatalogQuery; issues: ValidationIssue[] } {
    const issues: ValidationIssue[] = [];
    rejectUnknownKeys(query, ["page", "limit", "sort"], issues);

    return {
        query: {
            page: parseWholeNumber(query.page, "page", DEFAULT_PAGE, issues),
            limit: parseWholeNumber(query.limit, "limit", DEFAULT_LIMIT, issues, MAX_LIMIT),
            sort: parseSort(query.sort, issues),
        },
        issues,
    };
}

/* ---------- Product body validation ---------- */

function checkText(
    body: Record<string, unknown>,
    field: ProductInputKey,
    min: number,
    max: number,
    issues: ValidationIssue[]
): string | undefined {
    const value = typeof body[field] === "string" ? (body[field] as string).trim() : "";
    if (value.length < min || value.length > max) {
        issues.push({ field, code: "INVALID_FIELD", message: `${field} must be ${min}–${max} characters.` });
        return undefined;
    }
    return value;
}

function checkPrice(value: unknown, field: string, issues: ValidationIssue[]): number | undefined {
    const valid =
        typeof value === "number" &&
        Number.isFinite(value) &&
        value >= PRICE_MIN &&
        value <= PRICE_MAX &&
        Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;

    if (!valid) {
        issues.push({
            field,
            code: "INVALID_FIELD",
            message: `${field} must be a number of taka from ${PRICE_MIN} to ${PRICE_MAX}, with at most 2 decimals.`,
        });
        return undefined;
    }
    return value;
}

/**
 * Validates an add (all required except discountPrice) or update (partial) body.
 * Returns only the fields that were sent and are valid.
 */
function validateProductBody(
    body: unknown,
    mode: "create" | "update"
): { values: Partial<ProductInput>; issues: ValidationIssue[] } {
    const issues: ValidationIssue[] = [];
    const values: Partial<ProductInput> = {};

    if (!isRecord(body)) {
        return { values, issues: [{ field: "", code: "INVALID_BODY", message: "Body must be a JSON object." }] };
    }

    for (const key of Object.keys(body)) {
        if (PROTECTED_FIELDS.includes(key)) {
            issues.push({ field: key, code: "FIELD_NOT_ALLOWED", message: "This field is set by the server." });
        } else if (!(PRODUCT_FIELDS as readonly string[]).includes(key)) {
            issues.push({ field: key, code: "UNKNOWN_FIELD", message: "Unknown field." });
        }
    }

    if (mode === "update" && !PRODUCT_FIELDS.some((key) => key in body)) {
        issues.push({ field: "", code: "EMPTY_UPDATE", message: `Send at least one of: ${PRODUCT_FIELDS.join(", ")}.` });
    }

    const wants = (field: ProductInputKey) => field in body || (mode === "create" && field !== "discountPrice");

    if (wants("name")) values.name = checkText(body, "name", 3, 100, issues);
    if (wants("shortDescription")) values.shortDescription = checkText(body, "shortDescription", 10, 200, issues);
    if (wants("description")) values.description = checkText(body, "description", 30, 5000, issues);

    if (wants("categoryId")) {
        const id = parseId(body.categoryId);
        if (id === null) issues.push({ field: "categoryId", code: "INVALID_FIELD", message: "categoryId must be a category id." });
        else values.categoryId = id;
    }

    if (wants("thumbnail")) {
        if (!isHttpUrl(body.thumbnail)) {
            issues.push({ field: "thumbnail", code: "INVALID_FIELD", message: "thumbnail must be an http(s) image URL." });
        } else values.thumbnail = body.thumbnail;
    }

    if (wants("previewImages")) {
        const list = body.previewImages;
        if (!Array.isArray(list) || list.length < 1 || list.length > PREVIEW_MAX || !list.every(isHttpUrl)) {
            issues.push({
                field: "previewImages",
                code: "INVALID_FIELD",
                message: `previewImages must be 1–${PREVIEW_MAX} http(s) image URLs.`,
            });
        } else values.previewImages = [...new Set(list as string[])];
    }

    if (wants("fileUrl")) {
        if (!isHttpUrl(body.fileUrl)) {
            issues.push({ field: "fileUrl", code: "INVALID_FIELD", message: "fileUrl must be an http(s) link to the product file." });
        } else values.fileUrl = body.fileUrl;
    }

    if (wants("fileType")) {
        const type = typeof body.fileType === "string" ? body.fileType.trim().toUpperCase() : "";
        if (!(FILE_TYPES as readonly string[]).includes(type)) {
            issues.push({ field: "fileType", code: "INVALID_FIELD", message: `fileType must be one of: ${FILE_TYPES.join(", ")}.` });
        } else values.fileType = type as FileType;
    }

    if (wants("fileSize")) {
        const size = body.fileSize;
        if (typeof size !== "number" || !Number.isSafeInteger(size) || size < 1 || size > FILE_SIZE_MAX) {
            issues.push({ field: "fileSize", code: "INVALID_FIELD", message: "fileSize must be a whole number of bytes, up to 5 GB." });
        } else values.fileSize = size;
    }

    if (wants("price")) values.price = checkPrice(body.price, "price", issues);

    if ("discountPrice" in body) {
        values.discountPrice = body.discountPrice === null ? null : checkPrice(body.discountPrice, "discountPrice", issues);
    }

    if (wants("tags")) {
        const list = body.tags;
        const tags = Array.isArray(list)
            ? [...new Set(list.map((tag) => (typeof tag === "string" ? tag.trim().toLowerCase() : "")))]
            : [];
        if (!Array.isArray(list) || tags.length < 1 || tags.length > TAGS_MAX || tags.some((tag) => tag.length < 2 || tag.length > 30)) {
            issues.push({ field: "tags", code: "INVALID_FIELD", message: `tags must be 1–${TAGS_MAX} words of 2–30 characters.` });
        } else values.tags = tags;
    }

    return { values, issues };
}

/** The discount must stay below the regular price, also when only one of them changes. */
function checkDiscount(price: number, discount: number | null, issues: ValidationIssue[]): void {
    if (discount !== null && discount >= price) {
        issues.push({ field: "discountPrice", code: "INVALID_FIELD", message: "discountPrice must be lower than price." });
    }
}

async function findActiveCategory(id: ObjectId) {
    return categoryCollection.findOne({ _id: id, isActive: true });
}

/* ---------- Mapping ---------- */

/** Public card: no private fields. */
function toCatalogItem(row: ProductListRow): CatalogItem {
    return {
        id: String(row._id),
        slug: row.slug,
        name: row.name,
        category: { name: row.category.name, slug: row.category.slug },
        thumbnail: row.thumbnail,
        price: row.price,
        discountPrice: row.discountPrice,
        rating: row.rating,
        seller: { id: row.sellerId, name: row.sellerName },
    };
}

/** Seller/admin view, including the private file link. */
function toManagedView(product: Product): ManagedProductView {
    return {
        id: String(product._id),
        slug: product.slug,
        name: product.name,
        seller: { id: product.sellerId, name: product.sellerName },
        category: { id: String(product.category.id), name: product.category.name, slug: product.category.slug },
        shortDescription: product.shortDescription,
        description: product.description,
        thumbnail: product.thumbnail,
        previewImages: product.previewImages,
        fileUrl: product.file.storageKey,
        fileType: product.file.fileType,
        fileSize: product.file.fileSize,
        price: product.price,
        discountPrice: product.discountPrice,
        tags: product.tags,
        status: product.status,
        rejectionReason: product.rejectionReason,
        totalSales: product.totalSales,
        rating: product.rating,
        createdAt: product.createdAt,
        updatedAt: product.updatedAt,
    };
}

/** Runs a paginated, newest-first query for the seller and admin tables. */
async function pagedManaged(filter: Filter<Product>, page: number, limit: number): Promise<Paged<ManagedProductView>> {
    const [rows, total] = await Promise.all([
        productCollection
            .find(filter)
            .sort({ createdAt: -1, _id: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .toArray(),
        productCollection.countDocuments(filter),
    ]);

    return {
        items: rows.map(toManagedView),
        meta: { total, page, totalPages: Math.ceil(total / limit), pageSize: limit },
    };
}

/* ---------- Public catalog ---------- */

/** GET /api/v1/products — public, paginated list of approved products. */
async function listProducts(rawQuery: Record<string, unknown>): Promise<ServiceResult<Paged<CatalogItem>>> {
    const { query, issues } = parseCatalogQuery(rawQuery);
    if (issues.length > 0) return invalid(issues, "Some query parameters are invalid.");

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
            meta: { total, page, totalPages: Math.ceil(total / limit), pageSize: limit },
        },
    };
}

/* ---------- Seller: my products ---------- */

/** POST /api/v1/products — a seller adds a product; it starts as pending. */
async function createProduct(body: unknown, seller: AuthUser): Promise<ServiceResult<ManagedProductView>> {
    const { values, issues } = validateProductBody(body, "create");
    if (values.price !== undefined && values.discountPrice !== undefined) {
        checkDiscount(values.price, values.discountPrice, issues);
    }
    if (issues.length > 0) return invalid(issues);

    const input = values as ProductInput;
    const category = await findActiveCategory(input.categoryId);
    if (category === null) {
        return invalid([{ field: "categoryId", code: "INVALID_FIELD", message: "Choose an active category." }]);
    }

    const now = new Date();
    const product: Product = {
        _id: new ObjectId(),
        slug: "",
        name: input.name,
        sellerId: seller.userId,
        sellerName: seller.name,
        category: { id: category._id, name: category.name, slug: category.slug },
        shortDescription: input.shortDescription,
        description: input.description,
        thumbnail: input.thumbnail,
        previewImages: input.previewImages,
        file: { storageKey: input.fileUrl, fileType: input.fileType, fileSize: input.fileSize },
        price: toMinor(input.price),
        discountPrice: input.discountPrice == null ? null : toMinor(input.discountPrice),
        tags: input.tags,
        status: "pending",
        rejectionReason: null,
        totalSales: 0,
        rating: { average: 0, count: 0 },
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
    };

    // The random suffix keeps slugs unique when two products share a name; retry once on the rare clash.
    for (let attempt = 0; ; attempt++) {
        product.slug = `${toSlug(input.name).slice(0, 60) || "product"}-${randomBytes(3).toString("hex")}`;
        try {
            await productCollection.insertOne(product);
            break;
        } catch (err) {
            if (!isDuplicateKey(err) || attempt > 0) throw err;
        }
    }

    return { ok: true, data: toManagedView(product) };
}

/** GET /api/v1/products/mine — the signed-in seller's products, any status. */
async function listMyProducts(
    rawQuery: Record<string, unknown>,
    seller: AuthUser
): Promise<ServiceResult<Paged<ManagedProductView>>> {
    const issues: ValidationIssue[] = [];
    rejectUnknownKeys(rawQuery, ["page", "limit", "status"], issues);
    const page = parseWholeNumber(rawQuery.page, "page", DEFAULT_PAGE, issues);
    const limit = parseWholeNumber(rawQuery.limit, "limit", DEFAULT_LIMIT, issues, MAX_LIMIT);
    const status = parseStatusFilter(rawQuery.status, issues);
    if (issues.length > 0) return invalid(issues, "Some query parameters are invalid.");

    const filter: Filter<Product> = { sellerId: seller.userId, deletedAt: null, ...(status ? { status } : {}) };
    return { ok: true, data: await pagedManaged(filter, page, limit) };
}

/** Finds a product the seller owns. Someone else's product looks like a missing one (404). */
async function findOwnProduct(id: string, seller: AuthUser): Promise<Product | null> {
    const _id = parseId(id);
    if (_id === null) return null;
    return productCollection.findOne({ _id, sellerId: seller.userId, deletedAt: null });
}

/** GET /api/v1/products/mine/:id */
async function getMyProduct(id: string, seller: AuthUser): Promise<ServiceResult<ManagedProductView>> {
    const product = await findOwnProduct(id, seller);
    if (product === null) return fail(404, "NOT_FOUND", "Product not found.");
    return { ok: true, data: toManagedView(product) };
}

/**
 * PATCH /api/v1/products/:id — a seller updates their own product.
 * Changing important information on an approved product sends it back to pending;
 * any edit to a rejected product resubmits it.
 */
async function updateMyProduct(id: string, body: unknown, seller: AuthUser): Promise<ServiceResult<ManagedProductView>> {
    const product = await findOwnProduct(id, seller);
    if (product === null) return fail(404, "NOT_FOUND", "Product not found.");
    if (product.status === "archived") return fail(409, "PRODUCT_ARCHIVED", "Archived products can't be edited.");

    const { values, issues } = validateProductBody(body, "update");
    const price = values.price ?? product.price.amount / 100;
    const currentDiscount = product.discountPrice ? product.discountPrice.amount / 100 : null;
    const discount = values.discountPrice !== undefined ? values.discountPrice : currentDiscount;
    if (values.price !== undefined || values.discountPrice !== undefined) checkDiscount(price, discount, issues);
    if (issues.length > 0) return invalid(issues);

    const set: Partial<Product> = { updatedAt: new Date() };
    const changed = new Set<ProductInputKey>();
    const note = (field: ProductInputKey, isDifferent: boolean) => isDifferent && changed.add(field);

    if (values.categoryId !== undefined) {
        const category = await findActiveCategory(values.categoryId);
        if (category === null) {
            return invalid([{ field: "categoryId", code: "INVALID_FIELD", message: "Choose an active category." }]);
        }
        set.category = { id: category._id, name: category.name, slug: category.slug };
        note("categoryId", !category._id.equals(product.category.id));
    }
    if (values.name !== undefined) {
        set.name = values.name;
        note("name", values.name !== product.name);
    }
    if (values.shortDescription !== undefined) {
        set.shortDescription = values.shortDescription;
        note("shortDescription", values.shortDescription !== product.shortDescription);
    }
    if (values.description !== undefined) {
        set.description = values.description;
        note("description", values.description !== product.description);
    }
    if (values.thumbnail !== undefined) {
        set.thumbnail = values.thumbnail;
        note("thumbnail", values.thumbnail !== product.thumbnail);
    }
    if (values.previewImages !== undefined) {
        set.previewImages = values.previewImages;
        note("previewImages", values.previewImages.join("\n") !== product.previewImages.join("\n"));
    }
    if (values.fileUrl !== undefined || values.fileType !== undefined || values.fileSize !== undefined) {
        set.file = {
            storageKey: values.fileUrl ?? product.file.storageKey,
            fileType: values.fileType ?? product.file.fileType,
            fileSize: values.fileSize ?? product.file.fileSize,
        };
        note("fileUrl", set.file.storageKey !== product.file.storageKey);
        note("fileType", set.file.fileType !== product.file.fileType);
    }
    if (values.price !== undefined) set.price = toMinor(values.price);
    if (values.discountPrice !== undefined) set.discountPrice = values.discountPrice === null ? null : toMinor(values.discountPrice);
    if (values.tags !== undefined) set.tags = values.tags;

    const importantChange = IMPORTANT_FIELDS.some((field) => changed.has(field));
    if (product.status === "rejected" || (product.status === "approved" && importantChange)) {
        set.status = "pending";
        set.rejectionReason = null;
    }

    const updated = await productCollection.findOneAndUpdate(
        { _id: product._id, sellerId: seller.userId, deletedAt: null, status: { $ne: "archived" } },
        { $set: set },
        { returnDocument: "after" }
    );
    if (updated === null) return fail(404, "NOT_FOUND", "Product not found.");

    return { ok: true, data: toManagedView(updated) };
}

/** PATCH /api/v1/products/:id/archive — a seller hides their own product from the catalog. */
async function archiveMyProduct(id: string, seller: AuthUser): Promise<ServiceResult<ManagedProductView>> {
    const product = await findOwnProduct(id, seller);
    if (product === null) return fail(404, "NOT_FOUND", "Product not found.");
    if (product.status === "archived") return fail(409, "INVALID_STATUS", "This product is already archived.");

    const updated = await productCollection.findOneAndUpdate(
        { _id: product._id, sellerId: seller.userId, deletedAt: null },
        { $set: { status: "archived", updatedAt: new Date() } },
        { returnDocument: "after" }
    );
    if (updated === null) return fail(404, "NOT_FOUND", "Product not found.");
    return { ok: true, data: toManagedView(updated) };
}

/**
 * DELETE /api/v1/products/:id — a seller deletes their own product, or an admin deletes any.
 * The document stays (deletedAt is set) so buyers who own it keep their purchase.
 */
async function deleteProduct(id: string, user: AuthUser): Promise<ServiceResult<{ id: string }>> {
    const _id = parseId(id);
    if (_id === null) return fail(404, "NOT_FOUND", "Product not found.");

    const filter: Filter<Product> = { _id, deletedAt: null, ...(user.role === "admin" ? {} : { sellerId: user.userId }) };
    const result = await productCollection.updateOne(filter, { $set: { deletedAt: new Date(), updatedAt: new Date() } });
    if (result.matchedCount === 0) return fail(404, "NOT_FOUND", "Product not found.");

    return { ok: true, data: { id } };
}

/* ---------- Admin: product management ---------- */

/** GET /api/v1/products/admin — every product (any status) with search by name and a status filter. */
async function listAllProducts(rawQuery: Record<string, unknown>): Promise<ServiceResult<Paged<ManagedProductView>>> {
    const issues: ValidationIssue[] = [];
    rejectUnknownKeys(rawQuery, ["page", "limit", "status", "q"], issues);
    const page = parseWholeNumber(rawQuery.page, "page", DEFAULT_PAGE, issues);
    const limit = parseWholeNumber(rawQuery.limit, "limit", DEFAULT_LIMIT, issues, MAX_LIMIT);
    const status = parseStatusFilter(rawQuery.status, issues);
    const q = rawQuery.q === undefined ? "" : typeof rawQuery.q === "string" ? rawQuery.q.trim() : null;
    if (q === null || (q !== "" && q.length > 100)) {
        issues.push({ field: "q", code: "INVALID_FIELD", message: "q must be text of up to 100 characters." });
    }
    if (issues.length > 0) return invalid(issues, "Some query parameters are invalid.");

    const filter: Filter<Product> = {
        deletedAt: null,
        ...(status ? { status } : {}),
        ...(q ? { name: { $regex: escapeRegex(q), $options: "i" } } : {}),
    };
    return { ok: true, data: await pagedManaged(filter, page, limit) };
}

/** GET /api/v1/products/admin/:id */
async function getAnyProduct(id: string): Promise<ServiceResult<ManagedProductView>> {
    const _id = parseId(id);
    const product = _id === null ? null : await productCollection.findOne({ _id, deletedAt: null });
    if (product === null) return fail(404, "NOT_FOUND", "Product not found.");
    return { ok: true, data: toManagedView(product) };
}

/**
 * PATCH /api/v1/products/:id/status — an admin approves, rejects (reason required) or archives.
 * Nobody can approve a product they are the seller of.
 */
async function moderateProduct(id: string, body: unknown, admin: AuthUser): Promise<ServiceResult<ManagedProductView>> {
    const issues: ValidationIssue[] = [];
    const record = isRecord(body) ? body : {};
    if (!isRecord(body)) issues.push({ field: "", code: "INVALID_BODY", message: "Body must be a JSON object." });

    for (const key of Object.keys(record)) {
        if (key !== "status" && key !== "reason") issues.push({ field: key, code: "UNKNOWN_FIELD", message: "Unknown field." });
    }

    const status = record.status;
    const targets = ["approved", "rejected", "archived"];
    if (typeof status !== "string" || !targets.includes(status)) {
        issues.push({ field: "status", code: "INVALID_FIELD", message: `status must be one of: ${targets.join(", ")}.` });
    }

    const reason = typeof record.reason === "string" ? record.reason.trim() : "";
    if (status === "rejected" && (reason.length < 5 || reason.length > 500)) {
        issues.push({ field: "reason", code: "INVALID_FIELD", message: "A rejection reason of 5–500 characters is required." });
    }
    if (issues.length > 0) return invalid(issues);

    const next = status as ProductStatus;
    const _id = parseId(id);
    const product = _id === null ? null : await productCollection.findOne({ _id, deletedAt: null });
    if (product === null) return fail(404, "NOT_FOUND", "Product not found.");

    if (next === "approved" && product.sellerId === admin.userId) {
        return fail(403, "FORBIDDEN", "You can't approve your own product.");
    }
    if (!ADMIN_TRANSITIONS[product.status].includes(next)) {
        return fail(409, "INVALID_STATUS", `This product is ${product.status} and can't be moved to ${next}.`);
    }

    // The status in the filter makes a concurrent moderation fail instead of overwriting.
    const updated = await productCollection.findOneAndUpdate(
        { _id: product._id, status: product.status, deletedAt: null },
        { $set: { status: next, rejectionReason: next === "rejected" ? reason : null, updatedAt: new Date() } },
        { returnDocument: "after" }
    );
    if (updated === null) return fail(409, "CONFLICT", "This product was changed by someone else. Reload and try again.");

    return { ok: true, data: toManagedView(updated) };
}

export default {
    listProducts,
    createProduct,
    listMyProducts,
    getMyProduct,
    updateMyProduct,
    archiveMyProduct,
    deleteProduct,
    listAllProducts,
    getAnyProduct,
    moderateProduct,
};
