"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useExplore } from "@/components/explore/explore-provider";
import type { Category } from "@/lib/api";
import { FILE_TYPES, RATINGS } from "@/lib/explore";
import { cn } from "@/lib/utils";

/** Category, price, rating and file type filters. Used in the desktop sidebar and the mobile sheet. */
export function FilterPanel({ categories, idPrefix }: { categories: Category[]; idPrefix: string }) {
  const { params, navigate } = useExplore();

  return (
    <div className="space-y-8">
      <FilterGroup title="Category">
        <RadioList
          name={`${idPrefix}-category`}
          value={params.category ?? ""}
          onChange={(value) => navigate({ category: value || undefined })}
          options={[{ value: "", label: "All categories" }, ...categories.map((c) => ({ value: c.slug, label: c.name }))]}
        />
      </FilterGroup>

      <FilterGroup title="Price ($)">
        {/* Keyed by the URL values, so the inputs reset when the filter is cleared elsewhere. */}
        <PriceForm key={`${params.minPrice}-${params.maxPrice}`} idPrefix={idPrefix} />
      </FilterGroup>

      <FilterGroup title="Rating">
        <RadioList
          name={`${idPrefix}-rating`}
          value={params.rating ? String(params.rating) : ""}
          onChange={(value) => navigate({ rating: value ? Number(value) : undefined })}
          options={[
            { value: "", label: "Any rating" },
            ...RATINGS.map((r) => ({
              value: String(r),
              label: (
                <span className="inline-flex items-center gap-1.5">
                  <Star className="size-3.5 fill-warm text-warm" aria-hidden />
                  {r} &amp; up
                </span>
              ),
            })),
          ]}
        />
      </FilterGroup>

      <FilterGroup title="File type">
        <Label htmlFor={`${idPrefix}-filetype`} className="sr-only">
          File type
        </Label>
        <select
          id={`${idPrefix}-filetype`}
          value={params.fileType ?? ""}
          onChange={(e) => navigate({ fileType: e.target.value || undefined })}
          className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <option value="">Any file type</option>
          {FILE_TYPES.map((type) => (
            <option key={type} value={type}>
              .{type.toLowerCase()}
            </option>
          ))}
        </select>
      </FilterGroup>
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-3 text-sm font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

function RadioList({
  name,
  value,
  onChange,
  options,
}: {
  name: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: React.ReactNode }[];
}) {
  return (
    <div className="space-y-0.5">
      {options.map((option) => {
        const checked = value === option.value;
        return (
          <label
            key={option.value || "all"}
            className={cn(
              "flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring",
              checked ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={checked}
              onChange={() => onChange(option.value)}
              className="size-4 accent-primary"
            />
            {option.label}
          </label>
        );
      })}
    </div>
  );
}

function PriceForm({ idPrefix }: { idPrefix: string }) {
  const { params, navigate } = useExplore();
  const [min, setMin] = useState(params.minPrice?.toString() ?? "");
  const [max, setMax] = useState(params.maxPrice?.toString() ?? "");
  const [error, setError] = useState<string | null>(null);

  function apply(event: React.FormEvent) {
    event.preventDefault();
    const minValue = min.trim() === "" ? undefined : Number(min);
    const maxValue = max.trim() === "" ? undefined : Number(max);
    if ([minValue, maxValue].some((v) => v !== undefined && (!Number.isFinite(v) || v < 0))) {
      setError("Enter prices of 0 or more.");
      return;
    }
    if (minValue !== undefined && maxValue !== undefined && minValue > maxValue) {
      setError("Min price can't be higher than max.");
      return;
    }
    setError(null);
    navigate({ minPrice: minValue, maxPrice: maxValue });
  }

  const errorId = `${idPrefix}-price-error`;
  return (
    <form onSubmit={apply} noValidate className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <Label htmlFor={`${idPrefix}-min`} className="sr-only">
            Minimum price in US dollars
          </Label>
          <Input
            id={`${idPrefix}-min`}
            type="number"
            inputMode="decimal"
            min={0}
            placeholder="Min"
            value={min}
            onChange={(e) => setMin(e.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            className="h-10 bg-card"
          />
        </div>
        <span className="text-muted-foreground" aria-hidden>
          –
        </span>
        <div className="flex-1">
          <Label htmlFor={`${idPrefix}-max`} className="sr-only">
            Maximum price in US dollars
          </Label>
          <Input
            id={`${idPrefix}-max`}
            type="number"
            inputMode="decimal"
            min={0}
            placeholder="Max"
            value={max}
            onChange={(e) => setMax(e.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            className="h-10 bg-card"
          />
        </div>
      </div>
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" variant="outline" className="h-9 w-full">
        Apply price
      </Button>
    </form>
  );
}
