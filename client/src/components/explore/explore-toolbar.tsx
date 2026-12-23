"use client";

import { useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useExplore } from "@/components/explore/explore-provider";
import { FilterPanel } from "@/components/explore/filter-panel";
import type { Category } from "@/lib/api";
import { SORTS, type ExploreParams, type Sort } from "@/lib/explore";

/** Search box, sort menu, the mobile Filters button and the active filter chips. */
export function ExploreToolbar({ categories, total }: { categories: Category[]; total: number | null }) {
  const { params, navigate } = useExplore();
  const chips = activeChips(params, categories);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchBox key={params.q ?? ""} />
        <div className="flex gap-3">
          <MobileFilters categories={categories} count={chips.length} total={total} />
          <label className="sr-only" htmlFor="explore-sort">
            Sort by
          </label>
          <select
            id="explore-sort"
            value={params.sort}
            onChange={(e) => navigate({ sort: e.target.value as Sort })}
            className="h-11 min-w-0 flex-1 rounded-lg border border-input bg-card px-3 text-sm font-medium outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-52 sm:flex-none"
          >
            {SORTS.map((sort) => (
              <option key={sort.value} value={sort.value}>
                Sort: {sort.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="sr-only">Active filters:</span>
          {chips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => navigate(chip.clear)}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-card pr-2 pl-3 text-sm transition-colors hover:border-destructive/40 hover:bg-destructive/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {chip.label}
              <X className="size-3.5 text-muted-foreground" aria-hidden />
              <span className="sr-only">(remove)</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => navigate(CLEAR_ALL)}
            className="ml-1 rounded-md px-1 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}

const CLEAR_ALL: Partial<ExploreParams> = {
  q: undefined,
  category: undefined,
  minPrice: undefined,
  maxPrice: undefined,
  rating: undefined,
  fileType: undefined,
};

function activeChips(params: ExploreParams, categories: Category[]) {
  const chips: { label: string; clear: Partial<ExploreParams> }[] = [];
  if (params.q) chips.push({ label: `“${params.q}”`, clear: { q: undefined } });
  if (params.category) {
    const name = categories.find((c) => c.slug === params.category)?.name ?? params.category;
    chips.push({ label: name, clear: { category: undefined } });
  }
  if (params.minPrice !== undefined || params.maxPrice !== undefined) {
    const label =
      params.minPrice !== undefined && params.maxPrice !== undefined
        ? `৳${params.minPrice}–৳${params.maxPrice}`
        : params.minPrice !== undefined
          ? `From ৳${params.minPrice}`
          : `Up to ৳${params.maxPrice}`;
    chips.push({ label, clear: { minPrice: undefined, maxPrice: undefined } });
  }
  if (params.rating) chips.push({ label: `${params.rating}★ & up`, clear: { rating: undefined } });
  if (params.fileType) chips.push({ label: `.${params.fileType.toLowerCase()}`, clear: { fileType: undefined } });
  return chips;
}

function SearchBox() {
  const { params, navigate } = useExplore();
  const [value, setValue] = useState(params.q ?? "");

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        navigate({ q: value.trim() || undefined });
      }}
      className="flex flex-1 items-center gap-2 rounded-lg border border-input bg-card pr-1 pl-3 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50"
    >
      <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <label htmlFor="explore-search" className="sr-only">
        Search products
      </label>
      <input
        id="explore-search"
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Search by name, tag, creator or software…"
        maxLength={100}
        className="h-10 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
      />
      <Button type="submit" size="sm" className="h-8 px-3">
        Search
      </Button>
    </form>
  );
}

function MobileFilters({ categories, count, total }: { categories: Category[]; count: number; total: number | null }) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" className="h-11 px-4 lg:hidden">
          <SlidersHorizontal aria-hidden /> Filters
          {count > 0 && (
            <span className="grid size-5 place-items-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
              {count}
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-[88vw] max-w-sm overflow-y-auto">
        <SheetHeader className="border-b">
          <SheetTitle>Filters</SheetTitle>
        </SheetHeader>
        <div className="px-4 pb-4">
          <FilterPanel categories={categories} idPrefix="sheet" />
        </div>
        <div className="sticky bottom-0 mt-auto border-t bg-background p-4">
          <Button className="h-11 w-full" onClick={() => setOpen(false)}>
            {total === null ? "Show results" : `Show ${total} result${total === 1 ? "" : "s"}`}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
