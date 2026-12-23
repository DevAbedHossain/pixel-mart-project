"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  DollarSign,
  Package,
  PackagePlus,
  ShoppingBag,
  Star,
  Trophy,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorCard } from "@/components/purchases/purchases-view";
import { MonthlyChart, Panel, ProductStatusBadge, StatCard, axisDollars } from "@/components/seller/parts";
import { authClient } from "@/lib/auth-client";
import { formatPrice } from "@/lib/format";
import { getSellerOverview, type SellerOverview as Overview } from "@/lib/seller-api";

type Load = { state: "loading" } | { state: "ready"; data: Overview } | { state: "error"; message: string };

/** Seller Dashboard Overview (brief): product counts, sales, earnings, rating, monthly charts, best sellers. */
export function SellerOverview() {
  const { data: session } = authClient.useSession();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stopped = false;
    void getSellerOverview().then((result) => {
      if (stopped) return;
      setLoad(result.ok ? { state: "ready", data: result.data } : { state: "error", message: result.message });
    });
    return () => {
      stopped = true;
    };
  }, [round]);

  const firstName = session?.user.name.split(" ")[0];

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-sans text-xl font-semibold tracking-normal sm:text-2xl">
            {firstName ? `Welcome back, ${firstName}` : "Welcome back"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">How your products are doing, from your own paid orders.</p>
        </div>
        <Button asChild className="self-start sm:self-auto">
          <Link href="/dashboard/seller/products/add">
            <PackagePlus aria-hidden /> Add product
          </Link>
        </Button>
      </div>

      {load.state === "loading" && <OverviewSkeleton />}
      {load.state === "error" && <ErrorCard message={load.message} onRetry={() => setRound((n) => n + 1)} />}
      {load.state === "ready" && <Ready data={load.data} />}
    </div>
  );
}

function Ready({ data }: { data: Overview }) {
  const { products, sales, rating, monthly, bestSellers } = data;

  return (
    <>
      <section aria-labelledby="products-stats" className="space-y-3">
        <h2 id="products-stats" className="font-sans text-sm font-medium tracking-normal text-muted-foreground">
          Products
        </h2>
        <dl className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard icon={Package} label="Total products" value={String(products.total)} />
          <StatCard icon={CheckCircle2} label="Approved" value={String(products.approved)} tone="success" />
          <StatCard icon={Clock} label="Pending review" value={String(products.pending)} tone="warning" />
          <StatCard icon={XCircle} label="Rejected" value={String(products.rejected)} tone="danger" />
        </dl>
      </section>

      <section aria-labelledby="sales-stats" className="space-y-3">
        <h2 id="sales-stats" className="font-sans text-sm font-medium tracking-normal text-muted-foreground">
          Sales
        </h2>
        <dl className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          <StatCard
            icon={ShoppingBag}
            label="Total sales"
            value={String(sales.count)}
            hint={`${formatPrice(sales.gross)} gross`}
          />
          <StatCard
            icon={DollarSign}
            label="Estimated earnings"
            value={formatPrice(sales.earnings)}
            hint={`After ${formatPrice(sales.commission)} commission`}
          />
          <StatCard
            icon={Star}
            label="Average rating"
            value={rating.count ? `${rating.average.toFixed(1)} / 5` : "–"}
            hint={rating.count ? `${rating.count} ${rating.count === 1 ? "review" : "reviews"}` : "No reviews yet"}
          />
        </dl>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel id="monthly-sales" title="Monthly sales" description="Products sold per month, last 12 months">
          <MonthlyChart data={monthly} value={(m) => m.sales} label="Sales" format={(v) => String(v)} />
        </Panel>
        <Panel id="monthly-earnings" title="Monthly earnings" description="Your 90% share per month, last 12 months">
          <MonthlyChart
            data={monthly}
            value={(m) => m.earnings.amount}
            label="Earnings"
            format={(v) => formatPrice({ amount: v, currency: "USD" })}
            axisFormat={axisDollars}
          />
        </Panel>
      </div>

      <Panel
        id="best-sellers"
        title="Best-selling products"
        description="Ranked by paid sales"
        action={
          <Link
            href="/dashboard/seller/sales"
            className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            All sales <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        }
      >
        {bestSellers.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <span className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
              <Trophy className="size-5" aria-hidden />
            </span>
            <p className="mt-3 text-sm text-muted-foreground">Your best sellers will show up here after your first sale.</p>
          </div>
        ) : (
          <ol className="divide-y">
            {bestSellers.map((product, index) => (
              <li key={product.productId} className="flex items-center gap-3 px-5 py-3.5 sm:gap-4 sm:px-6">
                <span className="w-5 shrink-0 text-center font-heading text-lg font-semibold text-muted-foreground tabular-nums">
                  {index + 1}
                </span>
                <span className="relative hidden aspect-[4/3] w-14 shrink-0 overflow-hidden rounded-md bg-muted sm:block">
                  {product.thumbnail && <Image src={product.thumbnail} alt="" fill sizes="56px" className="object-cover" />}
                </span>
                <div className="min-w-0 flex-1">
                  {product.slug ? (
                    <Link
                      href={`/products/${product.slug}`}
                      className="line-clamp-2 text-sm font-medium hover:underline sm:truncate"
                    >
                      {product.name}
                    </Link>
                  ) : (
                    <p className="line-clamp-2 text-sm font-medium sm:truncate">{product.name}</p>
                  )}
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    {product.status === "deleted" ? (
                      <span>Deleted</span>
                    ) : product.status !== "approved" ? (
                      <ProductStatusBadge status={product.status} />
                    ) : null}
                    {product.rating.count > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Star className="size-3 fill-warm text-warm" aria-hidden />
                        {product.rating.average.toFixed(1)}
                      </span>
                    )}
                    <span>{formatPrice(product.gross)} gross</span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold tabular-nums">{product.sales} sold</p>
                  <p className="text-xs text-muted-foreground tabular-nums">{formatPrice(product.earnings)} earned</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading overview">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  );
}
