"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CircleCheck,
  CircleDot,
  CreditCard,
  Download,
  FileX2,
  Info,
  ShoppingCart,
  UserRound,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Fact, UserAvatar } from "@/components/admin/list-parts";
import { AdminOrderBadge, PAYMENT_EVENT_LABEL, PaymentRecordBadge } from "@/components/admin/order-badges";
import { ORDERS_BASE } from "@/components/admin/orders-view";
import { EmptyCard, ErrorCard, orderNumber } from "@/components/purchases/purchases-view";
import { getAdminOrder, type AdminOrderDetails } from "@/lib/admin-api";
import { formatDate, formatDateTime, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

type Load = { state: "loading" } | { state: "ready"; order: AdminOrderDetails } | { state: "missing" } | { state: "error"; message: string };

const STATUS_NOTE: Record<AdminOrderDetails["status"], string> = {
  paid: "SSLCommerz confirmed this payment through its validation API. The buyer can download every item.",
  pending: "The buyer started checkout but SSLCommerz hasn't confirmed a payment. Nothing is unlocked until it does.",
  failed: "The payment didn't go through, so nothing was unlocked and no one was charged.",
  cancelled: "The buyer cancelled at the payment page, so nothing was unlocked.",
};

/** Order details for admins: buyer, items with sellers and earnings, the verified payment and the activity log. */
export function AdminOrderDetailsView({ id }: { id: string }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stopped = false;
    void getAdminOrder(id).then((result) => {
      if (stopped) return;
      if (result.ok) setLoad({ state: "ready", order: result.data });
      else if (result.status === 404) setLoad({ state: "missing" });
      else setLoad({ state: "error", message: result.message });
    });
    return () => {
      stopped = true;
    };
  }, [id, round]);

  if (load.state === "loading") return <DetailsSkeleton />;
  if (load.state === "missing") {
    return (
      <EmptyCard icon={FileX2} title="Order not found" text="Check the order ID and try again.">
        <Button asChild variant="outline" className="mt-4">
          <Link href={ORDERS_BASE}>Back to orders</Link>
        </Button>
      </EmptyCard>
    );
  }
  if (load.state === "error") return <ErrorCard message={load.message} onRetry={() => setRound((n) => n + 1)} />;

  const { order } = load;
  const paid = order.status === "paid";

  return (
    <div className="space-y-6">
      <Link href={ORDERS_BASE} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Orders
      </Link>

      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-mono text-2xl font-semibold tracking-normal">{orderNumber(order.id)}</h2>
            <AdminOrderBadge status={order.status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Placed {formatDateTime(order.createdAt)}
            {order.paidAt && ` · paid ${formatDateTime(order.paidAt)}`}
          </p>
          <p className="mt-0.5 font-mono text-xs break-all text-muted-foreground">ID {order.id}</p>
        </div>
        <p className="text-2xl font-semibold tabular-nums">{formatPrice(order.total)}</p>
      </header>

      <div
        role="status"
        className={cn(
          "flex gap-3 rounded-2xl border p-4 text-sm",
          paid ? "border-success/30 bg-success/8" : order.status === "failed" ? "border-destructive/30 bg-destructive/6" : "bg-muted/50",
        )}
      >
        <Info className={cn("mt-0.5 size-4 shrink-0", paid ? "text-success" : "text-primary")} aria-hidden />
        <p className="text-muted-foreground">{STATUS_NOTE[order.status]}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="space-y-6">
          <section aria-labelledby="items-heading" className="rounded-2xl border bg-card">
            <h3 id="items-heading" className="border-b px-5 py-4 font-sans text-base font-semibold tracking-normal sm:px-6">
              Products ({order.items.length})
            </h3>
            <ul className="divide-y">
              {order.items.map((item) => (
                <li key={item.productId} className="flex gap-4 px-5 py-4 sm:px-6">
                  <span className="relative h-14 w-[4.5rem] shrink-0 overflow-hidden rounded-lg border bg-muted">
                    {item.thumbnail && <Image src={item.thumbnail} alt="" fill sizes="72px" className="object-cover" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                      <div className="min-w-0">
                        <p className="font-medium">
                          {item.productStatus && item.productStatus !== "deleted" ? (
                            <Link href={`/dashboard/admin/products/${item.productId}`} className="hover:underline">
                              {item.title}
                            </Link>
                          ) : (
                            item.title
                          )}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          by {item.seller.name}
                          {item.productStatus === "deleted" && " · product since deleted"}
                          {item.productStatus === "archived" && " · product archived"}
                        </p>
                      </div>
                      <p className="font-medium tabular-nums">{formatPrice(item.price)}</p>
                    </div>
                    <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
                      {paid && (
                        <>
                          <div>
                            <dt className="inline">Commission </dt>
                            <dd className="inline font-medium text-foreground tabular-nums">{formatPrice(item.commission)}</dd>
                          </div>
                          <div>
                            <dt className="inline">Seller earns </dt>
                            <dd className="inline font-medium text-foreground tabular-nums">{formatPrice(item.sellerEarning)}</dd>
                          </div>
                        </>
                      )}
                      <div>
                        <dt className="inline">Downloads </dt>
                        <dd className="inline font-medium text-foreground tabular-nums">
                          {item.downloads}
                          {item.lastDownloadedAt && <span className="font-normal text-muted-foreground"> · last {formatDate(item.lastDownloadedAt)}</span>}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </li>
              ))}
            </ul>
            <dl className="space-y-2 border-t px-5 py-4 text-sm sm:px-6">
              <Line label="Subtotal" value={formatPrice(order.subtotal)} />
              {order.discount.amount > 0 && <Line label="Discount" value={`−${formatPrice(order.discount)}`} />}
              <Line label={paid ? "Total paid by buyer" : "Order total"} value={formatPrice(order.total)} strong />
              {paid && (
                <>
                  <Line label="Platform commission (10%)" value={formatPrice(order.commission)} muted />
                  <Line label="Seller earnings" value={formatPrice(order.sellerEarnings)} muted />
                </>
              )}
            </dl>
          </section>

          <section aria-labelledby="activity-heading" className="rounded-2xl border bg-card p-5 sm:p-6">
            <h3 id="activity-heading" className="font-sans text-base font-semibold tracking-normal">
              Activity
            </h3>
            <ol className="mt-4 space-y-4">
              {order.activity.map((entry, index) => {
                const { icon: Icon, label, tone } = describe(entry);
                return (
                  <li key={index} className="relative flex gap-3">
                    {index < order.activity.length - 1 && <span className="absolute top-7 bottom-[-1rem] left-[0.8125rem] w-px bg-border" aria-hidden />}
                    <span className={cn("relative grid size-7 shrink-0 place-items-center rounded-full", tone)}>
                      <Icon className="size-3.5" aria-hidden />
                    </span>
                    <div className="min-w-0 pt-0.5">
                      <p className="text-sm font-medium">{label}</p>
                      {entry.note && <p className="text-sm text-muted-foreground">{entry.note}</p>}
                      <p className="text-xs text-muted-foreground">{formatDateTime(entry.at)}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        <aside className="space-y-6">
          <section aria-labelledby="buyer-heading" className="rounded-2xl border bg-card p-5">
            <h3 id="buyer-heading" className="flex items-center gap-2 font-sans text-base font-semibold tracking-normal">
              <UserRound className="size-4 text-primary" aria-hidden /> Buyer
            </h3>
            <div className="mt-3 flex items-center gap-3">
              <UserAvatar user={order.buyer} large />
              <div className="min-w-0">
                <p className="truncate font-medium">{order.buyer.name}</p>
                <p className="truncate text-sm text-muted-foreground">{order.buyer.email ?? "No longer registered"}</p>
              </div>
            </div>
            {order.buyer.email && (
              <Button asChild variant="outline" size="sm" className="mt-4 w-full">
                <Link href={`/dashboard/admin/users?search=${encodeURIComponent(order.buyer.email)}`}>View in Users</Link>
              </Button>
            )}
          </section>

          <section aria-labelledby="payment-heading" className="rounded-2xl border bg-card p-5">
            <h3 id="payment-heading" className="flex items-center gap-2 font-sans text-base font-semibold tracking-normal">
              <CreditCard className="size-4 text-primary" aria-hidden /> Payment
            </h3>
            {order.payment ? (
              <dl className="mt-3 space-y-2.5 text-sm">
                <Fact icon={CircleDot} label="Status" value={<PaymentRecordBadge status={order.payment.status} />} />
                <Fact icon={CreditCard} label="Gateway" value={order.payment.gateway} />
                <Fact icon={CircleDot} label="Transaction ID" value={<span className="font-mono text-xs">{order.payment.tranId}</span>} />
                <Fact icon={CircleDot} label="Amount" value={formatPrice(order.payment.amount)} />
                {order.payment.valId && <Fact icon={CircleCheck} label="Validation ID" value={<span className="font-mono text-xs">{order.payment.valId}</span>} />}
                {order.payment.validatedAt && <Fact icon={CircleCheck} label="Validated" value={formatDateTime(order.payment.validatedAt)} />}
                {order.payment.bankTranId && <Fact icon={CircleDot} label="Bank ref." value={<span className="font-mono text-xs">{order.payment.bankTranId}</span>} />}
                {(order.payment.cardBrand || order.payment.cardType) && (
                  <Fact icon={CreditCard} label="Paid with" value={order.payment.cardType ?? order.payment.cardBrand ?? ""} />
                )}
                {order.payment.riskTitle && <Fact icon={CircleDot} label="Risk check" value={order.payment.riskTitle} />}
                {order.payment.failureReason && (
                  <p className="rounded-lg bg-destructive/8 p-2.5 text-xs text-destructive">{order.payment.failureReason}</p>
                )}
                <Button asChild variant="outline" size="sm" className="mt-2 w-full">
                  <Link href={`/dashboard/admin/payments?search=${encodeURIComponent(order.payment.tranId)}`}>Open in Payments</Link>
                </Button>
              </dl>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">No payment record yet.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

function describe(entry: AdminOrderDetails["activity"][number]): { icon: React.ElementType; label: string; tone: string } {
  switch (entry.type) {
    case "created":
      return { icon: ShoppingCart, label: "Order placed", tone: "bg-accent text-primary" };
    case "paid":
      return { icon: CircleCheck, label: "Payment verified, order paid", tone: "bg-success/15 text-success" };
    case "download":
      return { icon: Download, label: "Downloaded", tone: "bg-muted text-foreground" };
    default: {
      const bad = entry.event === "fail" || entry.event === "validation_failed" || entry.event === "session_failed";
      return {
        icon: bad ? XCircle : CreditCard,
        label: PAYMENT_EVENT_LABEL[entry.event ?? ""] ?? `Payment: ${entry.event}`,
        tone: bad ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground",
      };
    }
  }
}

function Line({ label, value, strong, muted }: { label: string; value: string; strong?: boolean; muted?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-3", muted && "text-muted-foreground", strong && "font-semibold")}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

function DetailsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading order">
      <Skeleton className="h-20 rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <Skeleton className="h-96 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </div>
  );
}
