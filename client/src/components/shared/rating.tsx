import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

/** Amber star + average + count. Products with no reviews say so instead of showing 0. */
export function Rating({ average, count, className }: { average: number; count: number; className?: string }) {
  if (count === 0) {
    return <span className={cn("text-sm text-muted-foreground", className)}>No reviews yet</span>;
  }

  return (
    <span className={cn("inline-flex items-center gap-1 text-sm", className)}>
      <Star className="size-4 fill-warm text-warm" aria-hidden />
      <span className="font-medium tabular-nums">{average.toFixed(1)}</span>
      <span className="text-muted-foreground">({count})</span>
      <span className="sr-only">
        Rated {average.toFixed(1)} out of 5 from {count} reviews
      </span>
    </span>
  );
}
