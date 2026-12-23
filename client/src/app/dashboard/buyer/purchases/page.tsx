import type { Metadata } from "next";
import { PurchasesView, type PurchasesQuery } from "@/components/purchases/purchases-view";

export const metadata: Metadata = { title: "My Purchases" };

const STATUSES = ["paid", "pending", "failed", "cancelled"] as const;

/** ?view=orders|downloads&status=&page= — cleaned so a bad link still shows something sensible. */
function parse(raw: Record<string, string | string[] | undefined>): PurchasesQuery {
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const view = one(raw.view) === "downloads" ? "downloads" : "orders";
  const status = STATUSES.find((s) => s === one(raw.status));
  const page = Number(one(raw.page));
  return { view, status, page: Number.isInteger(page) && page > 0 && page <= 10_000 ? page : 1 };
}

export default async function PurchasesPage({ searchParams }: PageProps<"/dashboard/buyer/purchases">) {
  const query = parse(await searchParams);
  return <PurchasesView key={`${query.view}-${query.status ?? "all"}-${query.page}`} query={query} />;
}
