"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Archive, CheckCircle2, Clock, XCircle } from "lucide-react";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { monthLabel, type ProductStatus } from "@/lib/seller-api";
import { cn } from "@/lib/utils";

/* ---------- Product status ---------- */

const STATUS: Record<ProductStatus, { label: string; icon: React.ElementType; className: string }> = {
  approved: {
    label: "Approved",
    icon: CheckCircle2,
    className: "bg-success/12 text-success",
  },
  pending: {
    label: "Pending review",
    icon: Clock,
    className: "bg-warning/12 text-warning",
  },
  rejected: {
    label: "Rejected",
    icon: XCircle,
    className: "bg-destructive/10 text-destructive",
  },
  archived: {
    label: "Archived",
    icon: Archive,
    className: "bg-muted text-muted-foreground",
  },
};

export const STATUS_LABEL: Record<ProductStatus, string> = {
  approved: "Approved",
  pending: "Pending",
  rejected: "Rejected",
  archived: "Archived",
};

export function ProductStatusBadge({ status, className }: { status: ProductStatus; className?: string }) {
  const { label, icon: Icon, className: tone } = STATUS[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        tone,
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {label}
    </span>
  );
}

/* ---------- Cards ---------- */

export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = "primary",
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  hint?: string;
  tone?: "primary" | "success" | "warning" | "danger";
}) {
  const toneClass = {
    primary: "bg-accent text-primary",
    success: "bg-success/12 text-success",
    warning: "bg-warning/12 text-warning",
    danger: "bg-destructive/10 text-destructive",
  }[tone];

  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4 sm:p-5">
      <span className={cn("hidden size-10 place-items-center rounded-xl sm:grid", toneClass)}>
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <dt className="text-xs leading-snug text-muted-foreground sm:text-sm">{label}</dt>
        <dd className="mt-1 font-heading text-xl font-semibold tabular-nums sm:text-2xl">{value}</dd>
        {hint && <dd className="mt-0.5 text-xs text-muted-foreground">{hint}</dd>}
      </div>
    </div>
  );
}

export function Panel({
  title,
  description,
  action,
  children,
  className,
  id,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id: string;
}) {
  return (
    <section aria-labelledby={id} className={cn("overflow-hidden rounded-2xl border bg-card", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
        <div>
          <h2 id={id} className="font-sans text-base font-semibold tracking-normal">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/* ---------- Monthly chart ---------- */

/**
 * One measure per chart (sales count or money), never two y-axes. Single series,
 * so no legend: the panel title says what is plotted. Hover shows the exact value,
 * and the same numbers are available as a table.
 */
export function MonthlyChart<T extends { month: string }>({
  data,
  value,
  label,
  format,
  axisFormat = format,
  emptyText = "No sales in the last 12 months yet.",
}: {
  data: T[];
  value: (point: T) => number;
  emptyText?: string;
  label: string;
  format: (value: number) => string;
  axisFormat?: (value: number) => string;
}) {
  const rows = data.map((point) => ({
    month: point.month,
    short: monthLabel(point.month, true),
    value: value(point),
  }));
  const config = {
    value: { label, color: "var(--primary)" },
  } satisfies ChartConfig;
  const empty = rows.every((row) => row.value === 0);

  return (
    <div className="px-3 pt-4 pb-2 sm:px-5">
      {empty ? (
        <div className="grid h-56 place-items-center rounded-xl border border-dashed text-sm text-muted-foreground sm:h-64">
          {emptyText}
        </div>
      ) : (
        <ChartContainer config={config} className="aspect-auto h-56 w-full sm:h-64">
          <BarChart data={rows} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} accessibilityLayer>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="short" tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd" minTickGap={8} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={48}
              allowDecimals={false}
              tickFormatter={(tick: number) => axisFormat(tick)}
            />
            <ChartTooltip
              cursor={{ fill: "var(--muted)", opacity: 0.6 }}
              content={
                <ChartTooltipContent
                  labelFormatter={(_, payload) => {
                    const month = payload?.[0]?.payload?.month as string | undefined;
                    return month ? monthLabel(month) : "";
                  }}
                  formatter={(raw) => (
                    <span className="flex w-full items-center justify-between gap-4">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-medium tabular-nums">{format(Number(raw))}</span>
                    </span>
                  )}
                />
              }
            />
            <Bar dataKey="value" fill="var(--color-value)" radius={[4, 4, 0, 0]} maxBarSize={24} />
          </BarChart>
        </ChartContainer>
      )}

      <details className="group mt-2 px-2 pb-2 text-sm">
        <summary className="cursor-pointer text-muted-foreground select-none hover:text-foreground">View as table</summary>
        <table className="mt-2 w-full text-left">
          <caption className="sr-only">{label} by month</caption>
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th scope="col" className="py-1.5 font-medium">
                Month
              </th>
              <th scope="col" className="py-1.5 text-right font-medium">
                {label}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.month} className="border-b last:border-0">
                <td className="py-1.5">{monthLabel(row.month)}</td>
                <td className="py-1.5 text-right tabular-nums">{format(row.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

/** Whole dollars from cents, compact on the axis: $0, $50, $1.2K. */
export function axisDollars(cents: number): string {
  const dollars = cents / 100;
  if (dollars >= 1000) return `$${(dollars / 1000).toFixed(dollars >= 10_000 ? 0 : 1)}K`;
  return `$${Math.round(dollars)}`;
}
