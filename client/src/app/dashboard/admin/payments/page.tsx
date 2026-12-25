import type { Metadata } from "next";
import { PaymentsView } from "@/components/admin/payments-view";
import { PAYMENT_RECORD_STATUSES, type AdminPaymentsQuery } from "@/lib/admin-api";

export const metadata: Metadata = { title: "Payment Management" };

/** ?status=&search=&page= — cleaned so a bad link still shows something sensible. */
function parse(raw: Record<string, string | string[] | undefined>): AdminPaymentsQuery {
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const search = one(raw.search)?.trim().slice(0, 100) || undefined;
  const status = PAYMENT_RECORD_STATUSES.find((s) => s === one(raw.status));
  const page = Number(one(raw.page));
  return { search, status, page: Number.isInteger(page) && page > 0 && page <= 10_000 ? page : 1 };
}

export default async function AdminPaymentsPage({ searchParams }: PageProps<"/dashboard/admin/payments">) {
  const query = parse(await searchParams);
  return <PaymentsView key={JSON.stringify(query)} query={query} />;
}
