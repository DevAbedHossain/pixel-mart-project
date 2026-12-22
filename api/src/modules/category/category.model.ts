import type { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

/* ---------- Database document ---------- */

/**
 * Product category (one of the six collections). Categories are deactivated,
 * not deleted, so products that already use one keep a valid reference.
 */
export interface Category {
    _id: ObjectId;
    name: string;
    /** URL-friendly, unique; used in `?category=` filters. */
    slug: string;
    description: string;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export const categoryCollection = db.collection<Category>("categories");

export async function createCategoryIndexes(): Promise<void> {
    await categoryCollection.createIndexes([
        { key: { slug: 1 }, name: "uniq_slug", unique: true },
        { key: { isActive: 1, name: 1 }, name: "active_name" },
    ]);
}

/* ---------- Service result ---------- */

export interface ValidationIssue {
    field: string;
    message: string;
}

export interface ServiceError {
    status: number;
    code: string;
    message: string;
    details?: ValidationIssue[];
}

export type ServiceResult<T> = { ok: true; data: T } | ({ ok: false } & ServiceError);

/* ---------- Response ---------- */

export interface CategoryView {
    id: string;
    name: string;
    slug: string;
    description: string;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}
