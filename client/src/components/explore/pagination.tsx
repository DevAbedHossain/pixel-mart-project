"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useExplore } from "@/components/explore/explore-provider";
import { exploreHref } from "@/lib/explore";
import { cn } from "@/lib/utils";

/** Page numbers with gaps: 1 … 4 5 6 … 12 */
function pageList(current: number, total: number): (number | "gap")[] {
  const pages = new Set([1, total, current - 1, current, current + 1].filter((p) => p >= 1 && p <= total));
  const sorted = [...pages].sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((page, i) => {
    if (i > 0 && page - sorted[i - 1] > 1) out.push("gap");
    out.push(page);
  });
  return out;
}

/** Real links (they work without JavaScript and can be opened in a new tab), upgraded to soft navigation. */
export function Pagination({ page, totalPages }: { page: number; totalPages: number }) {
  const { params, navigate } = useExplore();
  if (totalPages <= 1) return null;

  const go = (target: number) => (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    navigate({ page: target }, { scrollToResults: true });
  };

  const base =
    "inline-flex h-10 min-w-10 items-center justify-center gap-1 rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

  const edge = (target: number, label: string, children: React.ReactNode, disabled: boolean) =>
    disabled ? (
      <span className={cn(base, "pointer-events-none opacity-40")} aria-disabled="true">
        {children}
      </span>
    ) : (
      <a href={exploreHref({ ...params, page: target })} onClick={go(target)} aria-label={label} className={cn(base, "bg-card hover:bg-muted")}>
        {children}
      </a>
    );

  return (
    <nav aria-label="Pagination" className="mt-10 flex flex-wrap items-center justify-center gap-2">
      {edge(page - 1, "Previous page", <><ChevronLeft className="size-4" aria-hidden /> <span className="hidden sm:inline">Previous</span></>, page <= 1)}
      {pageList(page, totalPages).map((item, i) =>
        item === "gap" ? (
          <span key={`gap-${i}`} className="px-1 text-muted-foreground" aria-hidden>
            …
          </span>
        ) : (
          <a
            key={item}
            href={exploreHref({ ...params, page: item })}
            onClick={go(item)}
            aria-label={`Page ${item}`}
            aria-current={item === page ? "page" : undefined}
            className={cn(base, item === page ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}
          >
            {item}
          </a>
        )
      )}
      {edge(page + 1, "Next page", <><span className="hidden sm:inline">Next</span> <ChevronRight className="size-4" aria-hidden /></>, page >= totalPages)}
    </nav>
  );
}
