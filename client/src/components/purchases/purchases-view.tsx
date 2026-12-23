"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Download, FileArchive, PackageOpen, RefreshCw, ShoppingBag, Sparkles, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DownloadButton } from "@/components/purchases/download-button";
import { OrderStatusBadge, PaymentBadge } from "@/components/purchases/status-badge";
import {
  getLibrary,
  getPurchases,
  type LibraryItem,
  type OrderStatus,
  type PageMeta,
  type PurchaseRow,
} from "@/lib/client-api";
import { formatBytes, formatDate, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface PurchasesQuery {
  view: "orders" | "downloads";
  status?: OrderStatus;
  page: number;
}

const BASE = "/dashboard/buyer/purchases";

function hrefFor(query: Partial<PurchasesQuery>): string {
  const search = new URLSearchParams();
  if (query.view === "downloads") search.set("view", "downloads");
  if (query.status) search.set("status", query.status);
  if (query.page && query.page > 1) search.set("page", String(query.page));
  const text = search.toString();
  return text ? `${BASE}?${text}` : BASE;
}

const FILTERS: { label: string; status?: OrderStatus }[] = [
  { label: "All" },
  { label: "Paid", status: "paid" },
  { label: "Pending", status: "pending" },
  { label: "Failed", status: "failed" },
  { label: "Cancelled", status: "cancelled" },
];

/** Short, readable order number; the full id is on the details page. */
export const orderNumber = (id: string) => `#${id.slice(-8).toUpperCase()}`;

type Load<T> = { state: "loading" } | { state: "error"; message: string } | { state: "ready"; items: T[]; meta: PageMeta };

/** My Purchases: the orders table and the downloads library. */
export function PurchasesView({ query }: { query: PurchasesQuery }) {
  return (
    <div className="space-y-6">
      <nav aria-label="Purchases sections" className="inline-flex rounded-xl border bg-card p-1">
        <TabLink href={hrefFor({ view: "orders" })} active={query.view === "orders"} icon={ShoppingBag}>
          Orders
        </TabLink>
        <TabLink href={hrefFor({ view: "downloads" })} active={query.view === "downloads"} icon={Download}>
          Downloads
        </TabLink>
      </nav>

      {query.view === "orders" ? <OrdersSection query={query} /> : <DownloadsSection page={query.page} />}
    </div>
  );
}

function TabLink({ href, active, icon: Icon, children }: { href: string; active: boolean; icon: React.ElementType; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors",
        active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground"
      )}
    >
      <Icon className="size-4" aria-hidden />
      {children}
    </Link>
  );
}

/* ---------- Orders ---------- */

