import { categoryCollection } from "../category/category.model.ts";
import { productCollection, type Money, type ProductStatus } from "../catalog/catalog.model.ts";
import { orderCollection, type OrderStatus } from "../payment/payment.model.ts";
import { COMMISSION_RATE } from "../payment/payment.service.ts";
import { monthKey, monthStart, TIME_ZONE } from "../sales/sales.service.ts";
import { userCollection } from "../seller/seller.model.ts";
import { ObjectId, type Filter } from "mongodb";
import { db } from "../../config/db.ts";
import { reviewCollection } from "../review/review.model.ts";
import type { UserWithApplication } from "../seller/seller.model.ts";
import type { AuthUser } from "../identity/auth.guard.ts";
import {
    ACCOUNT_STATUSES,
    ROLES,
    type AccountStatus,
    type FieldIssue,
    type Role,
    type UserDetails,
    type UserRow,
    type UsersPage,
    type ActivityItem,
    type AdminOverview,
    type AdminProfile,
    type ApplicationDecision,
    type CategoryShare,
    type ProductDecision,
    type RegistrationMonth,
    type RevenueMonth,
    type ServiceResult,
} from "./admin.model.ts";

/* ---------- Rules ---------- */

const CHART_MONTHS = 12;
const QUEUE_SIZE = 5;
const RECENT_SIZE = 10;
const CURRENCY = "USD";

const money = (amount: number): Money => ({ amount, currency: CURRENCY });

/** The last 12 month keys, oldest first. */
const lastMonths = () => Array.from({ length: CHART_MONTHS }, (_, i) => monthKey(monthStart(CHART_MONTHS - 1 - i)));

/* ---------- Overview ---------- */

