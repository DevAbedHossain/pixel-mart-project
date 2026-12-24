import { categoryCollection } from "../category/category.model.ts";
import { productCollection, type Money, type ProductStatus } from "../catalog/catalog.model.ts";
import { orderCollection, type OrderStatus } from "../payment/payment.model.ts";
import { COMMISSION_RATE } from "../payment/payment.service.ts";
import { monthKey, monthStart, TIME_ZONE } from "../sales/sales.service.ts";
import { userCollection } from "../seller/seller.model.ts";
import { ObjectId } from "mongodb";
import type { AuthUser } from "../identity/auth.guard.ts";
import type {
    ActivityItem,
    AdminOverview,
    AdminProfile,
    ApplicationDecision,
    CategoryShare,
    ProductDecision,
    RegistrationMonth,
    RevenueMonth,
    ServiceResult,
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

export default { getOverview, getProfile };
