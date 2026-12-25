import type { Metadata } from "next";
import { ProductsView } from "@/components/admin/products-view";
import type { AdminProductsQuery } from "@/lib/admin-api";
import { PRODUCT_STATUSES } from "@/lib/seller-api";

export const metadata: Metadata = { title: "Product Management" };

/** ?status=&search=&page= — cleaned so a bad link still shows something sensible. */
function parse(raw: Record<string, string | string[] | undefined>): AdminProductsQuery {
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const search = one(raw.search)?.trim().slice(0, 100) || undefined;
  const status = PRODUCT_STATUSES.find((s) => s === one(raw.status));
  const page = Number(one(raw.page));
  return { search, status, page: Number.isInteger(page) && page > 0 && page <= 10_000 ? page : 1 };
}

export default async function AdminProductsPage({ searchParams }: PageProps<"/dashboard/admin/products">) {
  const query = parse(await searchParams);
  return <ProductsView key={JSON.stringify(query)} query={query} />;
}