/** GET /api/v1/admin/overview — every number is counted from the database on each request. */
async function getOverview(): Promise<ServiceResult<AdminOverview>> {
    const since = monthStart(CHART_MONTHS - 1);

    const [userRows, productRows, orderRows, revenueRow, monthlyRows, signupRows, categoryRows, categories, pendingApplications, queueProducts, queueApplications] =
        await Promise.all([
            userCollection
                .aggregate<{ _id: { role: string; status: string }; count: number }>([
                    { $group: { _id: { role: "$role", status: "$status" }, count: { $sum: 1 } } },
                ])
                .toArray(),
            productCollection
                .aggregate<{ _id: ProductStatus; count: number }>([
                    { $match: { deletedAt: null } },
                    { $group: { _id: "$status", count: { $sum: 1 } } },
                ])
                .toArray(),
            orderCollection.aggregate<{ _id: OrderStatus; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }]).toArray(),
            orderCollection
                .aggregate<{ gross: number; commission: number }>([
                    { $match: { status: "paid" } },
                    { $unwind: "$items" },
                    {
                        $group: {
                            _id: null,
                            gross: { $sum: "$items.priceSnapshot.amount" },
                            commission: {
                                $sum: { $ifNull: ["$items.commission.amount", { $round: [{ $multiply: ["$items.priceSnapshot.amount", COMMISSION_RATE] }, 0] }] },
                            },
                        },
                    },
                ])
                .toArray(),
            orderCollection
                .aggregate<{ _id: string; orders: number; revenue: number; commission: number }>([
                    { $match: { status: "paid", paidAt: { $gte: since } } },
                    {
                        $project: {
                            month: { $dateToString: { date: "$paidAt", format: "%Y-%m", timezone: TIME_ZONE } },
                            total: "$total.amount",
                            commission: {
                                $sum: {
                                    $map: {
                                        input: "$items",
                                        as: "item",
                                        in: { $ifNull: ["$$item.commission.amount", { $round: [{ $multiply: ["$$item.priceSnapshot.amount", COMMISSION_RATE] }, 0] }] },
                                    },
                                },
                            },
                        },
                    },
                    { $group: { _id: "$month", orders: { $sum: 1 }, revenue: { $sum: "$total" }, commission: { $sum: "$commission" } } },
                ])
                .toArray(),
            userCollection
                .aggregate<{ _id: { month: string; role: string }; count: number }>([
                    { $match: { createdAt: { $gte: since } } },
                    {
                        $group: {
                            _id: { month: { $dateToString: { date: "$createdAt", format: "%Y-%m", timezone: TIME_ZONE } }, role: "$role" },
                            count: { $sum: 1 },
                        },
                    },
                ])
                .toArray(),
            productCollection
                .aggregate<{ _id: string; products: number }>([
                    { $match: { status: "approved", deletedAt: null } },
                    { $group: { _id: { $toString: "$category.id" }, products: { $sum: 1 } } },
                ])
                .toArray(),
            categoryCollection.find({}, { projection: { name: 1, slug: 1, isActive: 1 } }).toArray(),
            userCollection.countDocuments({ "sellerApplication.status": "pending" }),
            productCollection
                .find({ status: "pending", deletedAt: null }, { projection: { name: 1, thumbnail: 1, sellerName: 1, updatedAt: 1 } })
                .sort({ updatedAt: 1 })
                .limit(QUEUE_SIZE)
                .toArray(),
            userCollection
                .find(
                    { "sellerApplication.status": "pending" },
                    { projection: { name: 1, email: 1, image: 1, "sellerApplication.storeName": 1, "sellerApplication.submittedAt": 1 } }
                )
                .sort({ "sellerApplication.submittedAt": 1 })
                .limit(QUEUE_SIZE)
                .toArray(),
        ]);

    /* Users */
    const users = { total: 0, buyers: 0, sellers: 0, admins: 0, blocked: 0 };
    for (const row of userRows) {
        users.total += row.count;
        if (row._id.role === "buyer") users.buyers += row.count;
        if (row._id.role === "seller") users.sellers += row.count;
        if (row._id.role === "admin") users.admins += row.count;
        if (row._id.status === "blocked") users.blocked += row.count;
    }

    /* Products and orders */
    const productCount = Object.fromEntries(productRows.map((row) => [row._id, row.count])) as Partial<Record<ProductStatus, number>>;
    const orderCount = Object.fromEntries(orderRows.map((row) => [row._id, row.count])) as Partial<Record<OrderStatus, number>>;
    const pendingProducts = productCount.pending ?? 0;

    /* Monthly series: every month present, zero when empty */
    const revenueByMonth = new Map(monthlyRows.map((row) => [row._id, row]));
    const signups = new Map<string, { buyers: number; sellers: number; total: number }>();
    for (const row of signupRows) {
        const entry = signups.get(row._id.month) ?? { buyers: 0, sellers: 0, total: 0 };
        entry.total += row.count;
        // Role is the current one: a buyer who became a seller counts as a seller.
        if (row._id.role === "buyer") entry.buyers += row.count;
        if (row._id.role === "seller") entry.sellers += row.count;
        signups.set(row._id.month, entry);
    }

    const months = lastMonths();
    const monthly: RevenueMonth[] = months.map((month) => {
        const row = revenueByMonth.get(month);
        return { month, orders: row?.orders ?? 0, revenue: money(row?.revenue ?? 0), commission: money(row?.commission ?? 0) };
    });
    const registrations: RegistrationMonth[] = months.map((month) => ({ month, ...(signups.get(month) ?? { buyers: 0, sellers: 0, total: 0 }) }));

    /* Category distribution: every category, busiest first */
    const productsByCategory = new Map(categoryRows.map((row) => [row._id, row.products]));
    const categoryShares: CategoryShare[] = categories
        .map((category) => ({
            id: String(category._id),
            name: category.name,
            slug: category.slug,
            isActive: category.isActive,
            products: productsByCategory.get(String(category._id)) ?? 0,
        }))
        .sort((a, b) => b.products - a.products || a.name.localeCompare(b.name));

    return {
        ok: true,
        data: {
            users,
            products: {
                total: productRows.reduce((sum, row) => sum + row.count, 0),
                approved: productCount.approved ?? 0,
                pending: pendingProducts,
                rejected: productCount.rejected ?? 0,
                archived: productCount.archived ?? 0,
            },
            pendingApprovals: { products: pendingProducts, sellerApplications: pendingApplications, total: pendingProducts + pendingApplications },
            orders: {
                total: orderRows.reduce((sum, row) => sum + row.count, 0),
                paid: orderCount.paid ?? 0,
                pending: orderCount.pending ?? 0,
                failed: orderCount.failed ?? 0,
                cancelled: orderCount.cancelled ?? 0,
            },
            revenue: { gross: money(revenueRow[0]?.gross ?? 0), commission: money(revenueRow[0]?.commission ?? 0) },
            monthly,
            registrations,
            categories: categoryShares,
            queue: {
                products: queueProducts.map((product) => ({
                    id: String(product._id),
                    name: product.name,
                    thumbnail: product.thumbnail,
                    sellerName: product.sellerName,
                    submittedAt: product.updatedAt,
                })),
                applications: queueApplications.map((user) => ({
                    userId: String(user._id),
                    name: user.name,
                    email: user.email,
                    image: user.image ?? null,
                    storeName: user.sellerApplication?.storeName ?? "",
                    submittedAt: user.sellerApplication?.submittedAt ?? user.createdAt,
                })),
            },
        },
    };
}

