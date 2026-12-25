import { ObjectId, type Filter } from "mongodb";
import type { AuthUser } from "../identity/auth.guard.ts";
import { categoryCollection } from "../category/category.model.ts";
import {
    APPLICATION_STATUSES,
    userCollection,
    type ApplicantView,
    type ApplicationsPage,
    type ApplicationStatus,
    type ApplicationView,
    type MyApplicationView,
    type SellerApplication,
    type ServiceResult,
    type UserWithApplication,
    type ValidationIssue,
} from "./seller.model.ts";

/* ---------- Rules ---------- */

const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 48;
const APPLY_FIELDS = ["storeName", "storeDescription", "phone", "portfolioUrl", "categories"];
const PHONE = /^\+?[0-9\s-]{6,20}$/;

const fail = (status: number, code: string, message: string, details?: ValidationIssue[]): ServiceResult<never> => ({
    ok: false,
    status,
    code,
    message,
    ...(details?.length ? { details } : {}),
});

const invalid = (details: ValidationIssue[], message = "Some fields are invalid.") =>
    fail(400, "VALIDATION_ERROR", message, details);

/* ---------- Helpers ---------- */

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseId(id: string): ObjectId | null {
    return /^[a-f0-9]{24}$/i.test(id) ? new ObjectId(id) : null;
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

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function toApplicationView(app: SellerApplication): ApplicationView {
    return {
        storeName: app.storeName,
        storeDescription: app.storeDescription,
        phone: app.phone,
        portfolioUrl: app.portfolioUrl,
        categories: app.categories,
        status: app.status,
        rejectionReason: app.rejectionReason,
        submittedAt: app.submittedAt,
        reviewedAt: app.reviewedAt,
    };
}

const APPLICANT_PROJECTION = { name: 1, email: 1, image: 1, role: 1, status: 1, createdAt: 1, sellerApplication: 1 } as const;

/** Admin rows: the applicant, their application, category names and the reviewing admin's name. */
async function toApplicantViews(users: UserWithApplication[]): Promise<ApplicantView[]> {
    const slugs = [...new Set(users.flatMap((user) => user.sellerApplication?.categories ?? []))];
    const reviewerIds = [...new Set(users.map((user) => user.sellerApplication?.reviewedBy).filter((id): id is string => Boolean(id)))]
        .map(parseId)
        .filter((id): id is ObjectId => id !== null);

    const [categories, reviewers] = await Promise.all([
        slugs.length ? categoryCollection.find({ slug: { $in: slugs } }, { projection: { slug: 1, name: 1 } }).toArray() : [],
        reviewerIds.length ? userCollection.find({ _id: { $in: reviewerIds } }, { projection: { name: 1 } }).toArray() : [],
    ]);
    const categoryName = new Map(categories.map((category) => [category.slug, category.name]));
    const reviewerName = new Map(reviewers.map((reviewer) => [String(reviewer._id), reviewer.name]));

    return users.map((user) => {
        const app = user.sellerApplication!;
        const reviewer = app.reviewedBy ? reviewerName.get(app.reviewedBy) : undefined;
        return {
            userId: String(user._id),
            name: user.name,
            email: user.email,
            image: user.image ?? null,
            role: user.role,
            accountStatus: user.status,
            joinedAt: user.createdAt,
            application: toApplicationView(app),
            categoryNames: app.categories.map((slug) => categoryName.get(slug) ?? slug),
            reviewedBy: app.reviewedBy && reviewer ? { id: app.reviewedBy, name: reviewer } : null,
        };
    });
}

/** Buyers may apply when they have no application yet or their last one was rejected. */
const canApply = (user: Pick<UserWithApplication, "role" | "sellerApplication">) =>
    user.role === "buyer" && (!user.sellerApplication || user.sellerApplication.status === "rejected");

/* ---------- Validation ---------- */

async function validateApplication(body: unknown): Promise<{
    values: Pick<SellerApplication, "storeName" | "storeDescription" | "phone" | "portfolioUrl" | "categories"> | null;
    issues: ValidationIssue[];
}> {
    const issues: ValidationIssue[] = [];
    if (!isRecord(body)) return { values: null, issues: [{ field: "", code: "INVALID_BODY", message: "Body must be a JSON object." }] };

    for (const key of Object.keys(body)) {
        if (!APPLY_FIELDS.includes(key)) issues.push({ field: key, code: "UNKNOWN_FIELD", message: "Unknown field." });
    }

    const storeName = typeof body.storeName === "string" ? body.storeName.trim() : "";
    if (storeName.length < 3 || storeName.length > 60) {
        issues.push({ field: "storeName", code: "INVALID_FIELD", message: "Store name must be 3–60 characters." });
    }

    const storeDescription = typeof body.storeDescription === "string" ? body.storeDescription.trim() : "";
    if (storeDescription.length < 30 || storeDescription.length > 1000) {
        issues.push({ field: "storeDescription", code: "INVALID_FIELD", message: "Store description must be 30–1000 characters." });
    }

    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    if (!PHONE.test(phone)) issues.push({ field: "phone", code: "INVALID_FIELD", message: "Phone must be 6–20 digits." });

    const rawPortfolio = body.portfolioUrl ?? null;
    const portfolioUrl = rawPortfolio === "" ? null : rawPortfolio;
    if (portfolioUrl !== null && !isHttpUrl(portfolioUrl)) {
        issues.push({ field: "portfolioUrl", code: "INVALID_FIELD", message: "Portfolio link must be an http(s) URL." });
    }

    let categories: string[] = [];
    if (body.categories !== undefined) {
        const list = body.categories;
        if (!Array.isArray(list) || list.length > 7 || !list.every((slug) => typeof slug === "string")) {
            issues.push({ field: "categories", code: "INVALID_FIELD", message: "categories must be a list of category slugs." });
        } else {
            categories = [...new Set(list as string[])];
            const known = await categoryCollection.countDocuments({ slug: { $in: categories }, isActive: true });
            if (known !== categories.length) {
                issues.push({ field: "categories", code: "INVALID_FIELD", message: "Choose only active categories." });
            }
        }
    }

    if (issues.length > 0) return { values: null, issues };
    return { values: { storeName, storeDescription, phone, portfolioUrl: portfolioUrl as string | null, categories }, issues };
}

/* ---------- Applicant ---------- */

/** GET /api/v1/seller-applications/me — the signed-in user's application status. */
async function getMyApplication(user: AuthUser): Promise<ServiceResult<MyApplicationView>> {
    const doc = await userCollection.findOne(
        { _id: new ObjectId(user.userId) },
        { projection: { role: 1, sellerApplication: 1 } }
    );
    if (doc === null) return fail(404, "NOT_FOUND", "Account not found.");

    return {
        ok: true,
        data: {
            role: doc.role,
            canApply: canApply(doc),
            application: doc.sellerApplication ? toApplicationView(doc.sellerApplication) : null,
        },
    };
}

/**
 * POST /api/v1/seller-applications — a buyer applies (or reapplies after a rejection).
 * A pending application can't be replaced, and an approved user is already a seller.
 */
async function apply(body: unknown, user: AuthUser): Promise<ServiceResult<MyApplicationView>> {
    const { values, issues } = await validateApplication(body);
    if (values === null) return invalid(issues);

    // Store names are unique among pending and approved applications (case-insensitive).
    const taken = await userCollection.findOne({
        _id: { $ne: new ObjectId(user.userId) },
        "sellerApplication.status": { $in: ["pending", "approved"] },
        "sellerApplication.storeName": { $regex: `^${escapeRegex(values.storeName)}$`, $options: "i" },
    });
    if (taken !== null) {
        return invalid([{ field: "storeName", code: "STORE_NAME_TAKEN", message: "This store name is already in use." }]);
    }

    const application: SellerApplication = {
        ...values,
        status: "pending",
        rejectionReason: null,
        submittedAt: new Date(),
        reviewedAt: null,
        reviewedBy: null,
    };

    // The filter makes the "may apply" check and the write one atomic step.
    const updated = await userCollection.findOneAndUpdate(
        {
            _id: new ObjectId(user.userId),
            role: "buyer",
            $or: [{ sellerApplication: { $exists: false } }, { sellerApplication: null }, { "sellerApplication.status": "rejected" }],
        },
        { $set: { sellerApplication: application, updatedAt: new Date() } },
        { returnDocument: "after", projection: { role: 1, sellerApplication: 1 } }
    );

    if (updated === null) {
        const current = await getMyApplication(user);
        const status = current.ok ? current.data.application?.status : undefined;
        return status === "pending"
            ? fail(409, "APPLICATION_PENDING", "Your application is already waiting for review.")
            : fail(409, "CANNOT_APPLY", "Only buyers without an open application can apply.");
    }

    return { ok: true, data: { role: updated.role, canApply: false, application: toApplicationView(updated.sellerApplication!) } };
}

/* ---------- Admin ---------- */

/** GET /api/v1/seller-applications — applicants, newest first, with status filter and search. */
async function listApplications(rawQuery: Record<string, unknown>): Promise<ServiceResult<ApplicationsPage>> {
    const issues: ValidationIssue[] = [];
    for (const key of Object.keys(rawQuery)) {
        if (!["status", "q", "page", "limit"].includes(key)) {
            issues.push({ field: key, code: "UNKNOWN_FIELD", message: "Unknown query parameter." });
        }
    }

    const whole = (raw: unknown, field: string, fallback: number, max?: number) => {
        if (raw === undefined) return fallback;
        const value = Number(raw);
        if (typeof raw !== "string" || !/^\d+$/.test(raw) || value < 1 || (max !== undefined && value > max)) {
            issues.push({ field, code: "INVALID_FIELD", message: `${field} must be a whole number${max ? ` from 1 to ${max}` : " of 1 or more"}.` });
            return fallback;
        }
        return value;
    };
    const page = whole(rawQuery.page, "page", 1);
    const limit = whole(rawQuery.limit, "limit", DEFAULT_LIMIT, MAX_LIMIT);

    const status = rawQuery.status;
    if (status !== undefined && !(typeof status === "string" && (APPLICATION_STATUSES as readonly string[]).includes(status))) {
        issues.push({ field: "status", code: "INVALID_FIELD", message: `status must be one of: ${APPLICATION_STATUSES.join(", ")}.` });
    }
    const q = typeof rawQuery.q === "string" ? rawQuery.q.trim() : "";
    if (rawQuery.q !== undefined && (typeof rawQuery.q !== "string" || q.length > 100)) {
        issues.push({ field: "q", code: "INVALID_FIELD", message: "q must be text of up to 100 characters." });
    }
    if (issues.length > 0) return invalid(issues, "Some query parameters are invalid.");

    const filter: Filter<UserWithApplication> = {
        sellerApplication: { $type: "object" },
        ...(status ? { "sellerApplication.status": status as ApplicationStatus } : {}),
    };
    if (q) {
        const pattern = { $regex: escapeRegex(q), $options: "i" };
        filter.$or = [{ name: pattern }, { email: pattern }, { "sellerApplication.storeName": pattern }];
    }

    // Tab counts follow the search but not the status filter, so every tab shows what it would list.
    const countFilter: Filter<UserWithApplication> = { sellerApplication: { $type: "object" }, ...(filter.$or ? { $or: filter.$or } : {}) };

    const [rows, total, byStatus] = await Promise.all([
        userCollection
            .find(filter, { projection: APPLICANT_PROJECTION })
            // Pending applications: oldest first, so the longest wait is reviewed first. Others: newest first.
            .sort(status === "pending" ? { "sellerApplication.submittedAt": 1, _id: 1 } : { "sellerApplication.submittedAt": -1, _id: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .toArray(),
        userCollection.countDocuments(filter),
        userCollection
            .aggregate<{ _id: ApplicationStatus; count: number }>([
                { $match: countFilter },
                { $group: { _id: "$sellerApplication.status", count: { $sum: 1 } } },
            ])
            .toArray(),
    ]);

    const count = (key: ApplicationStatus) => byStatus.find((row) => row._id === key)?.count ?? 0;
    const counts = { pending: count("pending"), approved: count("approved"), rejected: count("rejected") };

    return {
        ok: true,
        data: {
            items: await toApplicantViews(rows),
            meta: { total, page, totalPages: Math.ceil(total / limit), pageSize: limit },
            counts: { all: counts.pending + counts.approved + counts.rejected, ...counts },
        },
    };
}

/**
 * PATCH /api/v1/seller-applications/:userId — an admin approves or rejects a pending application.
 * Approval changes the role from buyer to seller in the same write.
 */
async function reviewApplication(userId: string, body: unknown, admin: AuthUser): Promise<ServiceResult<ApplicantView>> {
    const issues: ValidationIssue[] = [];
    const record = isRecord(body) ? body : {};
    if (!isRecord(body)) issues.push({ field: "", code: "INVALID_BODY", message: "Body must be a JSON object." });
    for (const key of Object.keys(record)) {
        if (key !== "status" && key !== "reason") issues.push({ field: key, code: "UNKNOWN_FIELD", message: "Unknown field." });
    }

    const decision = record.status;
    if (decision !== "approved" && decision !== "rejected") {
        issues.push({ field: "status", code: "INVALID_FIELD", message: "status must be approved or rejected." });
    }
    const reason = typeof record.reason === "string" ? record.reason.trim() : "";
    if (decision === "rejected" && (reason.length < 5 || reason.length > 500)) {
        issues.push({ field: "reason", code: "INVALID_FIELD", message: "A rejection reason of 5–500 characters is required." });
    }
    if (issues.length > 0) return invalid(issues);

    const _id = parseId(userId);
    if (_id === null) return fail(404, "NOT_FOUND", "Application not found.");

    const now = new Date();
    const set: Record<string, unknown> = {
        "sellerApplication.status": decision,
        "sellerApplication.rejectionReason": decision === "rejected" ? reason : null,
        "sellerApplication.reviewedAt": now,
        "sellerApplication.reviewedBy": admin.userId,
        updatedAt: now,
        ...(decision === "approved" ? { role: "seller" } : {}),
    };

    // Only a pending application of an active buyer can be decided; this also stops double approval.
    const updated = await userCollection.findOneAndUpdate(
        { _id, role: "buyer", status: { $ne: "blocked" }, "sellerApplication.status": "pending" },
        { $set: set },
        { returnDocument: "after", projection: APPLICANT_PROJECTION }
    );

    if (updated === null) {
        const current = await userCollection.findOne(
            { _id, sellerApplication: { $type: "object" } },
            { projection: { role: 1, status: 1, "sellerApplication.status": 1 } }
        );
        if (current === null) return fail(404, "NOT_FOUND", "Application not found.");
        if (current.sellerApplication?.status !== "pending") {
            return fail(409, "INVALID_STATUS", "This application was already decided. Reload to see the latest status.");
        }
        if (current.status === "blocked") return fail(409, "ACCOUNT_BLOCKED", "This account is blocked. Unblock it before deciding.");
        return fail(409, "NOT_A_BUYER", "This account is no longer a buyer, so the application can't be decided.");
    }

    const [view] = await toApplicantViews([updated]);
    return { ok: true, data: view! };
}

export default {
    getMyApplication,
    apply,
    listApplications,
    reviewApplication,
};