function OrdersSection({ query }: { query: PurchasesQuery }) {
  const [load, setLoad] = useState<Load<PurchaseRow>>({ state: "loading" });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stopped = false;
    void getPurchases(query.page, query.status).then((result) => {
      if (stopped) return;
      if (result.ok && result.meta) setLoad({ state: "ready", items: result.data.items, meta: result.meta });
      else setLoad({ state: "error", message: result.ok ? "Something went wrong." : result.message });
    });
    return () => {
      stopped = true;
    };
  }, [query.page, query.status, round]);

  return (
    <section aria-labelledby="orders-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="orders-heading" className="font-sans text-lg font-semibold tracking-normal">
          Order history
          {load.state === "ready" && <span className="ml-2 text-sm font-normal text-muted-foreground">{load.meta.total} total</span>}
        </h2>
        <nav aria-label="Filter by status" className="flex flex-wrap gap-1.5">
          {FILTERS.map((filter) => {
            const active = filter.status === query.status;
            return (
              <Link
                key={filter.label}
                href={hrefFor({ view: "orders", status: filter.status })}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full border px-3 py-1 text-sm transition-colors",
                  active ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/40 hover:text-primary"
                )}
              >
                {filter.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {load.state === "loading" && <TableSkeleton />}
      {load.state === "error" && <ErrorCard message={load.message} onRetry={() => setRound((value) => value + 1)} />}
      {load.state === "ready" &&
        (load.items.length === 0 ? (
          query.status || query.page > 1 ? (
            <EmptyCard icon={PackageOpen} title={query.page > 1 ? "No orders on this page" : `No ${query.status} orders`}>
              <Button asChild variant="outline">
                <Link href={hrefFor({ view: "orders" })}>Show all orders</Link>
              </Button>
            </EmptyCard>
          ) : (
            <EmptyCard icon={ShoppingBag} title="No purchases yet" text="Products you buy will show up here with their payment details.">
              <Button asChild>
                <Link href="/explore">Explore products</Link>
              </Button>
            </EmptyCard>
          )
        ) : (
          <>
            <OrdersTable rows={load.items} />
            <OrdersList rows={load.items} />
            <Pager meta={load.meta} hrefFor={(page) => hrefFor({ view: "orders", status: query.status, page })} />
          </>
        ))}
    </section>
  );
}

function productsLabel(row: PurchaseRow) {
  const [first, ...rest] = row.products;
  return (
    <>
      <span className="line-clamp-1">{first?.title}</span>
      {rest.length > 0 && <span className="text-xs text-muted-foreground">+{rest.length} more</span>}
    </>
  );
}

/** Desktop and tablet: the table the brief asks for. */
function OrdersTable({ rows }: { rows: PurchaseRow[] }) {
  return (
    <div className="hidden overflow-x-auto rounded-2xl border bg-card md:block">
      <table className="w-full text-sm">
        <caption className="sr-only">Your orders</caption>
        <thead className="border-b bg-muted/50 text-left text-xs tracking-wide text-muted-foreground uppercase">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Order ID</th>
            <th scope="col" className="px-4 py-3 font-medium">Purchase date</th>
            <th scope="col" className="px-4 py-3 font-medium">Products</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Total</th>
            <th scope="col" className="px-4 py-3 font-medium">Payment</th>
            <th scope="col" className="px-4 py-3 font-medium">Order status</th>
            <th scope="col" className="px-4 py-3">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row) => (
            <tr key={row.id} className="transition-colors hover:bg-muted/40">
              <td className="px-4 py-3.5 font-mono text-xs">{orderNumber(row.id)}</td>
              <td className="px-4 py-3.5 whitespace-nowrap">{formatDate(row.purchasedAt)}</td>
              <td className="max-w-64 px-4 py-3.5">
                <div className="flex flex-col">{productsLabel(row)}</div>
              </td>
              <td className="px-4 py-3.5 text-right font-medium tabular-nums">{formatPrice(row.total)}</td>
              <td className="px-4 py-3.5">
                <PaymentBadge status={row.paymentStatus} />
              </td>
              <td className="px-4 py-3.5">
                <OrderStatusBadge status={row.orderStatus} />
              </td>
              <td className="px-4 py-3.5 text-right">
                <Button asChild variant="ghost" size="sm">
                  <Link href={`${BASE}/${row.id}`} aria-label={`View order ${orderNumber(row.id)}`}>
                    View <ChevronRight aria-hidden />
                  </Link>
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Phones: one card per order. */
function OrdersList({ rows }: { rows: PurchaseRow[] }) {
  return (
    <ul className="space-y-3 md:hidden">
      {rows.map((row) => (
        <li key={row.id}>
          <Link href={`${BASE}/${row.id}`} className="block rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono text-xs text-muted-foreground">{orderNumber(row.id)}</p>
                <div className="mt-1 flex flex-col font-medium">{productsLabel(row)}</div>
              </div>
              <p className="font-semibold tabular-nums">{formatPrice(row.total)}</p>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <PaymentBadge status={row.paymentStatus} />
              <OrderStatusBadge status={row.orderStatus} />
              <span className="ml-auto text-xs text-muted-foreground">{formatDate(row.purchasedAt)}</span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/* ---------- Downloads ---------- */

function DownloadsSection({ page }: { page: number }) {
  const [load, setLoad] = useState<Load<LibraryItem>>({ state: "loading" });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stopped = false;
    void getLibrary(page).then((result) => {
      if (stopped) return;
      if (result.ok && result.meta) setLoad({ state: "ready", items: result.data.items, meta: result.meta });
      else setLoad({ state: "error", message: result.ok ? "Something went wrong." : result.message });
    });
    return () => {
      stopped = true;
    };
  }, [page, round]);

  /** Shows the new download right away instead of reloading the list. */
  const markDownloaded = (productId: string) =>
    setLoad((current) =>
      current.state !== "ready"
        ? current
        : {
            ...current,
            items: current.items.map((item) =>
              item.productId === productId
                ? { ...item, downloadCount: item.downloadCount + 1, lastDownloadedAt: new Date().toISOString() }
                : item
            ),
          }
    );

  return (
    <section aria-labelledby="downloads-heading" className="space-y-4">
      <div>
        <h2 id="downloads-heading" className="font-sans text-lg font-semibold tracking-normal">
          Your files
          {load.state === "ready" && <span className="ml-2 text-sm font-normal text-muted-foreground">{load.meta.total} products</span>}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">Every download uses a private link that expires after 5 minutes. Download again any time.</p>
      </div>

      {load.state === "loading" && <CardsSkeleton />}
      {load.state === "error" && <ErrorCard message={load.message} onRetry={() => setRound((value) => value + 1)} />}
      {load.state === "ready" &&
        (load.items.length === 0 ? (
          <EmptyCard icon={FileArchive} title="Nothing to download yet" text="Once a payment goes through, your files appear here.">
            <Button asChild>
              <Link href="/explore">Explore products</Link>
            </Button>
          </EmptyCard>
        ) : (
          <>
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {load.items.map((item) => (
                <LibraryCard key={item.productId} item={item} onDownloaded={() => markDownloaded(item.productId)} />
              ))}
            </ul>
            <Pager meta={load.meta} hrefFor={(next) => hrefFor({ view: "downloads", page: next })} />
          </>
        ))}
    </section>
  );
}

function LibraryCard({ item, onDownloaded }: { item: LibraryItem; onDownloaded: () => void }) {
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border bg-card">
      <div className="relative aspect-[16/10] bg-muted">
        <Image src={item.thumbnail} alt="" fill sizes="(min-width: 1280px) 30vw, (min-width: 640px) 45vw, 100vw" className="object-cover" />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {item.updatedSincePurchase && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium text-primary-foreground">
              <Sparkles className="size-3.5" aria-hidden /> Updated {formatDate(item.productUpdatedAt)}
            </span>
          )}
          {item.retired && (
            <span className="rounded-full bg-background/90 px-2.5 py-0.5 text-xs font-medium">No longer on sale</span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs text-muted-foreground">
          {item.category.name} · .{item.fileType.toLowerCase()} · {formatBytes(item.fileSize)}
        </p>
        <h3 className="mt-1 font-sans text-base font-semibold tracking-normal">
          {item.retired ? (
            item.name
          ) : (
            <Link href={`/products/${item.slug}`} className="hover:text-primary hover:underline">
              {item.name}
            </Link>
          )}
        </h3>
        <p className="text-sm text-muted-foreground">by {item.seller.name}</p>

        <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <div>
            <dt className="text-muted-foreground">Bought</dt>
            <dd className="font-medium">
              {formatDate(item.purchasedAt)} · {formatPrice(item.pricePaid)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Downloads</dt>
            <dd className="font-medium">
              {item.downloadCount === 0
                ? "Not downloaded yet"
                : `${item.downloadCount} · last ${formatDate(item.lastDownloadedAt!)}`}
            </dd>
          </div>
        </dl>

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
          <DownloadButton productId={item.productId} name={item.name} onDownloaded={onDownloaded} className="flex-1" />
          {!item.reviewed && !item.retired ? (
            <Button asChild variant="outline">
              <Link href={`/products/${item.slug}#reviews`}>
                <Star aria-hidden /> Review
              </Link>
            </Button>
          ) : (
            <Button asChild variant="outline">
              <Link href={`${BASE}/${item.orderId}`}>Order</Link>
            </Button>
          )}
        </div>
      </div>
    </li>
  );
}

/* ---------- Shared pieces ---------- */

export function Pager({ meta, hrefFor }: { meta: PageMeta; hrefFor: (page: number) => string }) {
  if (meta.totalPages <= 1) return null;
  const { page, totalPages } = meta;
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-3 pt-2">
      <p className="text-sm text-muted-foreground">
        Page {page} of {totalPages}
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Button asChild variant="outline" size="sm">
            <Link href={hrefFor(page - 1)}>
              <ChevronLeft aria-hidden /> Previous
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled>
            <ChevronLeft aria-hidden /> Previous
          </Button>
        )}
        {page < totalPages ? (
          <Button asChild variant="outline" size="sm">
            <Link href={hrefFor(page + 1)}>
              Next <ChevronRight aria-hidden />
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled>
            Next <ChevronRight aria-hidden />
          </Button>
        )}
      </div>
    </nav>
  );
}

export function EmptyCard({ icon: Icon, title, text, children }: { icon: React.ElementType; title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
      <span className="grid size-12 place-items-center rounded-xl bg-accent text-primary">
        <Icon className="size-6" aria-hidden />
      </span>
      <h3 className="mt-4 font-sans text-lg font-semibold tracking-normal">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{text}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}

export function ErrorCard({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded-2xl border bg-card px-6 py-12 text-center">
      <AlertTriangle className="size-8 text-warning" aria-hidden />
      <p className="mt-3 font-medium">We couldn&apos;t load this</p>
      <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      <Button variant="outline" className="mt-5" onClick={onRetry}>
        <RefreshCw aria-hidden /> Try again
      </Button>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="space-y-2 rounded-2xl border bg-card p-4" aria-busy="true" aria-label="Loading orders">
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </div>
  );
}

function CardsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading downloads">
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-80 rounded-2xl" />
      ))}
    </div>
  );
}
