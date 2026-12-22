import { MongoServerError, ObjectId } from "mongodb";
import {
    categoryCollection,
    type Category,
    type CategoryView,
    type ServiceResult,
    type ValidationIssue,
} from "./category.model.ts";

/* ---------- Rules ---------- */

const NAME_MIN = 2;
const NAME_MAX = 60;
const DESCRIPTION_MAX = 300;
const ALLOWED_FIELDS = ["name", "description", "isActive"];

const fail = (status: number, code: string, message: string, details?: ValidationIssue[]): ServiceResult<never> => ({
    ok: false,
    status,
    code,
    message,
    ...(details?.length ? { details } : {}),
});

/* ---------- Helpers ---------- */

export function toSlug(name: string): string {
    return name
        .toLowerCase()
        .trim()
        .replace(/&/g, " and ")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

function toView(category: Category): CategoryView {
    return {
        id: String(category._id),
        name: category.name,
        slug: category.slug,
        description: category.description,
        isActive: category.isActive,
        createdAt: category.createdAt,
        updatedAt: category.updatedAt,
    };
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Validates create (all required) or update (partial) bodies; unknown fields are rejected. */
function validate(
    body: unknown,
    mode: "create" | "update"
): { values: Partial<Pick<Category, "name" | "description" | "isActive">>; issues: ValidationIssue[] } {
    const issues: ValidationIssue[] = [];
    const values: Partial<Pick<Category, "name" | "description" | "isActive">> = {};

    if (!isRecord(body)) return { values, issues: [{ field: "", message: "Body must be a JSON object." }] };

    for (const key of Object.keys(body)) {
        if (!ALLOWED_FIELDS.includes(key)) issues.push({ field: key, message: "Unknown field." });
    }
    if (mode === "update" && !ALLOWED_FIELDS.some((key) => key in body)) {
        issues.push({ field: "", message: `Send at least one of: ${ALLOWED_FIELDS.join(", ")}.` });
    }

    if ("name" in body || mode === "create") {
        const name = typeof body.name === "string" ? body.name.trim() : "";
        if (name.length < NAME_MIN || name.length > NAME_MAX || toSlug(name) === "") {
            issues.push({ field: "name", message: `Name must be ${NAME_MIN}–${NAME_MAX} characters.` });
        } else {
            values.name = name;
        }
    }

    if ("description" in body || mode === "create") {
        const description = body.description ?? "";
        if (typeof description !== "string" || description.trim().length > DESCRIPTION_MAX) {
            issues.push({ field: "description", message: `Description must be at most ${DESCRIPTION_MAX} characters.` });
        } else {
            values.description = description.trim();
        }
    }

    if ("isActive" in body) {
        if (typeof body.isActive !== "boolean") issues.push({ field: "isActive", message: "isActive must be true or false." });
        else values.isActive = body.isActive;
    }

    return { values, issues };
}

function parseId(id: string): ObjectId | null {
    return /^[a-f0-9]{24}$/i.test(id) ? new ObjectId(id) : null;
}

const isDuplicateKey = (err: unknown) => err instanceof MongoServerError && err.code === 11000;

/* ---------- Service ---------- */

/** GET /categories — active categories for the product form dropdown and catalog filter. */
async function listActive(): Promise<ServiceResult<CategoryView[]>> {
    const categories = await categoryCollection.find({ isActive: true }).sort({ name: 1 }).toArray();
    return { ok: true, data: categories.map(toView) };
}

/** GET /categories/all — every category, including inactive ones (Admin). */
async function listAll(): Promise<ServiceResult<CategoryView[]>> {
    const categories = await categoryCollection.find({}).sort({ isActive: -1, name: 1 }).toArray();
    return { ok: true, data: categories.map(toView) };
}

/** POST /categories (Admin). */
async function create(body: unknown): Promise<ServiceResult<CategoryView>> {
    const { values, issues } = validate(body, "create");
    if (issues.length > 0) return fail(400, "VALIDATION_ERROR", "Some fields are invalid.", issues);

    const now = new Date();
    const category: Category = {
        _id: new ObjectId(),
        name: values.name!,
        slug: toSlug(values.name!),
        description: values.description ?? "",
        isActive: values.isActive ?? true,
        createdAt: now,
        updatedAt: now,
    };

    try {
        await categoryCollection.insertOne(category);
    } catch (err) {
        if (isDuplicateKey(err)) return fail(409, "CONFLICT", "A category with this name already exists.");
        throw err;
    }

    return { ok: true, data: toView(category) };
}

/** PATCH /categories/:id (Admin). Renaming also updates the slug. */
async function update(id: string, body: unknown): Promise<ServiceResult<CategoryView>> {
    const _id = parseId(id);
    if (_id === null) return fail(404, "NOT_FOUND", "Category not found.");

    const { values, issues } = validate(body, "update");
    if (issues.length > 0) return fail(400, "VALIDATION_ERROR", "Some fields are invalid.", issues);

    const changes = {
        ...values,
        ...(values.name ? { slug: toSlug(values.name) } : {}),
        updatedAt: new Date(),
    };

    try {
        const updated = await categoryCollection.findOneAndUpdate({ _id }, { $set: changes }, { returnDocument: "after" });
        if (updated === null) return fail(404, "NOT_FOUND", "Category not found.");
        return { ok: true, data: toView(updated) };
    } catch (err) {
        if (isDuplicateKey(err)) return fail(409, "CONFLICT", "A category with this name already exists.");
        throw err;
    }
}

export default {
    listActive,
    listAll,
    create,
    update,
};
