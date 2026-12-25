"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { EyeOff, Loader2, MessageSquareText, PenLine, Pencil, ShoppingBag, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ReviewForm, Stars } from "@/components/product/review-form";
import { ErrorCard } from "@/components/purchases/purchases-view";
import { deleteReview, getMyReviews, type MyReview, type MyReviews, type ReviewableProduct } from "@/lib/client-api";
import { formatDate } from "@/lib/format";

type Load = { state: "loading" } | { state: "error"; message: string } | { state: "ready"; data: MyReviews };

/** Which form is open: "new:<productId>" or "edit:<reviewId>". Only one at a time. */
type OpenForm = string | null;

/**
 * My Reviews: the buyer's reviews (edit, delete) and the purchased products
 * still waiting for one. The API only allows reviews for paid products.
 */
export function MyReviewsView() {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [round, setRound] = useState(0);
  const [open, setOpen] = useState<OpenForm>(null);

  useEffect(() => {
    let stopped = false;
    void getMyReviews().then((result) => {
      if (stopped) return;
      if (result.ok) setLoad({ state: "ready", data: result.data });
      else setLoad({ state: "error", message: result.message });
    });
    return () => {
      stopped = true;
    };
  }, [round]);

  /** After any change, reload: a product moves between the two lists. */
  const refresh = () => {
    setOpen(null);
    setRound((value) => value + 1);
  };

  if (load.state === "loading") return <PageSkeleton />;
  if (load.state === "error") return <ErrorCard message={load.message} onRetry={() => setRound((value) => value + 1)} />;

  const { stats, reviews, toReview } = load.data;

  return (
    <div className="space-y-8">
      <dl className="grid grid-cols-3 gap-3 sm:gap-4">
        <Stat icon={MessageSquareText} label="Reviews written" value={String(stats.count)} />
        <Stat icon={Star} label="Average rating you gave" value={stats.count ? `${stats.averageGiven.toFixed(1)} / 5` : "—"} />
        <Stat icon={PenLine} label="Waiting for your review" value={String(toReview.length)} />
      </dl>

      {toReview.length > 0 && (
        <section aria-labelledby="to-review-heading" className="space-y-4">
          <div>
            <h2 id="to-review-heading" className="font-sans text-lg font-semibold tracking-normal">
              Waiting for your review
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">Products you bought. Your review helps other buyers choose.</p>
          </div>
          <ul className="space-y-3">
            {toReview.map((product) => (
              <ToReviewItem
                key={product.productId}
                product={product}
                isOpen={open === `new:${product.productId}`}
                onOpen={() => setOpen(`new:${product.productId}`)}
                onClose={() => setOpen(null)}
                onSaved={refresh}
              />
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="my-reviews-heading" className="space-y-4">
        <h2 id="my-reviews-heading" className="font-sans text-lg font-semibold tracking-normal">
          Your reviews
          {reviews.length > 0 && <span className="ml-2 text-sm font-normal text-muted-foreground">{reviews.length}</span>}
        </h2>

        {reviews.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
            <span className="grid size-12 place-items-center rounded-xl bg-accent text-primary">
              <MessageSquareText className="size-6" aria-hidden />
            </span>
            <h3 className="mt-4 font-sans text-lg font-semibold tracking-normal">No reviews yet</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {toReview.length > 0
                ? "Pick a product above to write your first review."
                : "You can review products after you buy them."}
            </p>
            {toReview.length === 0 && (
              <Button asChild className="mt-5">
                <Link href="/explore">
                  <ShoppingBag aria-hidden /> Explore products
                </Link>
              </Button>
            )}
          </div>
        ) : (
          <ul className="space-y-3">
            {reviews.map((review) => (
              <ReviewItem
                key={review.id}
                review={review}
                isEditing={open === `edit:${review.id}`}
                onEdit={() => setOpen(`edit:${review.id}`)}
                onClose={() => setOpen(null)}
                onChanged={refresh}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ---------- Items ---------- */

function Thumb({ src }: { src: string | null }) {
  return (
    <div className="relative aspect-[4/3] w-20 shrink-0 self-start overflow-hidden rounded-lg bg-muted sm:w-24">
      {src && <Image src={src} alt="" fill sizes="96px" className="object-cover" />}
    </div>
  );
}

function ToReviewItem({
  product,
  isOpen,
  onOpen,
  onClose,
  onSaved,
}: {
  product: ReviewableProduct;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSaved: () => void;
}) {
  return (
    <li className="rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-4">
        <Thumb src={product.thumbnail} />
        <div className="min-w-0 flex-1">
          <Link href={`/products/${product.slug}`} className="font-medium hover:text-primary hover:underline">
            {product.name}
          </Link>
          <p className="text-sm text-muted-foreground">
            by {product.sellerName} · bought {formatDate(product.purchasedAt)}
          </p>
        </div>
        {!isOpen && (
          <Button onClick={onOpen} className="max-sm:w-full">
            <PenLine aria-hidden /> Write a review
          </Button>
        )}
      </div>
      {isOpen && (
        <div className="mt-4">
          <ReviewForm
            productId={product.productId}
            existing={null}
            idPrefix={`new-${product.productId}`}
            title={`Review ${product.name}`}
            onCancel={onClose}
            onSaved={onSaved}
          />
        </div>
      )}
    </li>
  );
}

function ReviewItem({
  review,
  isEditing,
  onEdit,
  onClose,
  onChanged,
}: {
  review: MyReview;
  isEditing: boolean;
  onEdit: () => void;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const edited = review.updatedAt !== review.createdAt;
  const { product } = review;

  async function handleDelete() {
    setDeleting(true);
    const result = await deleteReview(review.id);
    setDeleting(false);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success("Your review was deleted.");
    onChanged();
  }

  return (
    <li className={`rounded-2xl border bg-card p-4 sm:p-5 ${review.removal ? "border-dashed" : ""}`}>
      <div className="flex gap-4">
        <Thumb src={product.thumbnail} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
            <div className="min-w-0">
              {product.slug ? (
                <Link href={`/products/${product.slug}#reviews`} className="font-medium hover:text-primary hover:underline">
                  {product.name}
                </Link>
              ) : (
                <p className="font-medium">
                  {product.name} <span className="text-sm font-normal text-muted-foreground">(no longer on sale)</span>
                </p>
              )}
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Stars value={review.rating} />
                <span>
                  {formatDate(review.createdAt)}
                  {edited && ` · edited ${formatDate(review.updatedAt)}`}
                </span>
              </div>
            </div>
            {!isEditing && !confirming && !review.removal && (
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`Edit your review of ${product.name}`}>
                  <Pencil aria-hidden /> Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => setConfirming(true)}
                  aria-label={`Delete your review of ${product.name}`}
                >
                  <Trash2 aria-hidden /> Delete
                </Button>
              </div>
            )}
          </div>
          {!isEditing && (
            <p className={`mt-3 text-sm leading-relaxed whitespace-pre-line ${review.removal ? "text-muted-foreground line-through decoration-muted-foreground/40" : ""}`}>
              {review.comment}
            </p>
          )}
          {review.removal && (
            <div role="note" className="mt-3 flex gap-2 rounded-xl bg-destructive/8 p-3 text-sm">
              <EyeOff className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
              <div>
                <p className="font-medium">Removed by an admin on {formatDate(review.removal.removedAt)}</p>
                <p className="text-muted-foreground">{review.removal.reason}</p>
                <p className="mt-1 text-xs text-muted-foreground">It&apos;s hidden from the product page and doesn&apos;t count toward the rating.</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {confirming && (
        <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-destructive/10 px-4 py-3 text-sm">
          <span>Delete this review? It will be removed from the product page.</span>
          <div className="flex gap-2">
            <Button size="sm" variant="destructive" onClick={() => void handleDelete()} disabled={deleting}>
              {deleting && <Loader2 className="animate-spin" aria-hidden />} Delete
            </Button>
            <Button size="sm" variant="outline" onClick={() => setConfirming(false)} disabled={deleting}>
              Keep it
            </Button>
          </div>
        </div>
      )}

      {isEditing && (
        <div className="mt-4">
          <ReviewForm
            productId={product.id}
            existing={review}
            idPrefix={`edit-${review.id}`}
            onCancel={onClose}
            onSaved={onChanged}
          />
        </div>
      )}
    </li>
  );
}

/* ---------- Pieces ---------- */

function Stat({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border bg-card p-3 sm:p-5">
      <span className="hidden size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary sm:grid">
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <dt className="text-xs leading-snug text-muted-foreground sm:text-sm">{label}</dt>
        <dd className="mt-1 font-heading text-xl font-semibold tabular-nums sm:text-2xl">{value}</dd>
      </div>
    </div>
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading reviews">
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-32 rounded-2xl" />
      ))}
    </div>
  );
}