/* ---------- Profile ---------- */

const PRODUCT_DECISIONS: ProductDecision[] = ["approved", "rejected", "archived"];
const APPLICATION_DECISIONS: ApplicationDecision[] = ["approved", "rejected"];

/**
 * GET /api/v1/admin/profile — the signed-in admin's account plus the decisions they made.
 * Editing the profile uses Better Auth's /api/auth/update-user, like every other role; role,
 * status and email can't be changed there.
 */
async function getProfile(admin: AuthUser): Promise<ServiceResult<AdminProfile>> {
    if (!ObjectId.isValid(admin.userId)) return { ok: false, status: 404, code: "NOT_FOUND", message: "Account not found." };
    const _id = new ObjectId(admin.userId);
    const mine = { reviewedBy: admin.userId, status: { $in: PRODUCT_DECISIONS }, deletedAt: null };
    const myApplications = { "sellerApplication.reviewedBy": admin.userId, "sellerApplication.status": { $in: APPLICATION_DECISIONS } };

    const [user, productRows, applicationRows, recentProducts, recentApplications, waitingProducts, waitingApplications, admins] = await Promise.all([
        userCollection.findOne({ _id }),
        productCollection
            .aggregate<{ _id: ProductDecision; count: number }>([{ $match: mine }, { $group: { _id: "$status", count: { $sum: 1 } } }])
            .toArray(),
        userCollection
            .aggregate<{ _id: ApplicationDecision; count: number }>([
                { $match: myApplications },
                { $group: { _id: "$sellerApplication.status", count: { $sum: 1 } } },
            ])
            .toArray(),
        productCollection
            .find(mine, { projection: { name: 1, sellerName: 1, status: 1, reviewedAt: 1 } })
            .sort({ reviewedAt: -1 })
            .limit(RECENT_SIZE)
            .toArray(),
        userCollection
            .find(myApplications, { projection: { name: 1, "sellerApplication.storeName": 1, "sellerApplication.status": 1, "sellerApplication.reviewedAt": 1 } })
            .sort({ "sellerApplication.reviewedAt": -1 })
            .limit(RECENT_SIZE)
            .toArray(),
        productCollection.countDocuments({ status: "pending", deletedAt: null }),
        userCollection.countDocuments({ "sellerApplication.status": "pending" }),
        userCollection.find({ role: "admin" }, { projection: { name: 1, image: 1, createdAt: 1 } }).sort({ createdAt: 1 }).toArray(),
    ]);

    if (user === null) return { ok: false, status: 404, code: "NOT_FOUND", message: "Account not found." };
    const extra = user as typeof user & { phone?: string | null; bio?: string | null };

    const productCount = Object.fromEntries(productRows.map((row) => [row._id, row.count])) as Partial<Record<ProductDecision, number>>;
    const applicationCount = Object.fromEntries(applicationRows.map((row) => [row._id, row.count])) as Partial<Record<ApplicationDecision, number>>;

    const recent: ActivityItem[] = [
        ...recentProducts.map(
            (product): ActivityItem => ({
                kind: "product",
                id: String(product._id),
                title: product.name,
                subtitle: product.sellerName,
                decision: product.status as ProductDecision,
                at: product.reviewedAt ?? product.updatedAt,
            })
        ),
        ...recentApplications.map(
            (applicant): ActivityItem => ({
                kind: "application",
                id: String(applicant._id),
                title: applicant.sellerApplication?.storeName ?? applicant.name,
                subtitle: applicant.name,
                decision: applicant.sellerApplication?.status as ApplicationDecision,
                at: applicant.sellerApplication?.reviewedAt ?? applicant.updatedAt,
            })
        ),
    ]
        .sort((a, b) => b.at.getTime() - a.at.getTime())
        .slice(0, RECENT_SIZE);

    return {
        ok: true,
        data: {
            account: {
                id: String(user._id),
                name: user.name,
                email: user.email,
                image: user.image ?? null,
                phone: extra.phone ?? null,
                bio: extra.bio ?? null,
                role: "admin",
                status: user.status,
                createdAt: user.createdAt,
            },
            activity: {
                products: {
                    reviewed: productRows.reduce((sum, row) => sum + row.count, 0),
                    approved: productCount.approved ?? 0,
                    rejected: productCount.rejected ?? 0,
                    archived: productCount.archived ?? 0,
                },
                applications: {
                    reviewed: applicationRows.reduce((sum, row) => sum + row.count, 0),
                    approved: applicationCount.approved ?? 0,
                    rejected: applicationCount.rejected ?? 0,
                },
                lastActiveAt: recent[0]?.at ?? null,
            },
            recent,
            waiting: { products: waitingProducts, applications: waitingApplications },
            team: admins.map((member) => ({ id: String(member._id), name: member.name, image: member.image ?? null, joinedAt: member.createdAt })),
        },
    };
}

