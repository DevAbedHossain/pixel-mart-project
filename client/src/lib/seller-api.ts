/** Browser-side calls for the Seller Dashboard. Every endpoint is limited to the signed-in seller's own data. */
import type { Money } from "@/lib/api";
import { apiFetch } from "@/lib/client-api";

/* ---------- Products ---------- */

export type ProductStatus = "pending" | "approved" | "rejected" | "archived";
export const PRODUCT_STATUSES: ProductStatus[] = ["pending", "approved", "rejected", "archived"];

/** A product as its seller sees it, including the private file link. */
export interface ManagedProduct {
  id: string;
  slug: string;
  name: string;
  category: { id: string; name: string; slug: string };
  shortDescription: string;
  description: string;
  thumbnail: string;
  previewImages: string[];
  fileUrl: string;
  fileType: string;
  fileSize: number;
  price: Money;
  discountPrice: Money | null;
  tags: string[];
  status: ProductStatus;
  rejectionReason: string | null;
  totalSales: number;
  rating: { average: number; count: number };
  createdAt: string;
  updatedAt: string;
}

/** Body for create and update. Prices are in dollars here; the API stores cents. */
export interface ProductInput {
  name: string;
  categoryId: string;
  shortDescription: string;
  description: string;
  thumbnail: string;
  previewImages: string[];
  fileUrl: string;
  fileType: string;
  fileSize: number;
  price: number;
  discountPrice: number | null;
  tags: string[];
}

export const getMyProducts = (page: number, status?: ProductStatus) =>
  apiFetch<{ items: ManagedProduct[] }>(`/products/mine?page=${page}&limit=10${status ? `&status=${status}` : ""}`);

export const getMyProduct = (id: string) => apiFetch<ManagedProduct>(`/products/mine/${encodeURIComponent(id)}`);

export const createProduct = (input: ProductInput) =>
  apiFetch<ManagedProduct>("/products", { method: "POST", body: JSON.stringify(input) });

export const updateProduct = (id: string, input: Partial<ProductInput>) =>
  apiFetch<ManagedProduct>(`/products/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) });

export const archiveProduct = (id: string) =>
  apiFetch<ManagedProduct>(`/products/${encodeURIComponent(id)}/archive`, { method: "PATCH" });

export const deleteProduct = (id: string) => apiFetch<{ id: string }>(`/products/${encodeURIComponent(id)}`, { method: "DELETE" });

/* ---------- Sales and earnings ---------- */

export interface MonthPoint {
  month: string; // "2026-12"
  sales: number;
  gross: Money;
  commission: Money;
  earnings: Money;
}

export interface BestSeller {
  productId: string;
  name: string;
  slug: string | null;
  thumbnail: string | null;
  status: ProductStatus | "deleted";
  sales: number;
  gross: Money;
  earnings: Money;
  rating: { average: number; count: number };
}

export interface SellerOverview {
  products: { total: number; approved: number; pending: number; rejected: number; archived: number };
  sales: { count: number; gross: Money; commission: Money; earnings: Money };
  rating: { average: number; count: number };
  monthly: MonthPoint[];
  bestSellers: BestSeller[];
}

export const getSellerOverview = () => apiFetch<SellerOverview>("/sales/overview");

export interface SaleRow {
  orderId: string;
  productId: string;
  productName: string;
  productSlug: string | null;
  thumbnail: string | null;
  purchasedAt: string;
  quantity: number;
  gross: Money;
  commission: Money;
  net: Money;
}

export interface SalesData {
  items: SaleRow[];
  totals: { count: number; gross: Money; commission: Money; net: Money };
  products: { id: string; name: string }[];
}

export const getSales = (page: number, productId?: string) =>
  apiFetch<SalesData>(`/sales?page=${page}${productId ? `&productId=${encodeURIComponent(productId)}` : ""}`);

export interface SellerEarnings {
  commissionRate: number;
  totals: { sales: number; gross: Money; commission: Money; net: Money };
  thisMonth: { sales: number; gross: Money; net: Money };
  monthly: MonthPoint[];
  history: MonthPoint[];
}

export const getEarnings = () => apiFetch<SellerEarnings>("/sales/earnings");

/* ---------- Reviews ---------- */

export interface SellerReview {
  id: string;
  rating: number;
  comment: string;
  reviewer: { name: string; image: string | null };
  createdAt: string;
  updatedAt: string;
  product: { id: string; name: string; slug: string | null; thumbnail: string | null };
}

export interface SellerReviewsData {
  items: SellerReview[];
  summary: { count: number; average: number; distribution: Record<"1" | "2" | "3" | "4" | "5", number> };
  products: { id: string; name: string; count: number }[];
}

export const getSellerReviews = (page: number, productId?: string, rating?: number) =>
  apiFetch<SellerReviewsData>(
    `/reviews/seller?page=${page}${productId ? `&productId=${encodeURIComponent(productId)}` : ""}${rating ? `&rating=${rating}` : ""}`
  );

/* ---------- Display helpers ---------- */

/** "2026-12" → "Dec 2026" (or "Dec" when `short`). */
export function monthLabel(month: string, short = false): string {
  const [year, m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, m - 1, 1));
  return date.toLocaleDateString("en-GB", { month: "short", ...(short ? {} : { year: "numeric" }), timeZone: "UTC" });
}
