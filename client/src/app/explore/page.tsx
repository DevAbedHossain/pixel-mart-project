import type { Metadata } from "next";
import Link from "next/link";
import { PackageSearch, ServerCrash } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/shared/product-card";
import { ExploreProvider, ResultsFrame } from "@/components/explore/explore-provider";
import { ExploreToolbar } from "@/components/explore/explore-toolbar";
import { FilterPanel } from "@/components/explore/filter-panel";
import { Pagination } from "@/components/explore/pagination";
import { getCategories } from "@/lib/api";
import { getExploreResults, parseExploreParams } from "@/lib/explore";

export const metadata: Metadata = {
  title: "Explore Products",
  description: "Browse approved UI kits, website templates, source code, graphics, illustrations, e-books and presentation templates.",
};

export default async function ExplorePage({ searchParams }: PageProps<"/explore">) {
  const params = parseExploreParams(await searchParams);
  const [result, categories] = await Promise.all([getExploreResults(params), getCategories()]);
  const list = categories ?? [];
  const categoryName = list.find((c) => c.slug === params.category)?.name;

  const meta = result?.meta;
  const from = meta && meta.total > 0 ? (meta.page - 1) * meta.pageSize + 1 : 0;
  const to = meta ? Math.min(meta.page * meta.pageSize, meta.total) : 0;

  return (
    <ExploreProvider params={params}>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 md:py-14 lg:px-8">
        <header className="mb-8">
          <p className="text-sm font-semibold tracking-[0.08em] text-warm uppercase">Marketplace</p>
          <h1 className="mt-2 text-4xl leading-tight font-semibold sm:text-5xl">{categoryName ?? "Explore products"}</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Every product here has been reviewed and approved. Search, filter and sort to find exactly what you need.
          </p>
        </header>

        <div className="grid gap-8 lg:grid-cols-[15rem_1fr] lg:gap-10">
          <aside aria-label="Filters" className="hidden lg:block">
            <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-1 pb-4">
              <FilterPanel categories={list} idPrefix="side" />
            </div>
          </aside>

          <section aria-labelledby="results-heading" className="min-w-0">
            <ExploreToolbar categories={list} total={meta?.total ?? null} />

            <ResultsFrame>
              <h2 id="results-heading" className="mt-6 mb-5 font-sans text-sm font-normal tracking-normal text-muted-foreground" aria-live="polite">
                {meta
                  ? meta.total === 0
                    ? "No products found"
                    : result.items.length === 0
                      ? `Page ${meta.page} is past the last page (${meta.totalPages})`
                    : `Showing ${from}–${to} of ${meta.total} product${meta.total === 1 ? "" : "s"}`
                  : "Results"}
              </h2>

              {!result ? (
                <EmptyState
                  icon={<ServerCrash className="size-6" aria-hidden />}
                  title="We couldn't load products"
                  text="The marketplace server didn't respond. Please try again in a moment."
                  action={{ label: "Try again", href: "/explore" }}
                />
              ) : result.items.length === 0 ? (
                <EmptyState
                  icon={<PackageSearch className="size-6" aria-hidden />}
                  title={meta && meta.page > meta.totalPages && meta.total > 0 ? "This page doesn't exist" : "No products match"}
                  text="Try a different search, or remove some filters."
                  action={{ label: "Clear all filters", href: "/explore" }}
                />
              ) : (
                <>
                  <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                    {result.items.map((product, i) => (
                      <li key={product.id}>
                        <ProductCard product={product} priority={i < 3} />
                      </li>
                    ))}
                  </ul>
                  <Pagination page={result.meta.page} totalPages={result.meta.totalPages} />
                </>
              )}
            </ResultsFrame>
          </section>
        </div>
      </div>
    </ExploreProvider>
  );
}

function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  action: { label: string; href: string };
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed bg-card px-6 py-16 text-center">
      <span className="grid size-12 place-items-center rounded-xl bg-accent text-primary">{icon}</span>
      <p className="mt-5 text-lg font-semibold">{title}</p>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{text}</p>
      <Button asChild variant="outline" className="mt-6 h-10 px-4">
        <Link href={action.href}>{action.label}</Link>
      </Button>
    </div>
  );
}
