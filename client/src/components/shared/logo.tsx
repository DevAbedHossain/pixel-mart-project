import Link from "next/link";
import { cn } from "@/lib/utils";

/** PixelMart mark: a 2×2 pixel grid with one filled cell, plus the wordmark. */
export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="PixelMart home"
      className={cn("inline-flex items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring", className)}
    >
      <span aria-hidden className="grid size-8 grid-cols-2 gap-0.5 rounded-lg bg-primary p-1.5">
        <span className="rounded-[2px] bg-primary-foreground" />
        <span className="rounded-[2px] bg-primary-foreground/40" />
        <span className="rounded-[2px] bg-primary-foreground/40" />
        <span className="rounded-[2px] bg-primary-foreground/40" />
      </span>
      <span className="font-heading text-xl font-semibold tracking-tight">PixelMart</span>
    </Link>
  );
}
