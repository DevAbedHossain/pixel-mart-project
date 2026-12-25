import type { Metadata } from "next";
import { ApplicationsView } from "@/components/admin/applications-view";
import type { ApplicationsQuery } from "@/lib/admin-api";

export const metadata: Metadata = { title: "Seller Applications" };

const STATUSES = ["pending", "approved", "rejected", "all"] as const;

/** ?status=&search=&page= — opens on pending; a bad link still shows something sensible. */
function parse(raw: Record<string, string | string[] | undefined>): ApplicationsQuery {
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const search = one(raw.search)?.trim().slice(0, 100) || undefined;
  const status = STATUSES.find((s) => s === one(raw.status)) ?? "pending";
  const page = Number(one(raw.page));
  return { search, status, page: Number.isInteger(page) && page > 0 && page <= 10_000 ? page : 1 };
}

export default async function AdminSellersPage({ searchParams }: PageProps<"/dashboard/admin/sellers">) {
  const query = parse(await searchParams);
  return <ApplicationsView key={JSON.stringify(query)} query={query} />;
}
