import { Skeleton } from "@/components/ui/skeleton";

/** Shown while a page's data loads (brief: loading page). Mirrors the hero + card grid layout. */
export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8" aria-busy="true" aria-label="Loading">
      <div className="grid gap-12 lg:grid-cols-2">
        <div className="space-y-5">
          <Skeleton className="h-6 w-64 rounded-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-4/5" />
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-14 w-full max-w-xl rounded-xl" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Skeleton className="row-span-2 min-h-80 rounded-2xl" />
          <Skeleton className="min-h-40 rounded-2xl" />
          <Skeleton className="min-h-40 rounded-2xl" />
        </div>
      </div>
      <div className="mt-20 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="overflow-hidden rounded-xl border bg-card">
            <Skeleton className="aspect-[4/3] rounded-none" />
            <div className="space-y-3 p-4">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-4/5" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </div>
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
