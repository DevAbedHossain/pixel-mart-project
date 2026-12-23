import type { Metadata } from "next";
import { SellerReviews, type SellerReviewsQuery } from "@/components/seller/seller-reviews";

export const metadata: Metadata = { title: "Reviews" };

/** ?productId=&rating=&page= — cleaned so a bad link still shows something sensible. */
function parse(raw: Record<string, string | string[] | undefined>): SellerReviewsQuery {
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const productId = one(raw.productId);
  const rating = Number(one(raw.rating));
  const page = Number(one(raw.page));
  return {
    productId: productId && /^[a-f0-9]{24}$/i.test(productId) ? productId : undefined,
    rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : undefined,
    page: Number.isInteger(page) && page > 0 && page <= 10_000 ? page : 1,
  };
}

export default async function SellerReviewsPage({ searchParams }: PageProps<"/dashboard/seller/reviews">) {
  const query = parse(await searchParams);
  return <SellerReviews key={`${query.productId ?? "all"}-${query.rating ?? 0}-${query.page}`} query={query} />;
}
