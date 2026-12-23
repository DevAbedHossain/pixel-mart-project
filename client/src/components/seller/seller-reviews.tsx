"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Lock, MessageSquareText, Star } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Stars } from "@/components/product/review-form";
import { EmptyCard, ErrorCard, Pager } from "@/components/purchases/purchases-view";
import type { PageMeta } from "@/lib/client-api";
import { formatDate, initials } from "@/lib/format";
import { getSellerReviews, type SellerReviewsData } from "@/lib/seller-api";

export interface SellerReviewsQuery {
  productId?: string;
  rating?: number;
  page: number;
}

type Load =
  { state: "loading" } | { state: "ready"; data: SellerReviewsData; meta: PageMeta } | { state: "error"; message: string };

const BASE = "/dashboard/seller/reviews";
const ALL = "all";

function hrefFor(query: SellerReviewsQuery): string {
  const params = new URLSearchParams();
  if (query.productId) params.set("productId", query.productId);
  if (query.rating) params.set("rating", String(query.rating));
  if (query.page > 1) params.set("page", String(query.page));
  const text = params.toString();
  return text ? `${BASE}?${text}` : BASE;
}

/** Reviews (brief): reviews of the seller's own products, filtered by product and rating. Read-only. */
export function SellerReviews({ query }: { query: SellerReviewsQuery }) {
  const router = useRouter();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stopped = false;
    void getSellerReviews(query.page, query.productId, query.rating).then((result) => {
      if (stopped) return;
      if (result.ok)
        setLoad({ state: "ready", data: result.data, meta: result.meta ?? { total: 0, page: 1, totalPages: 0, pageSize: 10 } });
      else setLoad({ state: "error", message: result.message });
    });
    return () => {
      stopped = true;
    };
  }, [query.page, query.productId, query.rating, round]);

  if (load.state === "loading") return <ReviewsSkeleton />;
  if (load.state === "error") return <ErrorCard message={load.message} onRetry={() => setRound((n) => n + 1)} />;

  const { data, meta } = load;
  const { summary } = data;
  const filtered = Boolean(query.productId || query.rating);
  const go = (next: Partial<SellerReviewsQuery>) => router.push(hrefFor({ ...query, ...next, page: 1 }));

  return (
    <div className="grid gap-6 lg:grid-cols-[18rem_1fr] lg:items-start">
      <aside className="space-y-4 lg:sticky lg:top-24">
        <section aria-labelledby="summary-heading" className="rounded-2xl border bg-card p-5">
          <h2 id="summary-heading" className="font-sans text-base font-semibold tracking-normal">
            All your reviews
          </h2>
          <div className="mt-3 flex items-end gap-3">
            <p className="font-heading text-4xl font-semibold tabular-nums">{summary.count ? summary.average.toFixed(1) : "–"}</p>
            <div className="pb-1">
              <Stars value={summary.average} />
              <p className="mt-0.5 text-xs text-muted-foreground">
                {summary.count} {summary.count === 1 ? "review" : "reviews"}
              </p>
            </div>
          </div>
          {/* Distribution: one row per star. Each row is also a filter link. */}
          <ul className="mt-4 space-y-1.5">
            {[5, 4, 3, 2, 1].map((stars) => {
              const count = summary.distribution[String(stars) as "1"];
              const share = summary.count ? Math.round((count / summary.count) * 100) : 0;
              const active = query.rating === stars;
              return (
                <li key={stars}>
                  <Link
                    href={hrefFor({ ...query, rating: active ? undefined : stars, page: 1 })}
                    aria-current={active ? "true" : undefined}
                    aria-label={`${stars} star: ${count} ${count === 1 ? "review" : "reviews"}${active ? " (filter on)" : ""}`}
                    className={`flex items-center gap-2 rounded-md px-1.5 py-1 text-xs hover:bg-muted ${active ? "bg-accent" : ""}`}
                  >
                    <span className="w-3 text-right tabular-nums">{stars}</span>
                    <Star className="size-3 fill-warm text-warm" aria-hidden />
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <span className="block h-full rounded-full bg-warm" style={{ width: `${share}%` }} />
                    </span>
                    <span className="w-6 text-right text-muted-foreground tabular-nums">{count}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
        <p className="flex gap-2 rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
          <Lock className="mt-px size-3.5 shrink-0" aria-hidden />
          Reviews come from verified buyers. Sellers can read them but can&apos;t edit or delete them.
        </p>
      </aside>

      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="reviews-product" className="mb-1.5 block text-sm font-medium">
              Product
            </label>
            <Select
              value={query.productId ?? ALL}
              onValueChange={(value) => go({ productId: value === ALL ? undefined : value })}
            >
              <SelectTrigger id="reviews-product" className="w-full rounded-lg bg-card data-[size=default]:h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All products</SelectItem>
                {data.products.map((product) => (
                  <SelectItem key={product.id} value={product.id}>
                    {product.name} ({product.count})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label htmlFor="reviews-rating" className="mb-1.5 block text-sm font-medium">
              Rating
            </label>
            <Select
              value={query.rating ? String(query.rating) : ALL}
              onValueChange={(value) => go({ rating: value === ALL ? undefined : Number(value) })}
            >
              <SelectTrigger id="reviews-rating" className="w-full rounded-lg bg-card data-[size=default]:h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All ratings</SelectItem>
                {[5, 4, 3, 2, 1].map((stars) => (
                  <SelectItem key={stars} value={String(stars)}>
                    {stars} {stars === 1 ? "star" : "stars"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <p className="text-sm text-muted-foreground" role="status">
          {meta.total} {meta.total === 1 ? "review" : "reviews"}
          {filtered && (
            <>
              {" "}
              ·{" "}
              <Link href={BASE} className="font-medium text-primary hover:underline">
                Clear filters
              </Link>
            </>
          )}
        </p>

        {data.items.length === 0 ? (
          <EmptyCard
            icon={MessageSquareText}
            title={filtered ? "No reviews match" : "No reviews yet"}
            text={filtered ? "Try another product or rating." : "Buyers can review a product after they buy it."}
          />
        ) : (
          <ul className="space-y-3">
            {data.items.map((review) => (
              <li key={review.id} className="rounded-2xl border bg-card p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <Avatar className="size-10 border">
                    {review.reviewer.image && <AvatarImage src={review.reviewer.image} alt="" />}
                    <AvatarFallback>{initials(review.reviewer.name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <p className="font-medium">{review.reviewer.name}</p>
                      <time dateTime={review.createdAt} className="text-xs text-muted-foreground">
                        {formatDate(review.createdAt)}
                        {review.updatedAt !== review.createdAt && " · edited"}
                      </time>
                    </div>
                    <Stars value={review.rating} />
                    <p className="mt-2 text-sm leading-relaxed">{review.comment}</p>
                    <div className="mt-3 flex items-center gap-2 border-t pt-3 text-xs text-muted-foreground">
                      <span className="relative aspect-[4/3] w-8 shrink-0 overflow-hidden rounded bg-muted">
                        {review.product.thumbnail && (
                          <Image src={review.product.thumbnail} alt="" fill sizes="32px" className="object-cover" />
                        )}
                      </span>
                      {review.product.slug ? (
                        <Link
                          href={`/products/${review.product.slug}`}
                          className="truncate hover:text-foreground hover:underline"
                        >
                          {review.product.name}
                        </Link>
                      ) : (
                        <span className="truncate">{review.product.name}</span>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        <Pager meta={meta} hrefFor={(page) => hrefFor({ ...query, page })} />
      </div>
    </div>
  );
}

function ReviewsSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[18rem_1fr]" aria-busy="true" aria-label="Loading reviews">
      <Skeleton className="h-64 rounded-2xl" />
      <div className="space-y-3">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-36 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
