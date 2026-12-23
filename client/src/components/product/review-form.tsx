"use client";

import { useState } from "react";
import { Loader2, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { StarInput } from "@/components/product/star-input";
import { createReview, updateReview, type ReviewWriteResult } from "@/lib/client-api";
import { cn } from "@/lib/utils";

/** Same limits as the API (review.service.ts). */
const COMMENT_MIN = 10;
const COMMENT_MAX = 1000;

/** Read-only star row. */
export function Stars({ value, className }: { value: number; className?: string }) {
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

/** Create or edit a review. Used on the product page and in My Reviews. */
export function ReviewForm({
  productId,
  existing,
  idPrefix = "review",
  title,
  onCancel,
  onSaved,
}: {
  productId: string;
  existing: { id: string; rating: number; comment: string } | null;
  /** Keeps ids unique when several forms are on one page. */
  idPrefix?: string;
  /** Heading above the form; defaults to "Write a review" / "Edit your review". */
  title?: string;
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
    if (found.rating) return document.querySelector<HTMLInputElement>(`input[name="${idPrefix}-rating-stars"]`)?.focus();
    if (found.comment) return document.getElementById(`${idPrefix}-comment`)?.focus();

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
      <p className="font-semibold">{title ?? (existing ? "Edit your review" : "Write a review")}</p>
      <StarInput
        id={`${idPrefix}-rating`}
        value={stars}
        onChange={(v) => {
          setStars(v);
          setErrors((e) => ({ ...e, rating: undefined }));
        }}
        error={errors.rating}
      />

      <div className="space-y-2">
        <label htmlFor={`${idPrefix}-comment`} className="text-sm font-medium">
          Your review
        </label>
        <Textarea
          id={`${idPrefix}-comment`}
          value={comment}
          onChange={(e) => {
            setComment(e.target.value);
            if (errors.comment) setErrors((current) => ({ ...current, comment: undefined }));
          }}
          maxLength={COMMENT_MAX}
          rows={4}
          placeholder="What did you like? How did you use it? Anything other buyers should know?"
          aria-invalid={Boolean(errors.comment)}
          aria-describedby={errors.comment ? `${idPrefix}-comment-error` : `${idPrefix}-comment-hint`}
          className="min-h-28 rounded-lg px-3.5 py-3 text-base md:text-sm"
        />
        {errors.comment ? (
          <p id={`${idPrefix}-comment-error`} className="text-sm text-destructive">
            {errors.comment}
          </p>
        ) : (
          <p id={`${idPrefix}-comment-hint`} className="text-right text-xs text-muted-foreground tabular-nums">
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
