/**
 * Browser-side API calls for signed-in features. Sends the Better Auth cookie
 * and turns the backend's error envelope into a plain result.
 */
import { API_URL, type Money, type ProductReview } from "@/lib/api";

export interface FieldIssue {
  field: string;
  code: string;
  message: string;
}

export interface PageMeta {
  total: number;
  page: number;
  totalPages: number;
  pageSize: number;
}

export type ApiResult<T> =
  | { ok: true; data: T; meta?: PageMeta }
  | { ok: false; status: number; code: string; message: string; details: FieldIssue[] };

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`${API_URL}/api/v1${path}`, {
      cache: "no-store", // signed-in data must never come from the browser cache
      ...init,
      credentials: "include",
      headers: { ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers },
    });
    const body = await res.json().catch(() => null);
    if (res.ok && body?.success) return { ok: true, data: body.data as T, meta: body.meta as PageMeta | undefined };
    return {
      ok: false,
      status: res.status,
      code: body?.error?.code ?? "UNKNOWN",
      message: body?.error?.message ?? "Something went wrong. Please try again.",
      details: body?.error?.details ?? [],
    };
  } catch {
    return { ok: false, status: 0, code: "NETWORK", message: "Can't reach the server. Check your connection.", details: [] };
  }
}

/* ---------- Seller applications ---------- */

export type ApplicationStatus = "pending" | "approved" | "rejected";

