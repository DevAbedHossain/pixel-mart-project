"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

const LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

/** 1–5 star picker built on radio buttons: arrow keys work, and screen readers hear "4 stars, Very good". */
export function StarInput({
  value,
  onChange,
  error,
  id = "review-rating",
}: {
  value: number;
  onChange: (value: number) => void;
  error?: string | null;
  id?: string;
}) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  return (
    <fieldset aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="mb-2 text-sm font-medium">Your rating</legend>
      <div className="flex items-center gap-3">
        <div id={id} className="flex" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((star) => (
            <label key={star} className="cursor-pointer p-0.5" onMouseEnter={() => setHover(star)}>
              <input
                type="radio"
                name={`${id}-stars`}
                value={star}
                checked={value === star}
                onChange={() => onChange(star)}
                className="peer sr-only"
              />
              <span className="sr-only">
                {star} star{star === 1 ? "" : "s"}, {LABELS[star]}
              </span>
              <Star
                aria-hidden
                className={cn(
                  "size-7 rounded-sm transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
                  star <= shown ? "fill-warm text-warm" : "text-muted-foreground/40"
                )}
              />
            </label>
          ))}
        </div>
        <span className="text-sm text-muted-foreground" aria-hidden>
          {LABELS[shown]}
        </span>
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}
