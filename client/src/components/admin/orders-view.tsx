"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ClipboardList, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FilterTabs, ListSkeleton, ResultsLine, SearchBox, UserAvatar } from "@/components/admin/list-parts";
import { AdminOrderBadge } from "@/components/admin/order-badges";
import { EmptyCard, ErrorCard, orderNumber, Pager } from "@/components/purchases/purchases-view";
import { getAdminOrders, type AdminOrderRow, type AdminOrdersData, type AdminOrdersQuery, type AdminOrderStatus } from "@/lib/admin-api";
import type { PageMeta } from "@/lib/client-api";
import { formatDate, formatDateTime, formatPrice } from "@/lib/format";

type Load = { state: "loading" } | { state: "ready"; data: AdminOrdersData; meta: PageMeta } | { state: "error"; message: string };

export const ORDERS_BASE = "/dashboard/admin/orders";

function hrefFor(query: AdminOrdersQuery): string {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.search) params.set("search", query.search);
  if (query.page > 1) params.set("page", String(query.page));
  const text = params.toString();
  return text ? `${ORDERS_BASE}?${text}` : ORDERS_BASE;
}

const TABS: { label: string; status?: AdminOrderStatus }[] = [
  { label: "All" },
  { label: "Paid", status: "paid" },
  { label: "Awaiting payment", status: "pending" },
  { label: "Failed", status: "failed" },
  { label: "Cancelled", status: "cancelled" },
];

/** Order Management (brief): all orders, search by order ID or buyer email, filter by status, view details. */
export function OrdersView({ query }: { query: AdminOrdersQuery }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stopped = false;
    void getAdminOrders(query).then((result) => {
      if (stopped) return;
      if (result.ok) {
        setLoad({ state: "ready", data: result.data, meta: result.meta ?? { total: 0, page: 1, totalPages: 0, pageSize: 10 } });
      } else setLoad({ state: "error", message: result.message });
    });
    return () => {
      stopped = true;
    };
  }, [query, round]);

  const counts = load.state === "ready" ? load.data.counts : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <FilterTabs
          label="Filter orders"
          tabs={TABS.map((tab) => ({
            label: tab.label,
            href: hrefFor({ search: query.search, status: tab.status, page: 1 }),
            active: query.status === tab.status,
            count: counts?.[tab.status ?? "all"],
          }))}
        />
        <SearchBox
          id="order-search"
          label="Search orders by order ID or buyer email"
          placeholder="Order ID or buyer email"
          value={query.search}
          hrefFor={(search) => hrefFor({ ...query, search, page: 1 })}
        />
      </div>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="mt-px size-3.5 shrink-0 text-success" aria-hidden />
        Orders become paid only when SSLCommerz confirms the payment. Statuses can&apos;t be changed by hand.
      </p>

      {load.state === "ready" && query.search && (
        <ResultsLine total={load.meta.total} noun={["order", "orders"]} search={query.search} clearHref={hrefFor({ status: query.status, page: 1 })} />
      )}

      {load.state === "loading" && <ListSkeleton label="Loading orders" />}
      {load.state === "error" && <ErrorCard message={load.message} onRetry={() => setRound((n) => n + 1)} />}
      {load.state === "ready" &&
        (load.data.items.length === 0 ? (
          <EmptyCard
            icon={ClipboardList}
            title={query.search ? "No matching orders" : query.status ? "No orders with this status" : "No orders yet"}
            text={
              query.search
                ? "Search by the full order ID, the short order number (like #1A2B3C4D) or the buyer's email."
                : "Orders show here when buyers check out."
            }
          />
        ) : (
          <>
            {/* Desktop: table */}
            <div className="hidden overflow-hidden rounded-2xl border bg-card lg:block">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-5">Order</TableHead>
                    <TableHead>Buyer</TableHead>
                    <TableHead>Products</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="pr-5 text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {load.data.items.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="py-3 pl-5">
                        <Link href={`${ORDERS_BASE}/${order.id}`} className="font-mono text-sm font-medium hover:underline">
                          {orderNumber(order.id)}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Buyer order={order} />
                      </TableCell>
                      <TableCell className="max-w-64">
                        <Products order={order} />
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{formatPrice(order.total)}</TableCell>
                      <TableCell>
                        <AdminOrderBadge status={order.status} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground" title={formatDateTime(order.createdAt)}>
                        {formatDate(order.createdAt)}
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        <Button asChild size="sm" variant="outline">
                          <Link href={`${ORDERS_BASE}/${order.id}`} aria-label={`View order ${orderNumber(order.id)}`}>
                            View
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Phone and tablet: cards */}
            <ul className="space-y-3 lg:hidden">
              {load.data.items.map((order) => (
                <li key={order.id}>
                  <Link href={`${ORDERS_BASE}/${order.id}`} className="block rounded-2xl border bg-card p-4 transition-colors hover:bg-muted/40">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-sm font-medium">{orderNumber(order.id)}</span>
                      <span className="font-medium tabular-nums">{formatPrice(order.total)}</span>
                    </div>
                    <div className="mt-2">
                      <Products order={order} />
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                      <AdminOrderBadge status={order.status} />
                      <span className="truncate text-muted-foreground">
                        {order.buyer.email ?? order.buyer.name} · {formatDate(order.createdAt)}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>

            <Pager meta={load.meta} hrefFor={(page) => hrefFor({ ...query, page })} />
          </>
        ))}
    </div>
  );
}

function Buyer({ order }: { order: AdminOrderRow }) {
  return (
    <div className="flex items-center gap-3">
      <UserAvatar user={order.buyer} />
      <div className="min-w-0">
        <p className="max-w-44 truncate font-medium">{order.buyer.name}</p>
        <p className="max-w-44 truncate text-xs text-muted-foreground">{order.buyer.email ?? "No longer registered"}</p>
      </div>
    </div>
  );
}

function Products({ order }: { order: AdminOrderRow }) {
  const [first, ...rest] = order.items;
  return (
    <p className="truncate text-sm" title={order.items.map((item) => item.title).join(", ")}>
      {first?.title}
      {rest.length > 0 && <span className="text-muted-foreground"> +{rest.length} more</span>}
    </p>
  );
}
