import type { Metadata } from "next";
import { ReviewsView } from "@/components/admin/reviews-view";
import type { AdminReviewsQuery } from "@/lib/admin-api";

export const metadata: Metadata = { title: "Review Management" };

/** ?status=&rating=&search=&page= — cleaned so a bad link still shows something sensible. */
function parse(raw: Record<string, string | string[] | undefined>): AdminReviewsQuery {
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const search = one(raw.search)?.trim().slice(0, 100) || undefined;
  const statusRaw = one(raw.status);
  const status = statusRaw === "published" || statusRaw === "removed" ? statusRaw : undefined;
  const rating = Number(one(raw.rating));
  const page = Number(one(raw.page));
  return {
    search,
    status,
    rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : undefined,
    page: Number.isInteger(page) && page > 0 && page <= 10_000 ? page : 1,
  };
}

export default async function AdminReviewsPage({ searchParams }: PageProps<"/dashboard/admin/reviews">) {
  const query = parse(await searchParams);
  return <ReviewsView key={JSON.stringify(query)} query={query} />;
}
