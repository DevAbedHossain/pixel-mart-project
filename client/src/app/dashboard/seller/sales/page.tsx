import type { Metadata } from "next";
import { SalesView, type SalesQuery } from "@/components/seller/sales-view";

export const metadata: Metadata = { title: "Sales" };

/** ?productId=&page= — cleaned so a bad link still shows something sensible. */
function parse(raw: Record<string, string | string[] | undefined>): SalesQuery {
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const productId = one(raw.productId);
  const page = Number(one(raw.page));
  return {
    productId: productId && /^[a-f0-9]{24}$/i.test(productId) ? productId : undefined,
    page: Number.isInteger(page) && page > 0 && page <= 10_000 ? page : 1,
  };
}

export default async function SalesPage({ searchParams }: PageProps<"/dashboard/seller/sales">) {
  const query = parse(await searchParams);
  return <SalesView key={`${query.productId ?? "all"}-${query.page}`} query={query} />;
}
