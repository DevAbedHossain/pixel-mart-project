import { Skeleton } from "@/components/ui/skeleton";

/** First load of Explore. Later filter changes dim the current results instead. */
export default function ExploreLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 md:py-14 lg:px-8" aria-busy="true">
      <span className="sr-only">Loading products…</span>
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-3 h-12 w-72 max-w-full" />
      <Skeleton className="mt-4 h-5 w-[32rem] max-w-full" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[15rem_1fr] lg:gap-10">
        <div className="hidden space-y-3 lg:block">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
        <div>
          <Skeleton className="h-11 w-full" />
          <div className="mt-11 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="aspect-[3/4] rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
