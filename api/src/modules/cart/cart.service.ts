import { ObjectId } from "mongodb";
import type { AuthUser } from "../identity/auth.guard.ts";
import { productCollection, type Money, type Product } from "../catalog/catalog.model.ts";
import { orderCollection } from "../payment/payment.model.ts";
import {
    cartUserCollection,
    type CartEntry,
    type CartItemView,
    type CartView,
    type ServiceResult,
} from "./cart.model.ts";

/* ---------- Rules ---------- */

const CART_MAX = 20;
const CURRENCY = "USD";

const fail = (status: number, code: string, message: string): ServiceResult<never> => ({ ok: false, status, code, message });

const money = (amount: number): Money => ({ amount, currency: CURRENCY });

function parseId(id: unknown): ObjectId | null {
    return typeof id === "string" && /^[a-f0-9]{24}$/i.test(id) ? new ObjectId(id) : null;
}

/** Product ids the buyer has already paid for. */
async function ownedProductIds(buyerId: string, productIds: ObjectId[]): Promise<Set<string>> {
    if (productIds.length === 0) return new Set();
    const orders = await orderCollection
        .find({ buyerId, status: "paid", "items.productId": { $in: productIds } }, { projection: { items: 1 } })
        .toArray();
    return new Set(orders.flatMap((order) => order.items.map((item) => String(item.productId))));
}

/** Why a product can't be bought by this buyer, or null when it can. */
function unavailableReason(product: Product | undefined, buyer: AuthUser, owned: Set<string>): string | null {
    if (!product || product.deletedAt !== null || product.status !== "approved") return "This product is no longer available.";
    if (product.sellerId === buyer.userId) return "You can't buy your own product.";
    if (owned.has(String(product._id))) return "You already own this product.";
    return null;
}

/* ---------- Cart view ---------- */

/**
 * Builds the cart with live product data and the order summary. Prices always
 * come from the database. Checkout uses it too, for a cart or a single Buy now product.
 */
export async function buildCart(entries: CartEntry[], buyer: AuthUser): Promise<CartView> {
    const ids = entries.map((entry) => entry.productId);
    const [products, owned] = await Promise.all([
        productCollection.find({ _id: { $in: ids } }).toArray(),
        ownedProductIds(buyer.userId, ids),
    ]);
    const byId = new Map(products.map((product) => [String(product._id), product]));

    let subtotal = 0;
    let total = 0;
    let itemCount = 0;

    const items: CartItemView[] = entries.map((entry) => {
        const product = byId.get(String(entry.productId));
        const reason = unavailableReason(product, buyer, owned);
        const finalPrice = product ? (product.discountPrice ?? product.price) : null;

        if (reason === null && product && finalPrice) {
            subtotal += product.price.amount;
            total += finalPrice.amount;
            itemCount += 1;
        }

        return {
            productId: String(entry.productId),
            slug: product?.slug ?? null,
            name: product?.name ?? "Unavailable product",
            thumbnail: product?.thumbnail ?? null,
            category: product?.category.name ?? null,
            seller: product ? { id: product.sellerId, name: product.sellerName } : null,
            price: product?.price ?? null,
            discountPrice: product?.discountPrice ?? null,
            finalPrice,
            available: reason === null,
            unavailableReason: reason,
            addedAt: entry.addedAt,
        };
    });

    return {
        items,
        summary: { itemCount, subtotal: money(subtotal), discount: money(subtotal - total), total: money(total) },
    };
}

export async function readCart(buyer: AuthUser): Promise<CartEntry[]> {
    const user = await cartUserCollection.findOne({ _id: new ObjectId(buyer.userId) }, { projection: { cart: 1 } });
    return user?.cart ?? [];
}

/** Drops bought products from the buyer's cart (called once an order is paid). */
export async function removeFromCart(buyerId: string, productIds: ObjectId[]): Promise<void> {
    if (!/^[a-f0-9]{24}$/i.test(buyerId) || productIds.length === 0) return;
    await cartUserCollection.updateOne(
        { _id: new ObjectId(buyerId) },
        { $pull: { cart: { productId: { $in: productIds } } }, $set: { updatedAt: new Date() } }
    );
}

/* ---------- Service ---------- */

/** GET /api/v1/cart — items, availability and the order summary. */
async function getCart(buyer: AuthUser): Promise<ServiceResult<CartView>> {
    return { ok: true, data: await buildCart(await readCart(buyer), buyer) };
}

/** POST /api/v1/cart/items — adds an approved product. Duplicates, own and owned products are refused. */
async function addItem(body: unknown, buyer: AuthUser): Promise<ServiceResult<CartView>> {
    const productId = parseId(typeof body === "object" && body !== null ? (body as { productId?: unknown }).productId : undefined);
    if (productId === null) return fail(400, "VALIDATION_ERROR", "productId must be a valid product id.");

    const product = await productCollection.findOne({ _id: productId });
    const owned = await ownedProductIds(buyer.userId, [productId]);
    const reason = unavailableReason(product ?? undefined, buyer, owned);
    if (reason !== null) {
        if (!product || product.status !== "approved" || product.deletedAt !== null) return fail(404, "NOT_FOUND", "Product not found.");
        return fail(409, owned.size ? "ALREADY_OWNED" : "FORBIDDEN", reason);
    }

    // One atomic update: not already in the cart and the cart is not full.
    const result = await cartUserCollection.updateOne(
        {
            _id: new ObjectId(buyer.userId),
            "cart.productId": { $ne: productId },
            [`cart.${CART_MAX - 1}`]: { $exists: false },
        },
        { $push: { cart: { productId, addedAt: new Date() } }, $set: { updatedAt: new Date() } }
    );

    if (result.matchedCount === 0) {
        const entries = await readCart(buyer);
        return entries.some((entry) => entry.productId.equals(productId))
            ? fail(409, "ALREADY_IN_CART", "This product is already in your cart.")
            : fail(409, "CART_FULL", `Your cart can hold up to ${CART_MAX} products.`);
    }

    return getCart(buyer);
}

/** DELETE /api/v1/cart/items/:productId */
async function removeItem(productIdParam: string, buyer: AuthUser): Promise<ServiceResult<CartView>> {
    const productId = parseId(productIdParam);
    if (productId === null) return fail(404, "NOT_FOUND", "This product is not in your cart.");

    const result = await cartUserCollection.updateOne(
        { _id: new ObjectId(buyer.userId), "cart.productId": productId },
        { $pull: { cart: { productId } }, $set: { updatedAt: new Date() } }
    );
    if (result.matchedCount === 0) return fail(404, "NOT_FOUND", "This product is not in your cart.");

    return getCart(buyer);
}

/** DELETE /api/v1/cart */
async function clearCart(buyer: AuthUser): Promise<ServiceResult<CartView>> {
    await cartUserCollection.updateOne({ _id: new ObjectId(buyer.userId) }, { $set: { cart: [], updatedAt: new Date() } });
    return getCart(buyer);
}

export default {
    getCart,
    addItem,
    removeItem,
    clearCart,
};
