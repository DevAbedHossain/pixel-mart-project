import { ObjectId, type Document } from "mongodb";
import { productCollection, type Money, type Product } from "../catalog/catalog.model.ts";
import type { AuthUser } from "../identity/auth.guard.ts";
import { orderCollection } from "../payment/payment.model.ts";
import { COMMISSION_RATE } from "../payment/payment.service.ts";
import type {
    BestSeller,
    FieldIssue,
    MonthPoint,
    SaleRow,
    SalesPage,
    SellerEarnings,
    SellerOverview,
    ServiceResult,
} from "./sales.model.ts";

/* ---------- Rules ---------- */

const SALES_PAGE_SIZE = 10;
const BEST_SELLERS = 5;
const CHART_MONTHS = 12;
const CURRENCY = "USD";
/** Months are counted in Bangladesh time, like every date the site shows. No DST, so a fixed offset is exact. */
export const TIME_ZONE = "Asia/Dhaka";
const ZONE_OFFSET_MS = 6 * 60 * 60 * 1000;

const fail = (status: number, code: string, message: string, details?: FieldIssue[]): ServiceResult<never> => ({
    ok: false,
    status,
    code,
    message,
    ...(details ? { details } : {}),
});

const money = (amount: number): Money => ({ amount, currency: CURRENCY });
const parseId = (id: unknown) => (typeof id === "string" && /^[a-f0-9]{24}$/i.test(id) ? new ObjectId(id) : null);

function parsePage(raw: unknown, issues: FieldIssue[]): number {
    if (raw === undefined || raw === "") return 1;
    const page = Number(raw);
    if (!Number.isInteger(page) || page < 1 || page > 10_000) {
        issues.push({ field: "page", code: "INVALID_FIELD", message: "page must be a whole number of 1 or more." });
        return 1;
    }
    return page;
}

/* ---------- Shared pipeline ---------- */

/**
 * The seller's sold items: one document per order item of a paid order.
 * Commission and earning are read from the item (fixed at checkout); the
 * fallback only covers items written before those fields existed.
 */
function soldItems(sellerId: string, productId?: ObjectId): Document[] {
    const itemMatch: Document = { "items.sellerId": sellerId, ...(productId ? { "items.productId": productId } : {}) };
    return [
        { $match: { status: "paid", "items.sellerId": sellerId } },
        { $unwind: "$items" },
        { $match: itemMatch },
        {
            $project: {
                _id: 0,
                orderId: "$_id",
                productId: "$items.productId",
                title: "$items.titleSnapshot",
                soldAt: { $ifNull: ["$paidAt", "$createdAt"] },
                gross: "$items.priceSnapshot.amount",
                commission: {
                    $ifNull: ["$items.commission.amount", { $round: [{ $multiply: ["$items.priceSnapshot.amount", COMMISSION_RATE] }, 0] }],
                },
            },
        },
        { $addFields: { net: { $subtract: ["$gross", "$commission"] } } },
    ];
}

