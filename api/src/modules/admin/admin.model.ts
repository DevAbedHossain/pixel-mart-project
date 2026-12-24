import type { Money } from "../catalog/catalog.model.ts";

/*
 * No collection of its own: the admin overview reads `user`, `products`,
 * `categories` and `orders`. Revenue counts paid orders only, which are the
 * ones the SSLCommerz validation API confirmed.
 */

/* ---------- Service result ---------- */

export interface ServiceError {
    status: number;
    code: string;
    message: string;
}

export type ServiceResult<T> = { ok: true; data: T } | ({ ok: false } & ServiceError);

/* ---------- Responses ---------- */

/** One calendar month (Asia/Dhaka), oldest first in every series. */
export interface RevenueMonth {
    month: string;
    orders: number;
    revenue: Money;
    commission: Money;
}

export interface RegistrationMonth {
    month: string;
    buyers: number;
    sellers: number;
    total: number;
}

export interface CategoryShare {
    id: string;
    name: string;
    slug: string;
    isActive: boolean;
    /** Approved, not deleted products. */
    products: number;
}

export interface PendingProduct {
    id: string;
    name: string;
    thumbnail: string;
    sellerName: string;
    submittedAt: Date;
}

export interface PendingApplication {
    userId: string;
    name: string;
    email: string;
    image: string | null;
    storeName: string;
    submittedAt: Date;
}

/** GET /api/v1/admin/overview — Admin Dashboard Overview (brief). */
export interface AdminOverview {
    users: { total: number; buyers: number; sellers: number; admins: number; blocked: number };
    products: { total: number; approved: number; pending: number; rejected: number; archived: number };
    pendingApprovals: { products: number; sellerApplications: number; total: number };
    orders: { total: number; paid: number; pending: number; failed: number; cancelled: number };
    /** Sum of paid order totals, and the platform's 10% of it. */
    revenue: { gross: Money; commission: Money };
    /** Last 12 months. */
    monthly: RevenueMonth[];
    registrations: RegistrationMonth[];
    categories: CategoryShare[];
    /** Oldest first: the ones waiting longest. */
    queue: { products: PendingProduct[]; applications: PendingApplication[] };
}

/* ---------- Profile ---------- */

export type ProductDecision = "approved" | "rejected" | "archived";
export type ApplicationDecision = "approved" | "rejected";

/** One decision this admin made, newest first. */
export type ActivityItem =
    | { kind: "product"; id: string; title: string; subtitle: string; decision: ProductDecision; at: Date }
    | { kind: "application"; id: string; title: string; subtitle: string; decision: ApplicationDecision; at: Date };

/** GET /api/v1/admin/profile — the signed-in admin's account and moderation record. */
export interface AdminProfile {
    account: {
        id: string;
        name: string;
        email: string;
        image: string | null;
        phone: string | null;
        bio: string | null;
        role: "admin";
        status: "active" | "blocked";
        createdAt: Date;
    };
    activity: {
        /** Products whose latest decision is this admin's. */
        products: { reviewed: number; approved: number; rejected: number; archived: number };
        applications: { reviewed: number; approved: number; rejected: number };
        lastActiveAt: Date | null;
    };
    /** Last 10 decisions, products and applications together. */
    recent: ActivityItem[];
    /** Work still waiting for any admin. */
    waiting: { products: number; applications: number };
    /** Every admin account, so this one can see who else moderates. */
    team: { id: string; name: string; image: string | null; joinedAt: Date }[];
}
