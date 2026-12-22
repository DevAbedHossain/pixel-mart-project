import type { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

/* ---------- Database document ---------- */

export const APPLICATION_STATUSES = ["pending", "approved", "rejected"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/**
 * Seller application, embedded in the user document (no extra collection).
 * Approval changes the user's role from buyer to seller.
 */
export interface SellerApplication {
    storeName: string;
    storeDescription: string;
    /** Contact number for the store. */
    phone: string;
    /** Optional link to past work (Behance, Dribbble, GitHub, website). */
    portfolioUrl: string | null;
    /** Category slugs the applicant plans to sell in. */
    categories: string[];
    status: ApplicationStatus;
    /** Required when rejected; shown to the applicant. */
    rejectionReason: string | null;
    submittedAt: Date;
    reviewedAt: Date | null;
    reviewedBy: string | null;
}

/** The fields this module reads and writes on Better Auth's `user` document. */
export interface UserWithApplication {
    _id: ObjectId;
    name: string;
    email: string;
    image?: string | null;
    role: "buyer" | "seller" | "admin";
    status: "active" | "blocked";
    sellerApplication?: SellerApplication | null;
    createdAt: Date;
    updatedAt: Date;
}

export const userCollection = db.collection<UserWithApplication>("user");

export async function createSellerApplicationIndexes(): Promise<void> {
    await userCollection.createIndexes([
        {
            key: { "sellerApplication.status": 1, "sellerApplication.submittedAt": -1 },
            name: "seller_application_status",
            partialFilterExpression: { sellerApplication: { $type: "object" } },
        },
    ]);
}

/* ---------- Service result ---------- */

export interface ValidationIssue {
    field: string;
    code: string;
    message: string;
}

export interface ServiceError {
    status: number;
    code: string;
    message: string;
    details?: ValidationIssue[];
}

export type ServiceResult<T> = { ok: true; data: T } | ({ ok: false } & ServiceError);

export interface Paged<T> {
    items: T[];
    meta: { total: number; page: number; totalPages: number; pageSize: number };
}

/* ---------- Responses ---------- */

export interface ApplicationView {
    storeName: string;
    storeDescription: string;
    phone: string;
    portfolioUrl: string | null;
    categories: string[];
    status: ApplicationStatus;
    rejectionReason: string | null;
    submittedAt: Date;
    reviewedAt: Date | null;
}

/** GET /seller-applications/me */
export interface MyApplicationView {
    role: "buyer" | "seller" | "admin";
    /** True when the user may submit (or resubmit) an application now. */
    canApply: boolean;
    application: ApplicationView | null;
}

/** Admin list row: the applicant plus their application. */
export interface ApplicantView {
    userId: string;
    name: string;
    email: string;
    image: string | null;
    role: "buyer" | "seller" | "admin";
    accountStatus: "active" | "blocked";
    application: ApplicationView;
}
