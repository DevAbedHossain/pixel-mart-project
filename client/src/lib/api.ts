/**
 * Server-side API helpers for the PixelMart Express backend.
 * Each helper returns null instead of throwing, so a page can show an error
 * state for one section instead of crashing.
 */

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000";

/* ---------- Types (match the backend responses) ---------- */

/** Money in paisa: { amount: 150000, currency: "BDT" } is ৳1,500. */
export interface Money {
  amount: number;
  currency: string;
}

export interface ProductCard {
  id: string;
  slug: string;
  name: string;
  category: { name: string; slug: string };
  thumbnail: string;
  price: Money;
  discountPrice: Money | null;
  rating: { average: number; count: number };
  totalSales: number;
  seller: { id: string; name: string };
}

export interface CreatorCard {
  id: string;
  name: string;
  image: string | null;
  productCount: number;
  totalSales: number;
}

export interface HomeSections {
  featured: ProductCard[];
  trending: ProductCard[];
  recent: ProductCard[];
  creators: CreatorCard[];
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
}

export interface ProductReview {
  id: string;
  rating: number;
  comment: string;
  reviewer: { name: string; image: string | null };
  createdAt: string;
  updatedAt: string;
}

export interface ReviewPage {
  items: ProductReview[];
  meta: { total: number; page: number; totalPages: number; pageSize: number };
}

/** A review with its product, for the home page. */
export interface Review extends ProductReview {
  product: { name: string; slug: string };
}

export interface ProductDetails extends Omit<ProductCard, "seller"> {
  shortDescription: string;
  description: string;
  previewImages: string[];
  fileType: string;
  fileSize: number;
  tags: string[];
  seller: { id: string; name: string; image: string | null };
  createdAt: string;
  updatedAt: string;
  related: ProductCard[];
}

export interface SellerProfile {
  id: string;
  name: string;
  image: string | null;
  bio: string | null;
  joinedAt: string;
  stats: { productCount: number; totalSales: number; averageRating: number };
}

/** A lookup that can tell "doesn't exist" (show 404) apart from "API down" (show an error). */
export type Lookup<T> = { status: "ok"; data: T } | { status: "not_found" } | { status: "error" };

async function lookup<T>(path: string, fresh = false): Promise<Lookup<T>> {
  try {
    const res = await fetch(`${API_URL}/api/v1${path}`, fresh ? { cache: "no-store" } : { next: { revalidate: 60 } });
    if (res.status === 404 || res.status === 400) return { status: "not_found" };
    const body = (await res.json()) as { success: boolean; data: T };
    return res.ok && body.success ? { status: "ok", data: body.data } : { status: "error" };
  } catch {
    return { status: "error" };
  }
}

/** Always fresh: price, rating and reviews change while people are on the page. */
export const getProduct = (slug: string) => lookup<ProductDetails>(`/products/${encodeURIComponent(slug)}`, true);

export const getSellerProfile = (id: string) => lookup<SellerProfile>(`/products/sellers/${encodeURIComponent(id)}`);

/* ---------- Fetching ---------- */

async function getData<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_URL}/api/v1${path}`, { next: { revalidate: 60 } });
    if (!res.ok) return null;
    const body = (await res.json()) as { success: boolean; data: T };
    return body.success ? body.data : null;
  } catch {
    return null;
  }
}

export const getHomeSections = () => getData<HomeSections>("/products/home");

export const getCategories = () => getData<Category[]>("/categories");

/** Number of approved products on sale (from the list endpoint's meta). */
export async function getProductTotal(): Promise<number | null> {
  try {
    const res = await fetch(`${API_URL}/api/v1/products?limit=1`, { next: { revalidate: 60 } });
    if (!res.ok) return null;
    const body = (await res.json()) as { success: boolean; meta?: { total: number } };
    return body.success && typeof body.meta?.total === "number" ? body.meta.total : null;
  } catch {
    return null;
  }
}

/** Home page: the newest reviews of public products. */
export async function getLatestReviews(): Promise<Review[]> {
  return (await getData<Review[]>("/reviews/latest?limit=8")) ?? [];
}

/** A seller's approved products, newest first (first 48). */
export const getSellerProducts = async (sellerId: string) =>
  (await getData<{ items: ProductCard[] }>(`/products?seller=${encodeURIComponent(sellerId)}&limit=48`))?.items ?? null;

/** One page of a product's reviews, newest first. Used on the server and in the browser. */
export async function getProductReviews(productId: string, page = 1): Promise<ReviewPage | null> {
  try {
    const res = await fetch(`${API_URL}/api/v1/reviews/product/${productId}?page=${page}`, { cache: "no-store" });
    const body = await res.json();
    return res.ok && body.success ? { items: body.data.items, meta: body.meta } : null;
  } catch {
    return null;
  }
}
