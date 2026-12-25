"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EyeOff, Loader2, MessageSquareText, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FilterTabs, ListSkeleton, ResultsLine, SearchBox, UserAvatar } from "@/components/admin/list-parts";
import { Stars } from "@/components/product/review-form";
import { EmptyCard, ErrorCard, Pager } from "@/components/purchases/purchases-view";
import {
  getAdminReviews,
  removeReview,
  restoreReview,
  type AdminReview,
  type AdminReviewsData,
  type AdminReviewsQuery,
  type ReviewState,
} from "@/lib/admin-api";
import type { PageMeta } from "@/lib/client-api";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

type Load = { state: "loading" } | { state: "ready"; data: AdminReviewsData; meta: PageMeta } | { state: "error"; message: string };
type Action = { kind: "remove" | "restore"; review: AdminReview } | null;

const BASE = "/dashboard/admin/reviews";

function hrefFor(query: AdminReviewsQuery): string {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.rating) params.set("rating", String(query.rating));
  if (query.search) params.set("search", query.search);
  if (query.page > 1) params.set("page", String(query.page));
  const text = params.toString();
  return text ? `${BASE}?${text}` : BASE;
}

const TABS: { label: string; status?: ReviewState; count: keyof AdminReviewsData["counts"] }[] = [
  { label: "All", count: "all" },
  { label: "Published", status: "published", count: "published" },
  { label: "Removed", status: "removed", count: "removed" },
];