/* ---------- User management ---------- */

const USERS_PAGE_SIZE = 10;
const sessionCollection = db.collection("session");

const fail = (status: number, code: string, message: string, details?: FieldIssue[]): ServiceResult<never> => ({
    ok: false,
    status,
    code,
    message,
    ...(details ? { details } : {}),
});
const invalid = (details: FieldIssue[]) => fail(400, "VALIDATION_ERROR", "Some fields are invalid.", details);
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const parseUserId = (id: string) => (/^[a-f0-9]{24}$/i.test(id) ? new ObjectId(id) : null);
/** Better Auth may store `session.userId` as an ObjectId or a string; match both. */
const sessionsOf = (id: ObjectId) => ({ userId: { $in: [id, String(id)] } });

function toRow(user: UserWithApplication): UserRow {
    return {
        id: String(user._id),
        name: user.name,
        email: user.email,
        image: user.image ?? null,
        role: user.role,
        status: user.status === "blocked" ? "blocked" : "active",
        createdAt: user.createdAt,
        application: user.sellerApplication?.status ?? null,
    };
}

/**
 * GET /api/v1/admin/users?search=&role=&status=&page= — newest accounts first.
 * `search` matches name or email; every filter works with the others and with paging.
 */
async function listUsers(query: Record<string, unknown>): Promise<ServiceResult<UsersPage>> {
    const issues: FieldIssue[] = [];
    for (const key of Object.keys(query)) {
        if (!["search", "role", "status", "page"].includes(key)) issues.push({ field: key, code: "UNKNOWN_FIELD", message: "Unknown query parameter." });
    }

    const search = typeof query.search === "string" ? query.search.trim() : "";
    if (query.search !== undefined && typeof query.search !== "string") issues.push({ field: "search", code: "INVALID_FIELD", message: "search must be text." });
    if (search.length > 100) issues.push({ field: "search", code: "INVALID_FIELD", message: "search can be at most 100 characters." });

    const role = query.role === undefined || query.role === "" ? undefined : query.role;
    if (role !== undefined && !ROLES.includes(role as Role)) issues.push({ field: "role", code: "INVALID_FIELD", message: `role must be one of: ${ROLES.join(", ")}.` });

    const status = query.status === undefined || query.status === "" ? undefined : query.status;
    if (status !== undefined && !ACCOUNT_STATUSES.includes(status as AccountStatus)) {
        issues.push({ field: "status", code: "INVALID_FIELD", message: `status must be one of: ${ACCOUNT_STATUSES.join(", ")}.` });
    }

    let page = 1;
    if (query.page !== undefined && query.page !== "") {
        page = Number(query.page);
        if (!Number.isInteger(page) || page < 1 || page > 10_000) {
            issues.push({ field: "page", code: "INVALID_FIELD", message: "page must be a whole number of 1 or more." });
        }
    }
    if (issues.length > 0) return invalid(issues);

    const filter: Filter<UserWithApplication> = {};
    if (search) {
        const pattern = new RegExp(escapeRegex(search), "i");
        filter.$or = [{ name: pattern }, { email: pattern }];
    }
    if (role) filter.role = role as Role;
    if (status === "blocked") filter.status = "blocked";
    // Accounts written before `status` existed count as active.
    if (status === "active") filter.status = { $ne: "blocked" };

    const [items, total, countRows] = await Promise.all([
        userCollection
            .find(filter)
            .sort({ createdAt: -1, _id: -1 })
            .skip((page - 1) * USERS_PAGE_SIZE)
            .limit(USERS_PAGE_SIZE)
            .toArray(),
        userCollection.countDocuments(filter),
        userCollection
            .aggregate<{ _id: { role: Role; blocked: boolean }; count: number }>([
                { $group: { _id: { role: "$role", blocked: { $eq: ["$status", "blocked"] } }, count: { $sum: 1 } } },
            ])
            .toArray(),
    ]);

    const counts = { all: 0, buyer: 0, seller: 0, admin: 0, blocked: 0 };
    for (const row of countRows) {
        counts.all += row.count;
        if (ROLES.includes(row._id.role)) counts[row._id.role] += row.count;
        if (row._id.blocked) counts.blocked += row.count;
    }

    return {
        ok: true,
        data: {
            items: items.map(toRow),
            meta: { total, page, pageSize: USERS_PAGE_SIZE, totalPages: Math.max(1, Math.ceil(total / USERS_PAGE_SIZE)) },
            counts,
        },
    };
}

