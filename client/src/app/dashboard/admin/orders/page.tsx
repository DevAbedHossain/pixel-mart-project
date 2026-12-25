import type { Metadata } from "next";
import { OrdersView } from "@/components/admin/orders-view";
import { ADMIN_ORDER_STATUSES, type AdminOrdersQuery } from "@/lib/admin-api";

export const metadata: Metadata = { title: "Order Management" };

/** ?status=&search=&page= — cleaned so a bad link still shows something sensible. */
function parse(raw: Record<string, string | string[] | undefined>): AdminOrdersQuery {
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const search = one(raw.search)?.trim().slice(0, 100) || undefined;
  const status = ADMIN_ORDER_STATUSES.find((s) => s === one(raw.status));
  const page = Number(one(raw.page));
  return { search, status, page: Number.isInteger(page) && page > 0 && page <= 10_000 ? page : 1 };
}

export default async function AdminOrdersPage({ searchParams }: PageProps<"/dashboard/admin/orders">) {
  const query = parse(await searchParams);
  return <OrdersView key={JSON.stringify(query)} query={query} />;
}
