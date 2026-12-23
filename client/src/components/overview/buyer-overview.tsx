"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, ChevronRight, Compass, Download, FolderDown, MessageSquareText, ReceiptText, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DownloadButton } from "@/components/purchases/download-button";
import { ErrorCard, orderNumber } from "@/components/purchases/purchases-view";
import { OrderStatusBadge } from "@/components/purchases/status-badge";
import { authClient } from "@/lib/auth-client";
import { getBuyerSummary, type BuyerSummary } from "@/lib/client-api";
import { formatDate, formatPrice, timeAgo } from "@/lib/format";

type Load = { state: "loading" } | { state: "ready"; data: BuyerSummary } | { state: "error"; message: string };

const PURCHASES = "/dashboard/buyer/purchases";

/** Buyer Dashboard Overview (brief): stats, recent purchases and recently accessed downloads. */
export function BuyerOverview() {
  const { data: session } = authClient.useSession();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stopped = false;
    void getBuyerSummary().then((result) => {
      if (stopped) return;
      if (result.ok) setLoad({ state: "ready", data: result.data });
      else setLoad({ state: "error", message: result.message });
    });
    return () => {
      stopped = true;
    };
  }, [round]);

  const reload = () => setRound((value) => value + 1);
  const firstName = session?.user.name.split(" ")[0];

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-sans text-xl font-semibold tracking-normal sm:text-2xl">
            {firstName ? `Welcome back, ${firstName}` : "Welcome back"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">Here&apos;s what&apos;s happening with your purchases.</p>
        </div>
        <Button asChild variant="outline" className="self-start sm:self-auto">
          <Link href="/products">
            <Compass aria-hidden /> Browse products
          </Link>
        </Button>
      </div>

      {load.state === "loading" && <OverviewSkeleton />}
      {load.state === "error" && <ErrorCard message={load.message} onRetry={reload} />}
      {load.state === "ready" && <Ready data={load.data} onDownloaded={reload} />}
    </div>
  );
}

function Ready({ data, onDownloaded }: { data: BuyerSummary; onDownloaded: () => void }) {
  const { stats, recentPurchases, recentDownloads } = data;

  return (
    <>
      <dl className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat icon={ReceiptText} label="Total purchases" value={String(stats.totalPurchases)} href={PURCHASES} />
        <Stat icon={Wallet} label="Total spent" value={formatPrice(stats.totalSpent)} href={`${PURCHASES}?status=paid`} />
        <Stat icon={FolderDown} label="Downloadable items" value={String(stats.downloadableProducts)} href={`${PURCHASES}?view=downloads`} />
        <Stat icon={MessageSquareText} label="Reviews written" value={String(stats.totalReviews)} href="/dashboard/buyer/reviews" />
      </dl>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <Panel id="recent-purchases" title="Recent purchases" href={PURCHASES} linkLabel="All orders">
          {recentPurchases.length === 0 ? (
            <Empty
              icon={ReceiptText}
              text="You haven't bought anything yet."
              action={
                <Button asChild size="sm" className="mt-4">
                  <Link href="/products">Find your first product</Link>
                </Button>
              }
            />
          ) : (
            <ul className="divide-y">
              {recentPurchases.map((order) => (
                <li key={order.id}>
                  <Link
                    href={`${PURCHASES}/${order.id}`}
                    className="group flex items-center gap-3 px-5 py-4 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none sm:px-6"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-medium sm:truncate">
                        {order.products[0]?.title}
                        {order.products.length > 1 && (
                          <span className="text-muted-foreground"> + {order.products.length - 1} more</span>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        <span className="font-mono">{orderNumber(order.id)}</span> · {formatDate(order.purchasedAt)}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="text-sm font-semibold tabular-nums">{formatPrice(order.total)}</span>
                      <OrderStatusBadge status={order.orderStatus} />
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel id="recent-downloads" title="Recently downloaded" href={`${PURCHASES}?view=downloads`} linkLabel="All downloads">
          {recentDownloads.length === 0 ? (
            <Empty
              icon={Download}
              text={
                stats.downloadableProducts > 0
                  ? "Files you download will show up here."
                  : "Buy a product to download its files here."
              }
              action={
                stats.downloadableProducts > 0 && (
                  <Button asChild size="sm" variant="outline" className="mt-4">
                    <Link href={`${PURCHASES}?view=downloads`}>Go to your downloads</Link>
                  </Button>
                )
              }
            />
          ) : (
            <ul className="divide-y">
              {recentDownloads.map((item) => (
                <li key={`${item.orderId}:${item.productId}`} className="flex items-center gap-3 px-5 py-4 sm:px-6">
                  <Link
                    href={`/products/${item.slug}`}
                    className="relative aspect-[4/3] w-16 shrink-0 overflow-hidden rounded-md bg-muted"
                    tabIndex={-1}
                    aria-hidden
                  >
                    <Image src={item.thumbnail} alt="" fill sizes="64px" className="object-cover" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link href={`/products/${item.slug}`} className="line-clamp-2 text-sm font-medium hover:underline sm:block sm:truncate">
                      {item.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      <time dateTime={item.lastDownloadedAt} title={formatDate(item.lastDownloadedAt)}>
                        {timeAgo(item.lastDownloadedAt)}
                      </time>{" "}
                      · {item.downloadCount} {item.downloadCount === 1 ? "download" : "downloads"}
                    </p>
                  </div>
                  <DownloadButton
                    productId={item.productId}
                    name={item.name}
                    size="sm"
                    variant="outline"
                    onDownloaded={onDownloaded}
                  />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}

/* ---------- Pieces ---------- */

function Stat({ icon: Icon, label, value, href }: { icon: React.ElementType; label: string; value: string; href: string }) {
  return (
    <Link
      href={href}
      className="flex flex-col gap-3 rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-ring sm:p-5"
    >
      <span className="hidden size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary sm:grid">
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <dt className="text-xs leading-snug text-muted-foreground sm:text-sm">{label}</dt>
        <dd className="mt-1 font-heading text-xl font-semibold tabular-nums sm:text-2xl">{value}</dd>
      </div>
    </Link>
  );
}

function Panel({
  id,
  title,
  href,
  linkLabel,
  children,
}: {
  id: string;
  title: string;
  href: string;
  linkLabel: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="overflow-hidden rounded-2xl border bg-card">
      <div className="flex items-center justify-between gap-4 border-b px-5 py-4 sm:px-6">
        <h2 id={id} className="font-sans text-base font-semibold tracking-normal">
          {title}
        </h2>
        <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          {linkLabel} <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
      {children}
    </section>
  );
}

function Empty({ icon: Icon, text, action }: { icon: React.ElementType; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="mt-3 text-sm text-muted-foreground">{text}</p>
      {action}
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading overview">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  );
}
