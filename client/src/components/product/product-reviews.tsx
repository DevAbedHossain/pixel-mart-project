"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BadgeCheck, Loader2, LogIn, MessageSquareText, Pencil, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { StarInput } from "@/components/product/star-input";
import { getProductReviews, type ProductReview, type ReviewPage } from "@/lib/api";
import { authClient, type SessionUser } from "@/lib/auth-client";
import {
  createReview,
  deleteReview,
  getMyReviewStatus,
  updateReview,
  type MyReviewStatus,
  type ReviewWriteResult,
} from "@/lib/client-api";
import { formatDate, initials } from "@/lib/format";
import { cn } from "@/lib/utils";

const COMMENT_MIN = 10;
const COMMENT_MAX = 1000;

/**
 * Reviews on the product page. Anyone can read them; only signed-in buyers who
 * paid for the product can write one (the API checks this again), and each buyer
 * can edit or delete their own review.
 */
export function ProductReviews({
  productId,
  slug,
  initialRating,
  initialPage,
}: {
  productId: string;
  slug: string;
  initialRating: { average: number; count: number };
  initialPage: ReviewPage | null;
}) {
  const router = useRouter();
  const [rating, setRating] = useState(initialRating);
  const [reviews, setReviews] = useState<ProductReview[]>(initialPage?.items ?? []);
  const [page, setPage] = useState(initialPage?.meta.page ?? 1);
  const [totalPages, setTotalPages] = useState(initialPage?.meta.totalPages ?? 0);
  const [loadingMore, setLoadingMore] = useState(false);
  // The signed-in buyer's own review is shown in its own box, so it's left out of the list.
  const [myReviewId, setMyReviewId] = useState<string | null>(null);
  const listed = reviews.filter((review) => review.id !== myReviewId);

  async function loadMore() {
    setLoadingMore(true);
    const next = await getProductReviews(productId, page + 1);
    setLoadingMore(false);
    if (!next) {
      toast.error("Couldn't load more reviews.");
      return;
    }
    // Skip any review already shown (one may have been added since the first page loaded).
    setReviews((current) => [...current, ...next.items.filter((r) => !current.some((c) => c.id === r.id))]);
    setPage(next.meta.page);
    setTotalPages(next.meta.totalPages);
  }

  /** Keeps the list and the summary in step after the buyer writes, edits or deletes. */
  function applyWrite(result: ReviewWriteResult, removedId?: string) {
    setRating(result.productRating);
    setReviews((current) => {
      const without = current.filter((r) => r.id !== (result.review?.id ?? removedId));
      return result.review ? [result.review, ...without] : without;
    });
    router.refresh(); // updates the rating shown next to the product title
  }

  return (
    <section id="reviews" aria-labelledby="reviews-heading" className="scroll-mt-24">
      <h2 id="reviews-heading" className="text-2xl font-semibold sm:text-3xl">
        Reviews
      </h2>

      <div className="mt-4 flex items-center gap-4 rounded-2xl border bg-card p-5">
        <div className="text-center">
          <p className="font-heading text-4xl font-semibold">{rating.count > 0 ? rating.average.toFixed(1) : "–"}</p>
          <Stars value={rating.average} className="mt-1" />
        </div>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {rating.count > 0
            ? `Based on ${rating.count} review${rating.count === 1 ? "" : "s"} from verified buyers.`
            : "No reviews yet. Reviews come from buyers who purchased this product."}
        </p>
      </div>

      <div className="mt-4">
        <WritePanel productId={productId} slug={slug} onWrite={applyWrite} onMine={setMyReviewId} />
      </div>

      {listed.length > 0 ? (
        <ul className="mt-6 divide-y">
          {listed.map((review) => (
            <li key={review.id} className="py-5 first:pt-0">
              <ReviewItem review={review} />
            </li>
          ))}
        </ul>
      ) : (
        initialPage &&
        !myReviewId && (
          <div className="mt-4 flex flex-col items-center rounded-2xl border border-dashed px-6 py-10 text-center">
            <MessageSquareText className="size-6 text-muted-foreground" aria-hidden />
            <p className="mt-3 font-medium">No reviews yet</p>
            <p className="mt-1 max-w-xs text-sm text-muted-foreground">Reviews from verified buyers will appear here.</p>
          </div>
        )
      )}

      {!initialPage && <p className="mt-4 text-sm text-muted-foreground">Reviews couldn&apos;t be loaded right now.</p>}

      {page < totalPages && (
        <Button variant="outline" className="mt-2 h-10 w-full" onClick={() => void loadMore()} disabled={loadingMore}>
          {loadingMore && <Loader2 className="animate-spin" aria-hidden />} Show more reviews
        </Button>
      )}
    </section>
  );
}