/** Review Management (brief): every review with its product; remove rule-breaking ones with a moderation reason. */
export function ReviewsView({ query }: { query: AdminReviewsQuery }) {
  const router = useRouter();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [round, setRound] = useState(0);
  const [action, setAction] = useState<Action>(null);

  useEffect(() => {
    let stopped = false;
    void getAdminReviews(query).then((result) => {
      if (stopped) return;
      if (result.ok) {
        setLoad({ state: "ready", data: result.data, meta: result.meta ?? { total: 0, page: 1, totalPages: 0, pageSize: 10 } });
      } else setLoad({ state: "error", message: result.message });
    });
    return () => {
      stopped = true;
    };
  }, [query, round]);

  const reload = () => setRound((n) => n + 1);
  const counts = load.state === "ready" ? load.data.counts : null;
  const filtered = Boolean(query.search || query.rating);
  const done = () => {
    setAction(null);
    reload();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <FilterTabs
          label="Filter reviews"
          tabs={TABS.map((tab) => ({
            label: tab.label,
            href: hrefFor({ ...query, status: tab.status, page: 1 }),
            active: query.status === tab.status,
            count: counts?.[tab.count],
          }))}
        />
        <div className="flex flex-col gap-2 sm:flex-row">
          <Select
            value={query.rating ? String(query.rating) : "any"}
            onValueChange={(value) => router.push(hrefFor({ ...query, rating: value === "any" ? undefined : Number(value), page: 1 }))}
          >
            <SelectTrigger className="h-10 w-full bg-card sm:w-40" aria-label="Filter by rating">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Any rating</SelectItem>
              {[5, 4, 3, 2, 1].map((stars) => (
                <SelectItem key={stars} value={String(stars)}>
                  {stars} {stars === 1 ? "star" : "stars"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <SearchBox
            id="review-search"
            label="Search reviews by reviewer, product or comment"
            placeholder="Reviewer, product or comment"
            value={query.search}
            hrefFor={(search) => hrefFor({ ...query, search, page: 1 })}
          />
        </div>
      </div>

      {load.state === "ready" && filtered && (
        <ResultsLine total={load.meta.total} noun={["review", "reviews"]} search={query.search} clearHref={hrefFor({ status: query.status, page: 1 })} />
      )}

      {load.state === "loading" && <ListSkeleton label="Loading reviews" />}
      {load.state === "error" && <ErrorCard message={load.message} onRetry={reload} />}
      {load.state === "ready" &&
        (load.data.items.length === 0 ? (
          <EmptyCard
            icon={MessageSquareText}
            title={filtered ? "No matching reviews" : query.status === "removed" ? "No removed reviews" : "No reviews yet"}
            text={
              filtered
                ? "Try another name, product, word or rating."
                : query.status === "removed"
                  ? "Reviews you remove show here with the reason, and can be restored."
                  : "Reviews show here when buyers rate products they bought."
            }
          />
        ) : (
          <>
            <ul className="space-y-3">
              {load.data.items.map((review) => (
                <ReviewCard key={review.id} review={review} onAction={(kind) => setAction({ kind, review })} />
              ))}
            </ul>
            <Pager meta={load.meta} hrefFor={(page) => hrefFor({ ...query, page })} />
          </>
        ))}

      <Dialog open={action?.kind === "remove"} onOpenChange={(open) => !open && setAction(null)}>
        <DialogContent className="sm:max-w-md">
          {action?.kind === "remove" && <RemoveForm key={action.review.id} review={action.review} onCancel={() => setAction(null)} onDone={done} />}
        </DialogContent>
      </Dialog>
      <RestoreDialog review={action?.kind === "restore" ? action.review : null} onClose={() => setAction(null)} onDone={done} />
    </div>
  );
}

/* ---------- Review card ---------- */

/** One review: reviewer, product, rating, comment and date (the brief's fields), with the moderation action. */
function ReviewCard({ review, onAction }: { review: AdminReview; onAction: (kind: "remove" | "restore") => void }) {
  const removed = review.removal !== null;
  const edited = review.updatedAt !== review.createdAt;

  return (
    <li className={cn("rounded-2xl border bg-card p-4 sm:p-5", removed && "border-dashed bg-muted/30")}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <UserAvatar user={review.reviewer} />
              <p className="truncate font-medium">{review.reviewer.name}</p>
            </div>
            <Stars value={review.rating} />
            <span className="text-sm text-muted-foreground" title={formatDateTime(review.createdAt)}>
              {formatDate(review.createdAt)}
              {edited && " · edited"}
            </span>
          </div>

          <p className={cn("mt-3 text-sm leading-relaxed whitespace-pre-line", removed && "text-muted-foreground")}>{review.comment}</p>

          <div className="mt-3 flex items-center gap-2.5 text-sm">
            <span className="relative h-8 w-10 shrink-0 overflow-hidden rounded-md border bg-muted">
              {review.product.thumbnail && <Image src={review.product.thumbnail} alt="" fill sizes="40px" className="object-cover" />}
            </span>
            <span className="min-w-0 truncate text-muted-foreground">
              on{" "}
              {review.product.status !== "deleted" ? (
                <Link href={`/dashboard/admin/products/${review.product.id}`} className="font-medium text-foreground hover:underline">
                  {review.product.name}
                </Link>
              ) : (
                <span className="font-medium text-foreground">{review.product.name}</span>
              )}
              {review.product.status !== "approved" && <span> ({review.product.status === "deleted" ? "deleted" : review.product.status})</span>}
            </span>
          </div>

          {review.removal && (
            <div className="mt-3 flex gap-2 rounded-xl bg-destructive/8 p-3 text-sm">
              <EyeOff className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
              <div>
                <p className="font-medium">
                  Removed {formatDate(review.removal.removedAt)}
                  {review.removal.removedBy && ` by ${review.removal.removedBy.name}`}
                </p>
                <p className="text-muted-foreground">{review.removal.reason}</p>
              </div>
            </div>
          )}
        </div>

        <div className="flex shrink-0 gap-2 sm:flex-col sm:items-end">
          {removed ? (
            <Button variant="outline" size="sm" onClick={() => onAction("restore")}>
              <RotateCcw aria-hidden /> Restore
            </Button>
          ) : (
            <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => onAction("remove")}>
              <EyeOff aria-hidden /> Remove
            </Button>
          )}
        </div>
      </div>
    </li>
  );
}

/* ---------- Remove (reason required) ---------- */

const REASON_MIN = 5;
const REASON_MAX = 500;

/** Common rule breaks, to fill the reason quickly. The admin can still edit the text. */
const PRESETS = [
  "Spam or advertising.",
  "Offensive or abusive language.",
  "Not about this product.",
  "Shares personal information.",
  "Links to an outside store or download.",
];

function RemoveForm({ review, onCancel, onDone }: { review: AdminReview; onCancel: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const trimmed = reason.trim();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (trimmed.length < REASON_MIN || trimmed.length > REASON_MAX) {
      setError(`Write a reason of ${REASON_MIN}–${REASON_MAX} characters. The reviewer will see it.`);
      return;
    }
    setBusy(true);
    const result = await removeReview(review.id, trimmed);
    setBusy(false);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success(`Review removed. ${review.product.name}'s rating was updated.`);
    onDone();
  }

  return (
    <form onSubmit={submit} noValidate>
      <DialogHeader>
        <DialogTitle className="font-sans text-lg tracking-normal">Remove review</DialogTitle>
        <DialogDescription>
          {review.reviewer.name}&apos;s review of <span className="font-medium text-foreground">{review.product.name}</span> will be hidden from the
          product page and left out of its rating. You can restore it later.
        </DialogDescription>
      </DialogHeader>

      <blockquote className="mt-4 line-clamp-3 rounded-lg border-l-2 bg-muted/50 px-3 py-2 text-sm text-muted-foreground">{review.comment}</blockquote>

      <div className="my-5 space-y-2">
        <Label htmlFor="review-remove-reason">Moderation reason</Label>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Common reasons">
          {PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setReason(preset);
                setError(null);
              }}
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs transition-colors hover:bg-muted",
                reason === preset && "border-primary bg-accent text-primary",
              )}
            >
              {preset.replace(/\.$/, "")}
            </button>
          ))}
        </div>
        <Textarea
          id="review-remove-reason"
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            setError(null);
          }}
          maxLength={REASON_MAX}
          rows={3}
          placeholder="Pick a reason above or write your own."
          aria-describedby="review-remove-help"
          aria-invalid={error ? true : undefined}
        />
        <p id="review-remove-help" className={cn("flex justify-between gap-3 text-xs", error ? "text-destructive" : "text-muted-foreground")}>
          <span>{error ?? "The reviewer sees this reason on their My Reviews page."}</span>
          <span className="tabular-nums text-muted-foreground">
            {trimmed.length}/{REASON_MAX}
          </span>
        </p>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" variant="destructive" disabled={busy}>
          {busy && <Loader2 className="animate-spin" aria-hidden />} Remove review
        </Button>
      </DialogFooter>
    </form>
  );
}

/* ---------- Restore ---------- */

function RestoreDialog({ review, onClose, onDone }: { review: AdminReview | null; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);

  async function confirm(event: React.MouseEvent) {
    event.preventDefault();
    if (!review) return;
    setBusy(true);
    const result = await restoreReview(review.id);
    setBusy(false);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success("Review restored to the product page.");
    onDone();
  }

  return (
    <AlertDialog open={review !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Restore this review?</AlertDialogTitle>
          <AlertDialogDescription>
            {review?.reviewer.name}&apos;s review of <span className="font-medium text-foreground">{review?.product.name}</span> will show on the
            product page again and count toward its rating.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={confirm} disabled={busy}>
            {busy && <Loader2 className="animate-spin" aria-hidden />} Restore review
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
