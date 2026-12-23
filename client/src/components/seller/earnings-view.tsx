"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Info, Landmark, Percent, Wallet } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErrorCard } from "@/components/purchases/purchases-view";
import { MonthlyChart, Panel, StatCard, axisDollars } from "@/components/seller/parts";
import { formatPrice } from "@/lib/format";
import { getEarnings, monthLabel, type SellerEarnings } from "@/lib/seller-api";

type Load = { state: "loading" } | { state: "ready"; data: SellerEarnings } | { state: "error"; message: string };

/** Earnings (brief): gross, 10% platform commission, 90% net, and history from verified paid orders. */
export function EarningsView() {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stopped = false;
    void getEarnings().then((result) => {
      if (stopped) return;
      setLoad(result.ok ? { state: "ready", data: result.data } : { state: "error", message: result.message });
    });
    return () => {
      stopped = true;
    };
  }, [round]);

  if (load.state === "loading") return <EarningsSkeleton />;
  if (load.state === "error") return <ErrorCard message={load.message} onRetry={() => setRound((n) => n + 1)} />;

  const { totals, thisMonth, monthly, history, commissionRate } = load.data;
  const rate = Math.round(commissionRate * 100);

  return (
    <div className="space-y-6 sm:space-y-8">
      <dl className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          icon={Landmark}
          label="Gross sales"
          value={formatPrice(totals.gross)}
          hint={`${totals.sales} ${totals.sales === 1 ? "sale" : "sales"}`}
        />
        <StatCard icon={Percent} label={`Platform commission (${rate}%)`} value={formatPrice(totals.commission)} tone="warning" />
        <StatCard icon={Wallet} label={`Net earnings (${100 - rate}%)`} value={formatPrice(totals.net)} tone="success" />
        <StatCard
          icon={CalendarDays}
          label="This month"
          value={formatPrice(thisMonth.net)}
          hint={`${thisMonth.sales} ${thisMonth.sales === 1 ? "sale" : "sales"} · ${formatPrice(thisMonth.gross)} gross`}
        />
      </dl>

      <Panel id="earnings-chart" title="Net earnings by month" description="Your share after commission, last 12 months">
        <MonthlyChart
          data={monthly}
          value={(m) => m.earnings.amount}
          label="Net earnings"
          format={(v) => formatPrice({ amount: v, currency: "USD" })}
          axisFormat={axisDollars}
        />
      </Panel>

      <Panel id="earnings-history" title="Earnings history" description="Every month with verified paid orders">
        {history.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-muted-foreground">
            No paid sales yet. Your monthly earnings will be listed here.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-5 sm:pl-6">Month</TableHead>
                <TableHead className="text-right">Sales</TableHead>
                <TableHead className="text-right">Gross</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Commission</TableHead>
                <TableHead className="pr-5 text-right sm:pr-6">Net</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.map((month) => (
                <TableRow key={month.month}>
                  <TableCell className="pl-5 font-medium sm:pl-6">{monthLabel(month.month)}</TableCell>
                  <TableCell className="text-right tabular-nums">{month.sales}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatPrice(month.gross)}</TableCell>
                  <TableCell className="hidden text-right text-muted-foreground tabular-nums sm:table-cell">
                    − {formatPrice(month.commission)}
                  </TableCell>
                  <TableCell className="pr-5 text-right font-medium tabular-nums sm:pr-6">
                    {formatPrice(month.earnings)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow className="hover:bg-transparent">
                <TableCell className="pl-5 sm:pl-6">Total</TableCell>
                <TableCell className="text-right tabular-nums">{totals.sales}</TableCell>
                <TableCell className="text-right tabular-nums">{formatPrice(totals.gross)}</TableCell>
                <TableCell className="hidden text-right tabular-nums sm:table-cell">− {formatPrice(totals.commission)}</TableCell>
                <TableCell className="pr-5 text-right tabular-nums sm:pr-6">{formatPrice(totals.net)}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        )}
      </Panel>

      <p className="flex gap-2 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        Figures come from verified paid orders only. Commission is {rate}% of each sale, fixed when the buyer paid. Payouts are
        handled outside PixelMart.
      </p>
    </div>
  );
}

function EarningsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading earnings">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-2xl" />
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}
