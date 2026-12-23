"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, Copy, CreditCard, RefreshCw, SearchX, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DownloadButton } from "@/components/purchases/download-button";
import { ErrorCard, orderNumber } from "@/components/purchases/purchases-view";
import { OrderStatusBadge, PaymentBadge } from "@/components/purchases/status-badge";
import { getPurchase, type PurchaseDetails } from "@/lib/client-api";
import { formatDate, formatDateTime, formatPrice } from "@/lib/format";

const BACK = "/dashboard/buyer/purchases";

type Load = { state: "loading" } | { state: "missing" } | { state: "error"; message: string } | { state: "ready"; order: PurchaseDetails };

/** One order: items (with downloads when paid), totals and the SSLCommerz transaction. */
export function OrderDetails({ orderId }: { orderId: string }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stopped = false;
    void getPurchase(orderId).then((result) => {
      if (stopped) return;
      if (result.ok) setLoad({ state: "ready", order: result.data.order });
      else if (result.status === 404) setLoad({ state: "missing" });
      else setLoad({ state: "error", message: result.message });
    });
    return () => {
      stopped = true;
    };
  }, [orderId, round]);

  const back = (
    <Link href={BACK} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground hover:underline">
      <ArrowLeft className="size-4" aria-hidden /> All purchases
    </Link>
  );

  if (load.state === "loading") {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading order">
        {back}
        <Skeleton className="h-24 rounded-2xl" />
        <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (load.state === "missing") {
    return (
      <div className="space-y-6">
        {back}
        <div className="flex flex-col items-center rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
          <SearchX className="size-8 text-muted-foreground" aria-hidden />
          <h2 className="mt-3 font-sans text-lg font-semibold tracking-normal">Order not found</h2>
          <p className="mt-1 text-sm text-muted-foreground">It may not exist, or it belongs to another account.</p>
        </div>
      </div>
    );
  }

  if (load.state === "error") {
    return (
      <div className="space-y-6">
        {back}
        <ErrorCard message={load.message} onRetry={() => setRound((value) => value + 1)} />
      </div>
    );
  }

  const { order } = load;
  const paid = order.status === "paid";
  const retryHref = `/checkout?product=${order.items.map((item) => item.productId).join(",")}`;

  return (
    <div className="space-y-6">
      {back}

      {/* Header */}
      <section aria-labelledby="order-heading" className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border bg-card p-5 sm:p-6">
        <div>
          <p className="text-sm text-muted-foreground">Order</p>
          <h2 id="order-heading" className="font-mono text-xl font-semibold">
            {orderNumber(order.id)}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Placed {formatDateTime(order.createdAt)}
            {order.paidAt && ` · Paid ${formatDateTime(order.paidAt)}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PaymentBadge status={order.paymentStatus} />
          <OrderStatusBadge status={order.orderStatus} />
        </div>
        {!paid && (
          <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/60 px-4 py-3 text-sm">
            <span>
              {order.status === "pending"
                ? "This payment hasn't been confirmed. If you closed the payment page, start again."
                : `This order wasn't paid, so nothing was charged.${order.transaction.failureReason ? ` Reason: ${order.transaction.failureReason}` : ""}`}
            </span>
            <Button asChild size="sm">
              <Link href={retryHref}>
                <RefreshCw aria-hidden /> Buy again
              </Link>
            </Button>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        {/* Items */}
        <section aria-labelledby="items-heading" className="rounded-2xl border bg-card p-5 sm:p-6">
          <h2 id="items-heading" className="font-sans text-lg font-semibold tracking-normal">
            {order.items.length === 1 ? "1 product" : `${order.items.length} products`}
          </h2>
          <ul className="mt-4 divide-y">
            {order.items.map((item) => (
              <li key={item.productId} className="flex flex-wrap items-center gap-4 py-4 first:pt-0 last:pb-0">
                <div className="relative aspect-[4/3] w-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                  {item.thumbnail && <Image src={item.thumbnail} alt="" fill sizes="80px" className="object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {item.slug ? (
                      <Link href={`/products/${item.slug}`} className="hover:text-primary hover:underline">
                        {item.title}
                      </Link>
                    ) : (
                      item.title
                    )}
                  </p>
                  {item.seller.name && <p className="text-sm text-muted-foreground">by {item.seller.name}</p>}
                  {paid && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.downloadCount === 0
                        ? "Not downloaded yet"
                        : `Downloaded ${item.downloadCount} ${item.downloadCount === 1 ? "time" : "times"} · last ${formatDate(item.lastDownloadedAt!)}`}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-3 max-sm:w-full max-sm:justify-between">
                  <span className="font-semibold tabular-nums">{formatPrice(item.price)}</span>
                  {item.downloadable && <DownloadButton productId={item.productId} name={item.title} size="sm" />}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <div className="space-y-6">
          {/* Payment summary */}
          <section aria-labelledby="summary-heading" className="rounded-2xl border bg-card p-5 sm:p-6">
            <h2 id="summary-heading" className="font-sans text-lg font-semibold tracking-normal">
              Payment summary
            </h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              <Row label="Subtotal" value={formatPrice(order.subtotal)} />
              <Row
                label="Discount"
                value={order.discount.amount > 0 ? `−${formatPrice(order.discount)}` : formatPrice(order.discount)}
                valueClass={order.discount.amount > 0 ? "text-success" : undefined}
              />
              <div className="flex items-baseline justify-between border-t pt-3">
                <dt className="font-semibold">Total</dt>
                <dd className="font-heading text-2xl font-semibold tabular-nums">{formatPrice(order.total)}</dd>
              </div>
            </dl>
          </section>

          {/* Transaction */}
          <section aria-labelledby="transaction-heading" className="rounded-2xl border bg-card p-5 sm:p-6">
            <h2 id="transaction-heading" className="flex items-center gap-2 font-sans text-lg font-semibold tracking-normal">
              <CreditCard className="size-5 text-primary" aria-hidden /> Transaction
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <Row label="Gateway" value={order.transaction.gateway} />
              {order.transaction.method && <Row label="Paid with" value={order.transaction.method} />}
              <CopyRow label="Transaction ID" value={order.transaction.transactionId} />
              {order.transaction.bankTransactionId && <CopyRow label="Bank transaction ID" value={order.transaction.bankTransactionId} />}
              <CopyRow label="Validation ID" value={order.transaction.validationId} />
              <Row label="Validated" value={order.transaction.validatedAt ? formatDateTime(order.transaction.validatedAt) : "—"} />
              <CopyRow label="Full order ID" value={order.id} />
            </dl>
            <p className="mt-4 flex gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-4 shrink-0 text-success" aria-hidden />
              Card and wallet details stay with SSLCommerz. PixelMart only keeps these reference numbers.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={valueClass ? `font-medium tabular-nums ${valueClass}` : "font-medium tabular-nums"}>{value}</dd>
    </div>
  );
}

function CopyRow({ label, value }: { label: string; value: string | null }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Couldn't copy. Select the text instead.");
    }
  }

  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 flex items-center gap-2">
        <span className="min-w-0 flex-1 break-all font-mono text-xs">{value ?? "—"}</span>
        {value && (
          <Button variant="ghost" size="icon-sm" onClick={() => void copy()} aria-label={`Copy ${label}`}>
            {copied ? <Check className="text-success" aria-hidden /> : <Copy aria-hidden />}
          </Button>
        )}
      </dd>
    </div>
  );
}