/** GET /api/v1/admin/users/:id — account, seller application, buying and selling activity. */
async function getUser(id: string, admin: AuthUser): Promise<ServiceResult<UserDetails>> {
    const _id = parseUserId(id);
    const user = _id === null ? null : await userCollection.findOne({ _id });
    if (user === null || _id === null) return fail(404, "NOT_FOUND", "User not found.");
    const userId = String(_id);

    const [buyingRows, reviews, productRows, sellingRows, sessions] = await Promise.all([
        orderCollection
            .aggregate<{ orders: number; spent: number }>([
                { $match: { buyerId: userId, status: "paid" } },
                { $group: { _id: null, orders: { $sum: 1 }, spent: { $sum: "$total.amount" } } },
            ])
            .toArray(),
        reviewCollection.countDocuments({ buyerId: userId }),
        productCollection
            .aggregate<{ _id: ProductStatus; count: number }>([
                { $match: { sellerId: userId, deletedAt: null } },
                { $group: { _id: "$status", count: { $sum: 1 } } },
            ])
            .toArray(),
        orderCollection
            .aggregate<{ sales: number; earnings: number }>([
                { $match: { status: "paid", "items.sellerId": userId } },
                { $unwind: "$items" },
                { $match: { "items.sellerId": userId } },
                {
                    $group: {
                        _id: null,
                        sales: { $sum: 1 },
                        earnings: {
                            $sum: {
                                $ifNull: [
                                    "$items.sellerEarning.amount",
                                    { $subtract: ["$items.priceSnapshot.amount", { $round: [{ $multiply: ["$items.priceSnapshot.amount", COMMISSION_RATE] }, 0] }] },
                                ],
                            },
                        },
                    },
                },
            ])
            .toArray(),
        sessionCollection
            .find({ ...sessionsOf(_id), expiresAt: { $gt: new Date() } }, { projection: { updatedAt: 1, createdAt: 1 } })
            .sort({ updatedAt: -1 })
            .toArray(),
    ]);

    const productCount = Object.fromEntries(productRows.map((row) => [row._id, row.count])) as Partial<Record<ProductStatus, number>>;
    const app = user.sellerApplication ?? null;
    const extra = user as typeof user & { phone?: string | null; bio?: string | null };
    const latest = sessions[0] as { updatedAt?: Date; createdAt?: Date } | undefined;

    return {
        ok: true,
        data: {
            ...toRow(user),
            phone: extra.phone ?? null,
            bio: extra.bio ?? null,
            updatedAt: user.updatedAt,
            lastActiveAt: latest ? (latest.updatedAt ?? latest.createdAt ?? null) : null,
            activeSessions: sessions.length,
            isSelf: userId === admin.userId,
            sellerApplication: app
                ? {
                      storeName: app.storeName,
                      status: app.status,
                      submittedAt: app.submittedAt,
                      reviewedAt: app.reviewedAt,
                      rejectionReason: app.rejectionReason,
                  }
                : null,
            buying: { orders: buyingRows[0]?.orders ?? 0, spent: money(buyingRows[0]?.spent ?? 0), reviews },
            selling: {
                products: productRows.reduce((sum, row) => sum + row.count, 0),
                approved: productCount.approved ?? 0,
                pending: productCount.pending ?? 0,
                sales: sellingRows[0]?.sales ?? 0,
                earnings: money(sellingRows[0]?.earnings ?? 0),
            },
        },
    };
}

