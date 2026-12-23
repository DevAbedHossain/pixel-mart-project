/**
 * Explore page query: read from the URL, cleaned to what the API accepts
 * (GET /api/v1/products), and written back to the URL. The URL is the single
 * source of truth, so search, filters, sorting and pagination always work together.
 */
import { API_URL, type ProductCard } from "@/lib/api";

export const SORTS = [
  { value: "newest", label: "Recently added" },
  { value: "best_selling", label: "Best selling" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
] as const;
export type Sort = (typeof SORTS)[number]["value"];

/** Same list as the API (catalog.model.ts FILE_TYPES). */
export const FILE_TYPES = ["ZIP", "RAR", "PDF", "EPUB", "FIG", "PSD", "AI", "SKETCH", "XD", "SVG", "PNG", "PPTX", "KEY", "MP4"] as const;

export const RATINGS = [4, 3, 2, 1] as const;

export const PAGE_SIZE = 12;
const PRICE_MAX = 1_000_000;

export interface ExploreParams {
  q?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  rating?: number;
  fileType?: string;
  sort: Sort;
  page: number;
}

export interface ExploreResult {
  items: ProductCard[];
  meta: { total: number; page: number; totalPages: number; pageSize: number };
}

type RawParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() || undefined;

function price(value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n <= PRICE_MAX ? Math.round(n * 100) / 100 : undefined;
}

/** Turns any URL into valid params: unknown or broken values are dropped, not sent to the API. */
export function parseExploreParams(raw: RawParams): ExploreParams {
  const sort = first(raw.sort);
  const rating = Number(first(raw.rating));
  const page = Number(first(raw.page));
  const fileType = first(raw.fileType)?.toUpperCase();
  let minPrice = price(first(raw.minPrice));
  let maxPrice = price(first(raw.maxPrice));
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) [minPrice, maxPrice] = [maxPrice, minPrice];

  return {
    q: first(raw.q)?.slice(0, 100),
    category: first(raw.category)?.toLowerCase().slice(0, 80),
    minPrice,
    maxPrice,
    rating: (RATINGS as readonly number[]).includes(rating) ? rating : undefined,
    fileType: fileType && (FILE_TYPES as readonly string[]).includes(fileType) ? fileType : undefined,
    sort: SORTS.some((s) => s.value === sort) ? (sort as Sort) : "newest",
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

/** URL query string for the page. Defaults (newest, page 1) are left out to keep links short. */
export function exploreQuery(params: ExploreParams): string {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.category) search.set("category", params.category);
  if (params.minPrice !== undefined) search.set("minPrice", String(params.minPrice));
  if (params.maxPrice !== undefined) search.set("maxPrice", String(params.maxPrice));
  if (params.rating !== undefined) search.set("rating", String(params.rating));
  if (params.fileType) search.set("fileType", params.fileType);
  if (params.sort !== "newest") search.set("sort", params.sort);
  if (params.page > 1) search.set("page", String(params.page));
  const text = search.toString();
  return text ? `?${text}` : "";
}

export const exploreHref = (params: ExploreParams) => `/explore${exploreQuery(params)}`;

/** Server-side fetch of one page of results. Returns null if the API is unreachable. */
export async function getExploreResults(params: ExploreParams): Promise<ExploreResult | null> {
  const search = new URLSearchParams(exploreQuery(params).slice(1));
  search.set("limit", String(PAGE_SIZE));
  try {
    const res = await fetch(`${API_URL}/api/v1/products?${search}`, { cache: "no-store" });
    const body = await res.json();
    if (!res.ok || !body.success) return null;
    return { items: body.data.items, meta: body.meta };
  } catch {
    return null;
  }
}