/** "YYYY-MM" for a date, in Bangladesh time. */
export function monthKey(date: Date): string {
    const local = new Date(date.getTime() + ZONE_OFFSET_MS);
    return `${local.getUTCFullYear()}-${String(local.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Start of the month `back` months before the current one, in Bangladesh time. */
export function monthStart(back: number, now = new Date()): Date {
    const local = new Date(now.getTime() + ZONE_OFFSET_MS);
    return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() - back, 1) - ZONE_OFFSET_MS);
}

type MonthRow = { _id: string; sales: number; gross: number; commission: number; net: number };

const toPoint = (month: string, row?: MonthRow): MonthPoint => ({
    month,
    sales: row?.sales ?? 0,
    gross: money(row?.gross ?? 0),
    commission: money(row?.commission ?? 0),
    earnings: money(row?.net ?? 0),
});

/** Every month with sales (newest first), and the last 12 months with gaps filled (oldest first). */
async function monthlyFor(sellerId: string): Promise<{ history: MonthPoint[]; chart: MonthPoint[] }> {
    const rows = await orderCollection
        .aggregate<MonthRow>([
            ...soldItems(sellerId),
            {
                $group: {
                    _id: { $dateToString: { date: "$soldAt", format: "%Y-%m", timezone: TIME_ZONE } },
                    sales: { $sum: 1 },
                    gross: { $sum: "$gross" },
                    commission: { $sum: "$commission" },
                    net: { $sum: "$net" },
                },
            },
            { $sort: { _id: -1 } },
        ])
        .toArray();

    const byMonth = new Map(rows.map((row) => [row._id, row]));
    const chart = Array.from({ length: CHART_MONTHS }, (_, i) => {
        const key = monthKey(monthStart(CHART_MONTHS - 1 - i));
        return toPoint(key, byMonth.get(key));
    });
    return { history: rows.map((row) => toPoint(row._id, row)), chart };
}

type Totals = { count: number; gross: number; commission: number; net: number };

async function totalsFor(sellerId: string, productId?: ObjectId, since?: Date): Promise<Totals> {
    const [row] = await orderCollection
        .aggregate<Totals>([
            ...soldItems(sellerId, productId),
            ...(since ? [{ $match: { soldAt: { $gte: since } } }] : []),
            {
                $group: {
                    _id: null,
                    count: { $sum: 1 },
                    gross: { $sum: "$gross" },
                    commission: { $sum: "$commission" },
                    net: { $sum: "$net" },
                },
            },
        ])
        .toArray();
    return row ?? { count: 0, gross: 0, commission: 0, net: 0 };
}

/* ---------- Overview ---------- */

/** GET /api/v1/sales/overview — product counts, sales, earnings, rating, monthly chart, best sellers. */
async function getOverview(seller: AuthUser): Promise<ServiceResult<SellerOverview>> {
    const sellerId = seller.userId;

    const [statusRows, ratingRow, totals, monthly, best] = await Promise.all([
        productCollection
            .aggregate<{ _id: Product["status"]; count: number }>([
                { $match: { sellerId, deletedAt: null } },
                { $group: { _id: "$status", count: { $sum: 1 } } },
            ])
            .toArray(),
        // Same rule as the public seller page: the average of rated products' averages.
        productCollection
            .aggregate<{ average: number; count: number }>([
                { $match: { sellerId, deletedAt: null, "rating.count": { $gt: 0 } } },
                { $group: { _id: null, average: { $avg: "$rating.average" }, count: { $sum: "$rating.count" } } },
            ])
            .toArray(),
        totalsFor(sellerId),
        monthlyFor(sellerId),
        orderCollection
            .aggregate<{ _id: ObjectId; title: string; sales: number; gross: number; net: number }>([
                ...soldItems(sellerId),
                {
                    $group: {
                        _id: "$productId",
                        title: { $last: "$title" },
                        sales: { $sum: 1 },
                        gross: { $sum: "$gross" },
                        net: { $sum: "$net" },
                    },
                },
                { $sort: { sales: -1, gross: -1, _id: 1 } },
                { $limit: BEST_SELLERS },
            ])
            .toArray(),
    ]);

    const counts = Object.fromEntries(statusRows.map((row) => [row._id, row.count])) as Partial<Record<Product["status"], number>>;
    const products = await productCollection
        .find({ _id: { $in: best.map((row) => row._id) } }, { projection: { slug: 1, name: 1, thumbnail: 1, status: 1, rating: 1, deletedAt: 1 } })
        .toArray();
    const productById = new Map(products.map((product) => [String(product._id), product]));

    const bestSellers: BestSeller[] = best.map((row) => {
        const product = productById.get(String(row._id));
        const gone = !product || product.deletedAt !== null;
        return {
            productId: String(row._id),
            name: product?.name ?? row.title,
            slug: gone || product.status !== "approved" ? null : product.slug,
            thumbnail: product?.thumbnail ?? null,
            status: gone ? "deleted" : product.status,
            sales: row.sales,
            gross: money(row.gross),
            earnings: money(row.net),
            rating: product?.rating ?? { average: 0, count: 0 },
        };
    });

    return {
        ok: true,
        data: {
            products: {
                total: statusRows.reduce((sum, row) => sum + row.count, 0),
                approved: counts.approved ?? 0,
                pending: counts.pending ?? 0,
                rejected: counts.rejected ?? 0,
                archived: counts.archived ?? 0,
            },
            sales: { count: totals.count, gross: money(totals.gross), commission: money(totals.commission), earnings: money(totals.net) },
            rating: { average: Math.round((ratingRow[0]?.average ?? 0) * 10) / 10, count: ratingRow[0]?.count ?? 0 },
            monthly: monthly.chart,
            bestSellers,
        },
    };
}

/* ---------- Sales table ---------- */

/** GET /api/v1/sales?page=&productId= — the seller's sold items, newest first. */
async function listSales(query: Record<string, unknown>, seller: AuthUser): Promise<ServiceResult<SalesPage>> {
    const issues: FieldIssue[] = [];
    const page = parsePage(query.page, issues);
    let productId: ObjectId | undefined;
    if (query.productId !== undefined && query.productId !== "") {
        productId = parseId(query.productId) ?? undefined;
        if (!productId) issues.push({ field: "productId", code: "INVALID_FIELD", message: "productId must be a product id." });
    }
    if (issues.length > 0) return fail(400, "VALIDATION_ERROR", "Some query values are invalid.", issues);

    const sellerId = seller.userId;
    const [rows, totals, soldProducts] = await Promise.all([
        orderCollection
            .aggregate<{ orderId: ObjectId; productId: ObjectId; title: string; soldAt: Date; gross: number; commission: number; net: number }>([
                ...soldItems(sellerId, productId),
                { $sort: { soldAt: -1, orderId: -1 } },
                { $skip: (page - 1) * SALES_PAGE_SIZE },
                { $limit: SALES_PAGE_SIZE },
            ])
            .toArray(),
        totalsFor(sellerId, productId),
        orderCollection
            .aggregate<{ _id: ObjectId; title: string }>([
                ...soldItems(sellerId),
                { $group: { _id: "$productId", title: { $last: "$title" } } },
            ])
            .toArray(),
    ]);

    // Current names and links; a deleted product keeps the name it was sold under.
    const ids = [...new Set([...rows.map((row) => String(row.productId)), ...soldProducts.map((row) => String(row._id))])];
    const products = await productCollection
        .find({ _id: { $in: ids.map((id) => new ObjectId(id)) } }, { projection: { name: 1, slug: 1, thumbnail: 1, status: 1, deletedAt: 1 } })
        .toArray();
    const productById = new Map(products.map((product) => [String(product._id), product]));

    const items: SaleRow[] = rows.map((row) => {
        const product = productById.get(String(row.productId));
        const live = product && product.deletedAt === null && product.status === "approved";
        return {
            orderId: String(row.orderId),
            productId: String(row.productId),
            productName: product?.deletedAt === null ? product.name : row.title,
            productSlug: live ? product.slug : null,
            thumbnail: product?.thumbnail ?? null,
            purchasedAt: row.soldAt,
            quantity: 1,
            gross: money(row.gross),
            commission: money(row.commission),
            net: money(row.net),
        };
    });

    return {
        ok: true,
        data: {
            items,
            meta: { total: totals.count, page, pageSize: SALES_PAGE_SIZE, totalPages: Math.ceil(totals.count / SALES_PAGE_SIZE) },
            totals: { count: totals.count, gross: money(totals.gross), commission: money(totals.commission), net: money(totals.net) },
            products: soldProducts
                .map((row) => {
                    const product = productById.get(String(row._id));
                    return { id: String(row._id), name: product?.deletedAt === null ? product.name : row.title };
                })
                .sort((a, b) => a.name.localeCompare(b.name)),
        },
    };
}

/* ---------- Earnings ---------- */

/** GET /api/v1/sales/earnings — gross, 10% commission, 90% net, and the monthly history. */
async function getEarnings(seller: AuthUser): Promise<ServiceResult<SellerEarnings>> {
    const [totals, thisMonth, monthly] = await Promise.all([
        totalsFor(seller.userId),
        totalsFor(seller.userId, undefined, monthStart(0)),
        monthlyFor(seller.userId),
    ]);

    return {
        ok: true,
        data: {
            commissionRate: COMMISSION_RATE,
            totals: { sales: totals.count, gross: money(totals.gross), commission: money(totals.commission), net: money(totals.net) },
            thisMonth: { sales: thisMonth.count, gross: money(thisMonth.gross), net: money(thisMonth.net) },
            monthly: monthly.chart,
            history: monthly.history,
        },
    };
}

export default { getOverview, listSales, getEarnings };
