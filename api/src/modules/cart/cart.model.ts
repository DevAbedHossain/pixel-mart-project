import type { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";
import type { Money } from "../catalog/catalog.model.ts";

/* ---------- Database document ---------- */

/** One cart line. Digital products are bought once, so there is no quantity. */
export interface CartEntry {
    productId: ObjectId;
    addedAt: Date;
}

/** The cart is embedded in Better Auth's `user` document (no extra collection). */
export interface UserWithCart {
    _id: ObjectId;
    cart?: CartEntry[];
    updatedAt: Date;
}

export const cartUserCollection = db.collection<UserWithCart>("user");

/* ---------- Service result ---------- */

export interface ServiceError {
    status: number;
    code: string;
    message: string;
}

export type ServiceResult<T> = { ok: true; data: T } | ({ ok: false } & ServiceError);

/* ---------- Response ---------- */

export interface CartItemView {
    productId: string;
    slug: string | null;
    name: string;
    thumbnail: string | null;
    category: string | null;
    seller: { id: string; name: string } | null;
    price: Money | null;
    discountPrice: Money | null;
    /** What the buyer pays for this item (discount price when set). */
    finalPrice: Money | null;
    /** False when the product can no longer be bought; such items are left out of the summary. */
    available: boolean;
    unavailableReason: string | null;
    addedAt: Date;
}

/** Order summary shown before payment (brief: Subtotal, Applicable Discount, Final Amount). */
export interface CartSummary {
    itemCount: number;
    subtotal: Money;
    discount: Money;
    total: Money;
}

export interface CartView {
    items: CartItemView[];
    summary: CartSummary;
}
