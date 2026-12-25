import { categoryCollection } from "../category/category.model.ts";
import { productCollection, type Money, type ProductStatus } from "../catalog/catalog.model.ts";
import { orderCollection, paymentCollection, type Order, type OrderStatus, type Payment } from "../payment/payment.model.ts";
import { COMMISSION_RATE } from "../payment/payment.service.ts";
import { monthKey, monthStart, TIME_ZONE } from "../sales/sales.service.ts";
import { userCollection } from "../seller/seller.model.ts";
import { ObjectId, type Filter } from "mongodb";
import { db } from "../../config/db.ts";
import { reviewCollection, VISIBLE_REVIEW, type Review } from "../review/review.model.ts";
import { refreshProductRating } from "../review/review.service.ts";
import type { UserWithApplication } from "../seller/seller.model.ts";
import type { AuthUser } from "../identity/auth.guard.ts";
import {
    ACCOUNT_STATUSES,
    ORDER_STATUSES,
    PAYMENT_STATUSES,
    REVIEW_STATES,
    ROLES,
    type AdminReviewRow,
    type ReviewState,
    type ReviewsPage,
    type PaymentDetails,
    type PaymentRow,
    type PaymentStatus,
    type PaymentsPage,
    type OrderActivity,
    type OrderBuyer,
    type OrderDetailItem,
    type OrderDetails,
    type OrderRow,
    type OrdersPage,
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
        reviewCollection.countDocuments({ buyerId: userId, ...VISIBLE_REVIEW }),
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

/* ---------- Order management ---------- */

const ORDERS_PAGE_SIZE = 10;

/** Reads ?search=&status=&page= shared by the orders and payments lists. */
function readListQuery<S extends string>(query: Record<string, unknown>, statuses: S[]) {
    const issues: FieldIssue[] = [];
    for (const key of Object.keys(query)) {
        if (!["search", "status", "page"].includes(key)) issues.push({ field: key, code: "UNKNOWN_FIELD", message: "Unknown query parameter." });
    }
    if (query.search !== undefined && typeof query.search !== "string") issues.push({ field: "search", code: "INVALID_FIELD", message: "search must be text." });
    const search = typeof query.search === "string" ? query.search.trim() : "";
    if (search.length > 100) issues.push({ field: "search", code: "INVALID_FIELD", message: "search can be at most 100 characters." });

    const status = query.status === undefined || query.status === "" ? undefined : (query.status as S);
    if (status !== undefined && !statuses.includes(status)) {
        issues.push({ field: "status", code: "INVALID_FIELD", message: `status must be one of: ${statuses.join(", ")}.` });
    }

    let page = 1;
    if (query.page !== undefined && query.page !== "") {
        page = Number(query.page);
        if (!Number.isInteger(page) || page < 1 || page > 10_000) {
            issues.push({ field: "page", code: "INVALID_FIELD", message: "page must be a whole number of 1 or more." });
        }
    }
    return { search, status, page, issues };
}

/**
 * Order search: a full order id, the short order number buyers see (#1A2B3C4D, the id's last 8
 * characters), or part of the buyer's email or name.
 */
async function orderSearchFilter(search: string): Promise<Filter<Order>> {
    const text = search.replace(/^#/, "").trim();
    if (/^[a-f0-9]{24}$/i.test(text)) return { _id: new ObjectId(text) };

    const ors: Filter<Order>[] = [];
    if (/^[a-f0-9]{6,23}$/i.test(text)) {
        ors.push({ $expr: { $regexMatch: { input: { $toString: "$_id" }, regex: `${text}$`, options: "i" } } });
    }
    const pattern = new RegExp(escapeRegex(text), "i");
    const buyers = await userCollection.find({ $or: [{ email: pattern }, { name: pattern }] }, { projection: { _id: 1 } }).toArray();
    if (buyers.length) ors.push({ buyerId: { $in: buyers.map((buyer) => String(buyer._id)) } });

    // Nothing can match: an impossible filter keeps the paging and counts code simple.
    return ors.length ? { $or: ors } : { _id: { $in: [] } };
}

/** Current name, email and photo of each buyer on the page. */
async function buyersOf(orders: Pick<Order, "buyerId">[]): Promise<Map<string, OrderBuyer>> {
    const ids = [...new Set(orders.map((order) => order.buyerId))].map(parseUserId).filter((id): id is ObjectId => id !== null);
    const users = ids.length ? await userCollection.find({ _id: { $in: ids } }, { projection: { name: 1, email: 1, image: 1 } }).toArray() : [];
    return new Map(users.map((user) => [String(user._id), { id: String(user._id), name: user.name, email: user.email, image: user.image ?? null }]));
}

const missingBuyer = (id: string): OrderBuyer => ({ id, name: "Deleted account", email: null, image: null });

/**
 * GET /api/v1/admin/orders?search=&status=&page= — every order, newest first.
 * Read-only: an order only becomes paid when the SSLCommerz validation API confirms it.
 */
async function listOrders(query: Record<string, unknown>): Promise<ServiceResult<OrdersPage>> {
    const { search, status, page, issues } = readListQuery(query, ORDER_STATUSES);
    if (issues.length > 0) return invalid(issues);

    const searchFilter: Filter<Order> = search ? await orderSearchFilter(search) : {};
    const filter: Filter<Order> = status ? { $and: [searchFilter, { status }] } : searchFilter;

    const [orders, total, countRows] = await Promise.all([
        orderCollection
            .find(filter, { projection: { buyerId: 1, items: 1, total: 1, status: 1, payment: 1, createdAt: 1, paidAt: 1 } })
            .sort({ createdAt: -1, _id: -1 })
            .skip((page - 1) * ORDERS_PAGE_SIZE)
            .limit(ORDERS_PAGE_SIZE)
            .toArray(),
        orderCollection.countDocuments(filter),
        orderCollection.aggregate<{ _id: OrderStatus; count: number }>([{ $match: searchFilter }, { $group: { _id: "$status", count: { $sum: 1 } } }]).toArray(),
    ]);

    const [buyers, payments] = await Promise.all([
        buyersOf(orders),
        orders.length
            ? paymentCollection.find({ orderId: { $in: orders.map((order) => order._id) } }, { projection: { orderId: 1, status: 1 } }).toArray()
            : [],
    ]);
    const paymentStatus = new Map(payments.map((payment) => [String(payment.orderId), payment.status]));

    const counts = { all: 0, pending: 0, paid: 0, failed: 0, cancelled: 0 };
    for (const row of countRows) {
        counts[row._id] = row.count;
        counts.all += row.count;
    }

    const items: OrderRow[] = orders.map((order) => ({
        id: String(order._id),
        buyer: buyers.get(order.buyerId) ?? missingBuyer(order.buyerId),
        items: order.items.map((item) => ({ productId: String(item.productId), title: item.titleSnapshot })),
        total: order.total,
        status: order.status,
        paymentStatus: paymentStatus.get(String(order._id)) ?? null,
        tranId: order.payment.tranId,
        createdAt: order.createdAt,
        paidAt: order.paidAt,
    }));

    return {
        ok: true,
        data: {
            items,
            meta: { total, page, pageSize: ORDERS_PAGE_SIZE, totalPages: Math.max(1, Math.ceil(total / ORDERS_PAGE_SIZE)) },
            counts,
        },
    };
}

/** GET /api/v1/admin/orders/:id — items with sellers and earnings, the verified payment, and the activity log. */
async function getOrder(id: string): Promise<ServiceResult<OrderDetails>> {
    const _id = parseUserId(id);
    const order = _id === null ? null : await orderCollection.findOne({ _id });
    if (order === null) return fail(404, "NOT_FOUND", "Order not found.");

    const productIds = order.items.map((item) => item.productId);
    const sellerIds = [...new Set(order.items.map((item) => item.sellerId))].map(parseUserId).filter((sid): sid is ObjectId => sid !== null);
    const [buyers, payment, products, sellers] = await Promise.all([
        buyersOf([order]),
        paymentCollection.findOne({ orderId: order._id }),
        productCollection.find({ _id: { $in: productIds } }, { projection: { slug: 1, thumbnail: 1, status: 1, deletedAt: 1, sellerName: 1 } }).toArray(),
        sellerIds.length ? userCollection.find({ _id: { $in: sellerIds } }, { projection: { name: 1 } }).toArray() : [],
    ]);
    const productOf = new Map(products.map((product) => [String(product._id), product]));
    const sellerName = new Map(sellers.map((seller) => [String(seller._id), seller.name]));
    const currency = order.total.currency;

    const items: OrderDetailItem[] = order.items.map((item) => {
        const product = productOf.get(String(item.productId));
        const commission = item.commission?.amount ?? Math.round(item.priceSnapshot.amount * (order.commissionRate ?? COMMISSION_RATE));
        return {
            productId: String(item.productId),
            title: item.titleSnapshot,
            slug: product?.slug ?? null,
            thumbnail: product?.thumbnail ?? null,
            productStatus: product ? (product.deletedAt ? "deleted" : product.status) : null,
            seller: { id: item.sellerId, name: sellerName.get(item.sellerId) ?? product?.sellerName ?? "Unknown seller" },
            price: item.priceSnapshot,
            commission: { amount: commission, currency },
            sellerEarning: item.sellerEarning ?? { amount: item.priceSnapshot.amount - commission, currency },
            downloads: item.downloadCount ?? 0,
            lastDownloadedAt: item.lastDownloadedAt ?? null,
        };
    });

    // Activity: created, every gateway event, paid, and each item's latest download.
    const activity: OrderActivity[] = [{ type: "created", event: null, at: order.createdAt, note: null }];
    for (const event of payment?.events ?? []) activity.push({ type: "payment", event: event.type, at: event.at, note: event.note });
    if (order.paidAt) activity.push({ type: "paid", event: null, at: order.paidAt, note: null });
    for (const item of items) {
        if (item.lastDownloadedAt) {
            activity.push({ type: "download", event: null, at: item.lastDownloadedAt, note: `${item.title} (${item.downloads} ${item.downloads === 1 ? "download" : "downloads"} in total)` });
        }
    }
    activity.sort((a, b) => a.at.getTime() - b.at.getTime());

    const commission = items.reduce((sum, item) => sum + item.commission.amount, 0);
    return {
        ok: true,
        data: {
            id: String(order._id),
            buyer: buyers.get(order.buyerId) ?? missingBuyer(order.buyerId),
            items,
            subtotal: order.subtotal,
            discount: order.discount,
            total: order.total,
            commission: { amount: order.status === "paid" ? commission : 0, currency },
            sellerEarnings: { amount: order.status === "paid" ? order.total.amount - commission : 0, currency },
            status: order.status,
            paymentStatus: payment?.status ?? null,
            tranId: order.payment.tranId,
            createdAt: order.createdAt,
            paidAt: order.paidAt,
            payment: payment
                ? {
                      gateway: payment.gateway,
                      tranId: payment.tranId,
                      status: payment.status,
                      amount: payment.amount,
                      valId: payment.validation?.valId ?? null,
                      validatedAt: payment.validation?.validatedAt ?? null,
                      bankTranId: payment.validation?.bankTranId ?? null,
                      cardType: payment.validation?.cardType ?? null,
                      cardBrand: payment.validation?.cardBrand ?? null,
                      riskTitle: payment.validation?.riskTitle ?? null,
                      failureReason: payment.failureReason,
                  }
                : null,
            activity,
        },
    };
}

/* ---------- Payment management ---------- */

const PAYMENTS_PAGE_SIZE = 10;

function toPaymentRow(payment: Payment): PaymentRow {
    return {
        id: String(payment._id),
        tranId: payment.tranId,
        orderId: String(payment.orderId),
        buyer: { id: payment.buyerId, name: payment.buyerName, email: payment.buyerEmail },
        gateway: payment.gateway,
        amount: payment.amount,
        status: payment.status,
        validatedAt: payment.validation?.validatedAt ?? null,
        createdAt: payment.createdAt,
    };
}

/**
 * GET /api/v1/admin/payments?search=&status=&page= — newest first.
 * `search` matches the transaction id (ours or the bank's), any part of it, case-insensitive.
 */
async function listPayments(query: Record<string, unknown>): Promise<ServiceResult<PaymentsPage>> {
    const { search, status, page, issues } = readListQuery(query, PAYMENT_STATUSES);
    if (issues.length > 0) return invalid(issues);

    const pattern = search ? new RegExp(escapeRegex(search), "i") : null;
    const searchFilter: Filter<Payment> = pattern ? { $or: [{ tranId: pattern }, { "validation.bankTranId": pattern }] } : {};
    const filter: Filter<Payment> = status ? { ...searchFilter, status } : searchFilter;

    const [payments, total, countRows] = await Promise.all([
        paymentCollection
            .find(filter, { projection: { sessionKey: 0, events: 0 } })
            .sort({ createdAt: -1, _id: -1 })
            .skip((page - 1) * PAYMENTS_PAGE_SIZE)
            .limit(PAYMENTS_PAGE_SIZE)
            .toArray(),
        paymentCollection.countDocuments(filter),
        paymentCollection.aggregate<{ _id: PaymentStatus; count: number }>([{ $match: searchFilter }, { $group: { _id: "$status", count: { $sum: 1 } } }]).toArray(),
    ]);

    const counts = { all: 0, initiated: 0, paid: 0, failed: 0, cancelled: 0 };
    for (const row of countRows) {
        counts[row._id] = row.count;
        counts.all += row.count;
    }

    return {
        ok: true,
        data: {
            items: payments.map(toPaymentRow),
            meta: { total, page, pageSize: PAYMENTS_PAGE_SIZE, totalPages: Math.max(1, Math.ceil(total / PAYMENTS_PAGE_SIZE)) },
            counts,
        },
    };
}

/** GET /api/v1/admin/payments/:id — validation details and the gateway event log. */
async function getPayment(id: string): Promise<ServiceResult<PaymentDetails>> {
    const _id = parseUserId(id);
    const payment = _id === null ? null : await paymentCollection.findOne({ _id }, { projection: { sessionKey: 0 } });
    if (payment === null) return fail(404, "NOT_FOUND", "Payment not found.");

    const order = await orderCollection.findOne({ _id: payment.orderId }, { projection: { status: 1 } });
    const v = payment.validation;
    return {
        ok: true,
        data: {
            ...toPaymentRow(payment),
            orderStatus: order?.status ?? null,
            failureReason: payment.failureReason,
            updatedAt: payment.updatedAt,
            validation: v
                ? {
                      valId: v.valId,
                      gatewayStatus: v.gatewayStatus,
                      bankTranId: v.bankTranId,
                      cardType: v.cardType,
                      cardBrand: v.cardBrand,
                      cardIssuer: v.cardIssuer,
                      cardIssuerCountry: v.cardIssuerCountry,
                      chargedAmount: v.chargedAmount,
                      settledAmount: v.settledAmount,
                      storeAmount: v.storeAmount,
                      currencyRate: v.currencyRate,
                      riskLevel: v.riskLevel,
                      riskTitle: v.riskTitle,
                      gatewayTranDate: v.gatewayTranDate,
                      validatedAt: v.validatedAt,
                  }
                : null,
            events: payment.events.map((event) => ({ type: event.type, at: event.at, note: event.note })),
        },
    };
}

/* ---------- Review management ---------- */

const REVIEWS_PAGE_SIZE = 10;
const REASON_MIN = 5;
const REASON_MAX = 500;

/** Product and moderating-admin details for a page of reviews (one query each). */
async function toReviewRows(reviews: Review[]): Promise<AdminReviewRow[]> {
    const productIds = [...new Set(reviews.map((review) => String(review.productId)))].map((id) => new ObjectId(id));
    const adminIds = [...new Set(reviews.map((review) => review.removal?.removedBy).filter((id): id is string => Boolean(id)))]
        .map(parseUserId)
        .filter((id): id is ObjectId => id !== null);
    const [products, admins] = await Promise.all([
        productIds.length
            ? productCollection.find({ _id: { $in: productIds } }, { projection: { name: 1, slug: 1, thumbnail: 1, status: 1, deletedAt: 1 } }).toArray()
            : [],
        adminIds.length ? userCollection.find({ _id: { $in: adminIds } }, { projection: { name: 1 } }).toArray() : [],
    ]);
    const productOf = new Map(products.map((product) => [String(product._id), product]));
    const adminName = new Map(admins.map((admin) => [String(admin._id), admin.name]));

    return reviews.map((review) => {
        const product = productOf.get(String(review.productId));
        const status = product ? (product.deletedAt ? "deleted" : product.status) : "deleted";
        const removedBy = review.removal ? adminName.get(review.removal.removedBy) : undefined;
        return {
            id: String(review._id),
            rating: review.rating,
            comment: review.comment,
            reviewer: { id: review.buyerId, name: review.buyerName, image: review.buyerImage },
            product: {
                id: String(review.productId),
                name: product?.name ?? "Deleted product",
                slug: status === "approved" ? product!.slug : null,
                thumbnail: product?.thumbnail ?? null,
                status,
            },
            createdAt: review.createdAt,
            updatedAt: review.updatedAt,
            removal: review.removal
                ? { reason: review.removal.reason, removedAt: review.removal.removedAt, removedBy: removedBy ? { id: review.removal.removedBy, name: removedBy } : null }
                : null,
        };
    });
}

/**
 * GET /api/v1/admin/reviews?search=&status=published|removed&rating=1-5&page= — newest first.
 * `search` matches the reviewer's name, the comment or the product name.
 */
async function listReviews(query: Record<string, unknown>): Promise<ServiceResult<ReviewsPage>> {
    const { rating: rawRating, ...rest } = query;
    const { search, status, page, issues } = readListQuery<ReviewState>(rest, REVIEW_STATES);
    const rating = rawRating === undefined || rawRating === "" ? undefined : Number(rawRating);
    if (rating !== undefined && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
        issues.push({ field: "rating", code: "INVALID_FIELD", message: "rating must be a whole number from 1 to 5." });
    }
    if (issues.length > 0) return invalid(issues);

    const base: Filter<Review> = rating ? { rating } : {};
    if (search) {
        const pattern = new RegExp(escapeRegex(search), "i");
        const products = await productCollection.find({ name: pattern }, { projection: { _id: 1 } }).toArray();
        base.$or = [{ buyerName: pattern }, { comment: pattern }, ...(products.length ? [{ productId: { $in: products.map((p) => p._id) } }] : [])];
    }
    const filter: Filter<Review> =
        status === "removed" ? { ...base, removal: { $ne: null } } : status === "published" ? { ...base, ...VISIBLE_REVIEW } : base;

    const [reviews, total, removed, all] = await Promise.all([
        reviewCollection
            .find(filter)
            .sort({ createdAt: -1, _id: -1 })
            .skip((page - 1) * REVIEWS_PAGE_SIZE)
            .limit(REVIEWS_PAGE_SIZE)
            .toArray(),
        reviewCollection.countDocuments(filter),
        reviewCollection.countDocuments({ ...base, removal: { $ne: null } }),
        reviewCollection.countDocuments(base),
    ]);

    return {
        ok: true,
        data: {
            items: await toReviewRows(reviews),
            meta: { total, page, pageSize: REVIEWS_PAGE_SIZE, totalPages: Math.max(1, Math.ceil(total / REVIEWS_PAGE_SIZE)) },
            counts: { all, published: all - removed, removed },
        },
    };
}

/**
 * PATCH /api/v1/admin/reviews/:id/remove { reason } — hides a review that breaks the rules.
 * It disappears from the product page, the rating is recalculated, and the buyer sees the reason.
 */
async function removeReview(id: string, body: unknown, admin: AuthUser): Promise<ServiceResult<AdminReviewRow>> {
    const issues: FieldIssue[] = [];
    const record = typeof body === "object" && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
    if (record === null) issues.push({ field: "", code: "INVALID_BODY", message: "Body must be a JSON object." });
    for (const key of Object.keys(record ?? {})) {
        if (key !== "reason") issues.push({ field: key, code: "UNKNOWN_FIELD", message: "Unknown field." });
    }
    const reason = typeof record?.reason === "string" ? record.reason.trim() : "";
    if (reason.length < REASON_MIN || reason.length > REASON_MAX) {
        issues.push({ field: "reason", code: "INVALID_FIELD", message: `A moderation reason of ${REASON_MIN}–${REASON_MAX} characters is required.` });
    }
    if (issues.length > 0) return invalid(issues);

    const _id = parseUserId(id);
    if (_id === null) return fail(404, "NOT_FOUND", "Review not found.");
    const updated = await reviewCollection.findOneAndUpdate(
        { _id, ...VISIBLE_REVIEW },
        { $set: { removal: { reason, removedBy: admin.userId, removedAt: new Date() } } },
        { returnDocument: "after" }
    );
    if (updated === null) {
        const exists = await reviewCollection.countDocuments({ _id });
        return exists ? fail(409, "ALREADY_REMOVED", "This review was already removed.") : fail(404, "NOT_FOUND", "Review not found.");
    }

    await refreshProductRating(updated.productId);
    const [row] = await toReviewRows([updated]);
    return { ok: true, data: row! };
}

/** PATCH /api/v1/admin/reviews/:id/restore — puts a removed review back (for mistakes). */
async function restoreReview(id: string): Promise<ServiceResult<AdminReviewRow>> {
    const _id = parseUserId(id);
    if (_id === null) return fail(404, "NOT_FOUND", "Review not found.");
    const updated = await reviewCollection.findOneAndUpdate({ _id, removal: { $ne: null } }, { $set: { removal: null } }, { returnDocument: "after" });
    if (updated === null) {
        const exists = await reviewCollection.countDocuments({ _id });
        return exists ? fail(409, "NOT_REMOVED", "This review isn't removed.") : fail(404, "NOT_FOUND", "Review not found.");
    }

    await refreshProductRating(updated.productId);
    const [row] = await toReviewRows([updated]);
    return { ok: true, data: row! };
}

export default {
    listReviews,
    removeReview,
    restoreReview,
    getOverview,
    getProfile,
    listUsers,
    getUser,
    changeRole,
    changeStatus,
    listOrders,
    getOrder,
    listPayments,
    getPayment,
};