export interface SellerApplication {
  storeName: string;
  storeDescription: string;
  phone: string;
  portfolioUrl: string | null;
  categories: string[];
  status: ApplicationStatus;
  rejectionReason: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

export interface MyApplication {
  role: "buyer" | "seller" | "admin";
  canApply: boolean;
  application: SellerApplication | null;
}

export interface ApplicationInput {
  storeName: string;
  storeDescription: string;
  phone: string;
  portfolioUrl: string | null;
  categories: string[];
}

export const getMyApplication = () => apiFetch<MyApplication>("/seller-applications/me");

export const submitApplication = (input: ApplicationInput) =>
  apiFetch<MyApplication>("/seller-applications", { method: "POST", body: JSON.stringify(input) });

/* ---------- Cart ---------- */

export interface CartLine {
  productId: string;
  slug: string | null;
  name: string;
  available: boolean;
}

export const getCart = () => apiFetch<{ items: CartLine[] }>("/cart");

/** Fired after the cart changes, so the navbar count can refresh. */
export const CART_CHANGED = "pixelmart:cart-changed";
const notifyCartChanged = <T>(result: ApiResult<T>) => {
  if (result.ok && typeof window !== "undefined") window.dispatchEvent(new Event(CART_CHANGED));
  return result;
};

export const addToCart = (productId: string) =>
  apiFetch<{ items: CartLine[] }>("/cart/items", { method: "POST", body: JSON.stringify({ productId }) }).then(notifyCartChanged);

export const removeFromCart = (productId: string) =>
  apiFetch<{ items: CartLine[] }>(`/cart/items/${productId}`, { method: "DELETE" }).then(notifyCartChanged);

/* ---------- Checkout (SSLCommerz) ---------- */

export interface CheckoutItem {
  productId: string;
  slug: string | null;
  name: string;
  thumbnail: string | null;
  category: string | null;
  seller: { id: string; name: string } | null;
  price: Money | null;
  discountPrice: Money | null;
  finalPrice: Money | null;
  available: boolean;
  unavailableReason: string | null;
}

export interface CheckoutPreview {
  /** "cart" = the whole cart; "direct" = Buy now products from the URL. */
  source: "cart" | "direct";
  items: CheckoutItem[];
  summary: { itemCount: number; subtotal: Money; discount: Money; total: Money };
  gateway: { provider: "sslcommerz"; available: boolean; sandbox: boolean };
}

export interface BillingInput {
  name: string;
  phone: string;
  country: string;
  city: string;
  address: string;
  postcode: string;
}

export type OrderStatus = "pending" | "paid" | "failed" | "cancelled";

export interface OrderDetails {
  id: string;
  status: OrderStatus;
  items: { productId: string; slug: string | null; thumbnail: string | null; title: string; price: Money }[];
  subtotal: Money;
  discount: Money;
  total: Money;
  paidAt: string | null;
  createdAt: string;
}

/** Order summary before payment. No ids = the whole cart. */
export const getCheckoutPreview = (productIds?: string[]) =>
  apiFetch<CheckoutPreview>(`/payments/preview${productIds?.length ? `?productIds=${productIds.join(",")}` : ""}`);

/** Creates the order and returns the SSLCommerz payment page URL. */
export const startCheckout = (productIds: string[], billing: BillingInput, idempotencyKey: string) =>
  apiFetch<{ order: { id: string; status: OrderStatus; total: Money }; payment: { redirectUrl: string } }>("/payments/checkout", {
    method: "POST",
    body: JSON.stringify({ productIds, billing }),
    headers: { "Idempotency-Key": idempotencyKey },
  });

export const getOrder = (orderId: string) => apiFetch<{ order: OrderDetails }>(`/payments/orders/${orderId}`);

/* ---------- Reviews (buyers) ---------- */

export interface MyReviewStatus {
  canReview: boolean;
  reason: string | null;
  review: ProductReview | null;
}

export interface ReviewWriteResult {
  review: ProductReview | null;
  productRating: { average: number; count: number };
}

export const getMyReviewStatus = (productId: string) => apiFetch<MyReviewStatus>(`/reviews/product/${productId}/me`);

export const createReview = (productId: string, input: { rating: number; comment: string }) =>
  apiFetch<ReviewWriteResult>(`/reviews/product/${productId}`, { method: "POST", body: JSON.stringify(input) });

export const updateReview = (reviewId: string, input: { rating: number; comment: string }) =>
  apiFetch<ReviewWriteResult>(`/reviews/${reviewId}`, { method: "PATCH", body: JSON.stringify(input) });

export const deleteReview = (reviewId: string) => apiFetch<ReviewWriteResult>(`/reviews/${reviewId}`, { method: "DELETE" });

/* ---------- Purchases (buyer dashboard) ---------- */

export type PaymentStatus = "paid" | "unpaid" | "failed" | "cancelled";
export type FulfilmentStatus = "completed" | "awaiting_payment" | "failed" | "cancelled";

export interface PurchaseRow {
  id: string;
  purchasedAt: string;
  products: { productId: string; title: string }[];
  total: Money;
  paymentStatus: PaymentStatus;
  orderStatus: FulfilmentStatus;
}

export interface PurchaseDetails {
  id: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  orderStatus: FulfilmentStatus;
  items: {
    productId: string;
    slug: string | null;
    thumbnail: string | null;
    title: string;
    seller: { id: string; name: string | null };
    price: Money;
    downloadable: boolean;
    downloadCount: number;
    lastDownloadedAt: string | null;
  }[];
  subtotal: Money;
  discount: Money;
  total: Money;
  transaction: {
    gateway: string;
    transactionId: string;
    validationId: string | null;
    validatedAt: string | null;
    method: string | null;
    bankTransactionId: string | null;
    failureReason: string | null;
  };
  createdAt: string;
  paidAt: string | null;
}

export interface LibraryItem {
  productId: string;
  orderId: string;
  slug: string;
  name: string;
  thumbnail: string;
  category: { name: string; slug: string };
  seller: { id: string; name: string };
  fileType: string;
  fileSize: number;
  pricePaid: Money;
  purchasedAt: string;
  downloadCount: number;
  lastDownloadedAt: string | null;
  updatedSincePurchase: boolean;
  productUpdatedAt: string;
  retired: boolean;
  reviewed: boolean;
}

export const getPurchases = (page: number, status?: OrderStatus) =>
  apiFetch<{ items: PurchaseRow[] }>(`/purchases?page=${page}${status ? `&status=${status}` : ""}`);

/** Buyer overview: stats, recent purchases and recent downloads, all from the buyer's own orders. */
export interface BuyerSummary {
  stats: { totalPurchases: number; totalSpent: Money; downloadableProducts: number; totalReviews: number };
  recentPurchases: PurchaseRow[];
  recentDownloads: {
    productId: string;
    orderId: string;
    slug: string;
    name: string;
    thumbnail: string;
    downloadCount: number;
    lastDownloadedAt: string;
    retired: boolean;
  }[];
}

export const getBuyerSummary = () => apiFetch<BuyerSummary>("/purchases/summary");

export const getPurchase = (orderId: string) => apiFetch<{ order: PurchaseDetails }>(`/purchases/${orderId}`);

export const getLibrary = (page: number) => apiFetch<{ items: LibraryItem[] }>(`/purchases/library?page=${page}`);

export const getOwnership = (productId: string) =>
  apiFetch<{ owned: boolean; orderId: string | null }>(`/purchases/owns/${productId}`);

/** A 5-minute link to a purchased file. */
export const getDownloadLink = (productId: string) =>
  apiFetch<{ url: string; fileName: string; expiresAt: string }>(`/purchases/library/${productId}/download`, { method: "POST" });

/* ---------- My Reviews (buyer dashboard) ---------- */

export interface MyReview {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
  /** slug is null when the product is no longer public. */
  product: { id: string; name: string; slug: string | null; thumbnail: string | null };
  /** Set when an admin removed the review; it can no longer be edited or deleted. */
  removal: { reason: string; removedAt: string } | null;
}

export interface ReviewableProduct {
  productId: string;
  name: string;
  slug: string;
  thumbnail: string;
  sellerName: string;
  purchasedAt: string;
}

export interface MyReviews {
  stats: { count: number; averageGiven: number };
  reviews: MyReview[];
  toReview: ReviewableProduct[];
}

export const getMyReviews = () => apiFetch<MyReviews>("/reviews/me");