/** The one field a body may carry, checked against its allowed values. */
function readOnly<T extends string>(body: unknown, field: string, allowed: T[]): { value?: T; issues: FieldIssue[] } {
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
        return { issues: [{ field: "", code: "INVALID_BODY", message: "Body must be a JSON object." }] };
    }
    const record = body as Record<string, unknown>;
    const issues: FieldIssue[] = Object.keys(record)
        .filter((key) => key !== field)
        .map((key) => ({ field: key, code: "UNKNOWN_FIELD", message: "Unknown field." }));
    const value = record[field];
    if (typeof value !== "string" || !allowed.includes(value as T)) {
        issues.push({ field, code: "INVALID_FIELD", message: `${field} must be one of: ${allowed.join(", ")}.` });
        return { issues };
    }
    return { value: value as T, issues };
}

/** True when `userId` is the only admin who isn't blocked. */
async function isLastActiveAdmin(userId: ObjectId): Promise<boolean> {
    const others = await userCollection.countDocuments({ role: "admin", status: { $ne: "blocked" }, _id: { $ne: userId } });
    return others === 0;
}

/**
 * PATCH /api/v1/admin/users/:id/role { role } — buyer, seller or admin.
 * Admins can't change their own role, and the last active admin can't be demoted.
 */
async function changeRole(id: string, body: unknown, admin: AuthUser): Promise<ServiceResult<UserRow>> {
    const { value: role, issues } = readOnly(body, "role", ROLES);
    if (issues.length > 0 || role === undefined) return invalid(issues);

    const _id = parseUserId(id);
    const user = _id === null ? null : await userCollection.findOne({ _id });
    if (user === null || _id === null) return fail(404, "NOT_FOUND", "User not found.");

    if (String(_id) === admin.userId) return fail(403, "SELF_CHANGE", "You can't change your own role. Ask another admin.");
    if (user.role === role) return { ok: true, data: toRow(user) };
    if (user.role === "admin" && user.status !== "blocked" && (await isLastActiveAdmin(_id))) {
        return fail(409, "LAST_ADMIN", "This is the only active admin. Make someone else an admin first.");
    }

    // A buyer made a seller here has their pending application approved too, so it doesn't stay open.
    const now = new Date();
    const closesApplication = role === "seller" && user.sellerApplication?.status === "pending";
    const set: Record<string, unknown> = {
        role,
        updatedAt: now,
        ...(closesApplication
            ? { "sellerApplication.status": "approved", "sellerApplication.reviewedAt": now, "sellerApplication.reviewedBy": admin.userId }
            : {}),
    };

    // The role in the filter makes two admins changing the same account at once fail instead of overwriting.
    const updated = await userCollection.findOneAndUpdate({ _id, role: user.role }, { $set: set }, { returnDocument: "after" });
    if (updated === null) return fail(409, "CONFLICT", "This account was changed by someone else. Reload and try again.");
    return { ok: true, data: toRow(updated) };
}

/**
 * PATCH /api/v1/admin/users/:id/status { status } — block or unblock.
 * Blocking ends every session at once; the sign-in hook and verifyToken keep them out until unblocked.
 */
async function changeStatus(id: string, body: unknown, admin: AuthUser): Promise<ServiceResult<UserRow>> {
    const { value: status, issues } = readOnly(body, "status", ACCOUNT_STATUSES);
    if (issues.length > 0 || status === undefined) return invalid(issues);

    const _id = parseUserId(id);
    const user = _id === null ? null : await userCollection.findOne({ _id });
    if (user === null || _id === null) return fail(404, "NOT_FOUND", "User not found.");

    if (status === "blocked") {
        if (String(_id) === admin.userId) return fail(403, "SELF_CHANGE", "You can't block your own account.");
        if (user.role === "admin" && (await isLastActiveAdmin(_id))) {
            return fail(409, "LAST_ADMIN", "This is the only active admin and can't be blocked.");
        }
    }

    const updated = await userCollection.findOneAndUpdate({ _id }, { $set: { status, updatedAt: new Date() } }, { returnDocument: "after" });
    if (updated === null) return fail(404, "NOT_FOUND", "User not found.");
    if (status === "blocked") await sessionCollection.deleteMany(sessionsOf(_id));

    return { ok: true, data: toRow(updated) };
}

export default { getOverview, getProfile, listUsers, getUser, changeRole, changeStatus };