function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("flex gap-0.5", className)}>
      <span className="sr-only">{value.toFixed(1)} out of 5 stars</span>
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          aria-hidden
          className={cn("size-3.5", i < Math.round(value) ? "fill-warm text-warm" : "text-muted-foreground/40")}
        />
      ))}
    </span>
  );
}

function ReviewItem({ review, mine = false }: { review: ProductReview; mine?: boolean }) {
  const edited = review.updatedAt !== review.createdAt;
  return (
    <article className="flex gap-3.5">
      <Avatar className="size-10 border">
        {review.reviewer.image && <AvatarImage src={review.reviewer.image} alt="" />}
        <AvatarFallback>{initials(review.reviewer.name)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="font-semibold">{mine ? "You" : review.reviewer.name}</p>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
            <BadgeCheck className="size-3.5" aria-hidden /> Verified buyer
          </span>
        </div>
        <div className="mt-1 flex items-center gap-2">
          <Stars value={review.rating} />
          <span className="text-xs text-muted-foreground">
            {formatDate(review.createdAt)}
            {edited && " · edited"}
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed break-words whitespace-pre-line">{review.comment}</p>
      </div>
    </article>
  );
}

/* ---------- Write / edit / delete (buyers only) ---------- */

function WritePanel({
  productId,
  slug,
  onWrite,
  onMine,
}: {
  productId: string;
  slug: string;
  onWrite: (result: ReviewWriteResult, removedId?: string) => void;
  onMine: (reviewId: string | null) => void;
}) {
  const { data: session, isPending } = authClient.useSession();
  const user = session?.user as SessionUser | undefined;
  const isBuyer = user?.role === "buyer";

  const [status, setStatus] = useState<MyReviewStatus | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!isBuyer) return;
    void getMyReviewStatus(productId).then((result) => {
      if (result.ok) {
        setStatus(result.data);
        onMine(result.data.review?.id ?? null);
      } else setStatusError(true);
    });
  }, [isBuyer, productId, onMine]);

  if (isPending || (isBuyer && !status && !statusError)) return <Skeleton className="h-20 rounded-2xl" />;

  if (!user) {
    return (
      <Panel>
        <LogIn className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span>
          <Link
            href={`/login?next=${encodeURIComponent(`/products/${slug}`)}`}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Log in
          </Link>{" "}
          as a buyer to review a product you&apos;ve purchased.
        </span>
      </Panel>
    );
  }

  if (!isBuyer) return <Panel>Only buyer accounts can write reviews.</Panel>;
  if (statusError || !status) return <Panel>Your review status couldn&apos;t be loaded. Refresh to try again.</Panel>;

  if (status.review && !editing) {
    return (
      <MyReview
        review={status.review}
        onEdit={() => setEditing(true)}
        onDeleted={(result) => {
          onWrite(result, status.review!.id);
          onMine(null);
          setStatus({ canReview: true, reason: null, review: null });
        }}
      />
    );
  }

  if (status.review || status.canReview) {
    return (
      <ReviewForm
        productId={productId}
        existing={status.review}
        onCancel={status.review ? () => setEditing(false) : undefined}
        onSaved={(result) => {
          onWrite(result);
          onMine(result.review?.id ?? null);
          setStatus({ canReview: false, reason: null, review: result.review });
          setEditing(false);
        }}
      />
    );
  }

  return <Panel>{status.reason ?? "You can't review this product."}</Panel>;
}

function Panel({ children }: { children: React.ReactNode }) {
  return <div className="flex items-center gap-2.5 rounded-2xl border bg-muted/50 px-4 py-3.5 text-sm">{children}</div>;
}

