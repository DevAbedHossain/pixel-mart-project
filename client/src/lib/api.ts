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

export interface Review {
  id: string;
  rating: number;
  comment: string;
  reviewer: { name: string; image: string | null };
  product: { name: string; slug: string };
}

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

/**
 * Home page reviews. The reviews API is not built yet (backend commit "reviews"),
 * so this returns an empty list until GET /api/v1/reviews/latest exists.
 */
export async function getLatestReviews(): Promise<Review[]> {
  return (await getData<Review[]>("/reviews/latest")) ?? [];
}
