import type { Metadata } from "next";
import { MyProducts, type MyProductsQuery } from "@/components/seller/my-products";
import { PRODUCT_STATUSES } from "@/lib/seller-api";

export const metadata: Metadata = { title: "My Products" };

/** ?status=&page= — cleaned so a bad link still shows something sensible. */
function parse(raw: Record<string, string | string[] | undefined>): MyProductsQuery {
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const status = PRODUCT_STATUSES.find((s) => s === one(raw.status));
  const page = Number(one(raw.page));
  return { status, page: Number.isInteger(page) && page > 0 && page <= 10_000 ? page : 1 };
}

export default async function MyProductsPage({ searchParams }: PageProps<"/dashboard/seller/products">) {
  const query = parse(await searchParams);
  return <MyProducts key={`${query.status ?? "all"}-${query.page}`} query={query} />;
}