function MyReview({
  review,
  onEdit,
  onDeleted,
}: {
  review: ProductReview;
  onEdit: () => void;
  onDeleted: (result: ReviewWriteResult) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    const result = await deleteReview(review.id);
    setDeleting(false);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success("Your review was deleted.");
    onDeleted(result.data);
  }

  return (
    <div className="rounded-2xl border border-primary/30 bg-accent/40 p-4 sm:p-5">
      <p className="mb-3 text-xs font-semibold tracking-[0.08em] text-primary uppercase">Your review</p>
      <ReviewItem review={review} mine />
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4">
        {confirming ? (
          <>
            <span className="mr-1 text-sm">Delete your review?</span>
            <Button size="sm" variant="destructive" onClick={() => void handleDelete()} disabled={deleting}>
              {deleting && <Loader2 className="animate-spin" aria-hidden />} Yes, delete
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirming(false)} disabled={deleting}>
              Cancel
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="outline" onClick={onEdit}>
              <Pencil aria-hidden /> Edit
            </Button>
            <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setConfirming(true)}>
              <Trash2 aria-hidden /> Delete
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

function ReviewForm({
  productId,
  existing,
  onCancel,
  onSaved,
}: {
  productId: string;
  existing: ProductReview | null;
  onCancel?: () => void;
  onSaved: (result: ReviewWriteResult) => void;
}) {
  const [stars, setStars] = useState(existing?.rating ?? 0);
  const [comment, setComment] = useState(existing?.comment ?? "");
  const [errors, setErrors] = useState<{ rating?: string; comment?: string }>({});
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const found: typeof errors = {};
    if (stars < 1) found.rating = "Choose a rating from 1 to 5 stars.";
    const length = comment.trim().length;
    if (length === 0) found.comment = "Write a few words about the product.";
    else if (length < COMMENT_MIN) found.comment = `Write at least ${COMMENT_MIN} characters (${COMMENT_MIN - length} more).`;
    setErrors(found);
    if (found.rating) return document.querySelector<HTMLInputElement>('input[name="review-rating-stars"]')?.focus();
    if (found.comment) return document.getElementById("review-comment")?.focus();

    setSaving(true);
    const input = { rating: stars, comment: comment.trim() };
    const result = existing ? await updateReview(existing.id, input) : await createReview(productId, input);
    setSaving(false);

    if (!result.ok) {
      const fieldErrors: typeof errors = {};
      for (const issue of result.details) if (issue.field === "rating" || issue.field === "comment") fieldErrors[issue.field] = issue.message;
      setErrors(fieldErrors);
      toast.error(result.message);
      return;
    }
    toast.success(existing ? "Your review was updated." : "Thanks! Your review is live.");
    onSaved(result.data);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4 rounded-2xl border bg-card p-4 sm:p-5">
      <p className="font-semibold">{existing ? "Edit your review" : "Write a review"}</p>
      <StarInput value={stars} onChange={(v) => { setStars(v); setErrors((e) => ({ ...e, rating: undefined })); }} error={errors.rating} />

      <div className="space-y-2">
        <label htmlFor="review-comment" className="text-sm font-medium">
          Your review
        </label>
        <Textarea
          id="review-comment"
          value={comment}
          onChange={(e) => {
            setComment(e.target.value);
            if (errors.comment) setErrors((current) => ({ ...current, comment: undefined }));
          }}
          maxLength={COMMENT_MAX}
          rows={4}
          placeholder="What did you like? How did you use it? Anything other buyers should know?"
          aria-invalid={Boolean(errors.comment)}
          aria-describedby={errors.comment ? "review-comment-error" : "review-comment-hint"}
          className="min-h-28 rounded-lg px-3.5 py-3 text-base md:text-sm"
        />
        {errors.comment ? (
          <p id="review-comment-error" className="text-sm text-destructive">
            {errors.comment}
          </p>
        ) : (
          <p id="review-comment-hint" className="text-right text-xs text-muted-foreground tabular-nums">
            {comment.trim().length}/{COMMENT_MAX}
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving} className="h-10 px-5">
          {saving && <Loader2 className="animate-spin" aria-hidden />} {existing ? "Save changes" : "Post review"}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" className="h-10" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
