"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CreditCard, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FilterTabs, ListSkeleton, ResultsLine, SearchBox } from "@/components/admin/list-parts";
import { AdminOrderBadge, PAYMENT_EVENT_LABEL, PaymentRecordBadge } from "@/components/admin/order-badges";
import { EmptyCard, ErrorCard, orderNumber, Pager } from "@/components/purchases/purchases-view";
import type { Money } from "@/lib/api";
import {
  getAdminPayment,
  getAdminPayments,
  type AdminPaymentDetails,
  type AdminPaymentRow,
  type AdminPaymentsData,
  type AdminPaymentsQuery,
  type PaymentRecordStatus,
} from "@/lib/admin-api";
import type { PageMeta } from "@/lib/client-api";
import { formatDate, formatDateTime, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

type Load = { state: "loading" } | { state: "ready"; data: AdminPaymentsData; meta: PageMeta } | { state: "error"; message: string };

const BASE = "/dashboard/admin/payments";

function hrefFor(query: AdminPaymentsQuery): string {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.search) params.set("search", query.search);
  if (query.page > 1) params.set("page", String(query.page));
  const text = params.toString();
  return text ? `${BASE}?${text}` : BASE;
}

const TABS: { label: string; status?: PaymentRecordStatus }[] = [
  { label: "All" },
  { label: "Verified", status: "paid" },
  { label: "Initiated", status: "initiated" },
  { label: "Failed", status: "failed" },
  { label: "Cancelled", status: "cancelled" },
];

/** Payment Management (brief): SSLCommerz transactions, search by transaction ID, filter by status, validation details. */
export function PaymentsView({ query }: { query: AdminPaymentsQuery }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [round, setRound] = useState(0);
  const [open, setOpen] = useState<AdminPaymentRow | null>(null);

  useEffect(() => {
    let stopped = false;
    void getAdminPayments(query).then((result) => {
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
          label="Filter payments"
          tabs={TABS.map((tab) => ({
            label: tab.label,
            href: hrefFor({ search: query.search, status: tab.status, page: 1 }),
            active: query.status === tab.status,
            count: counts?.[tab.status ?? "all"],
          }))}
        />
        <SearchBox
          id="payment-search"
          label="Search payments by transaction ID"
          placeholder="Transaction ID"
          value={query.search}
          hrefFor={(search) => hrefFor({ ...query, search, page: 1 })}
        />
      </div>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="mt-px size-3.5 shrink-0 text-success" aria-hidden />
        &ldquo;Verified&rdquo; means the SSLCommerz validation API confirmed the payment. Card numbers are never stored.
      </p>

      {load.state === "ready" && query.search && (
        <ResultsLine total={load.meta.total} noun={["payment", "payments"]} search={query.search} clearHref={hrefFor({ status: query.status, page: 1 })} />
      )}

      {load.state === "loading" && <ListSkeleton label="Loading payments" />}
      {load.state === "error" && <ErrorCard message={load.message} onRetry={() => setRound((n) => n + 1)} />}
      {load.state === "ready" &&
        (load.data.items.length === 0 ? (
          <EmptyCard
            icon={CreditCard}
            title={query.search ? "No matching payments" : query.status ? "No payments with this status" : "No payments yet"}
            text={query.search ? "Check the transaction ID. Any part of it works, like 831E47." : "Payments show here when buyers check out."}
          />
        ) : (
          <>
            {/* Desktop: table with the brief's columns */}
            <div className="hidden overflow-hidden rounded-2xl border bg-card lg:block">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-5">Transaction ID</TableHead>
                    <TableHead>Order</TableHead>
                    <TableHead>Buyer</TableHead>
                    <TableHead>Gateway</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Validated</TableHead>
                    <TableHead className="pr-5 text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {load.data.items.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell className="py-3 pl-5">
                        <button type="button" onClick={() => setOpen(payment)} className="font-mono text-xs font-medium hover:underline">
                          {payment.tranId}
                        </button>
                      </TableCell>
                      <TableCell>
                        <Link href={`/dashboard/admin/orders/${payment.orderId}`} className="font-mono text-xs hover:underline">
                          {orderNumber(payment.orderId)}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <p className="max-w-44 truncate font-medium">{payment.buyer.name}</p>
                        <p className="max-w-44 truncate text-xs text-muted-foreground">{payment.buyer.email}</p>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{payment.gateway}</TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{formatPrice(payment.amount)}</TableCell>
                      <TableCell>
                        <PaymentRecordBadge status={payment.status} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {payment.validatedAt ? <span title={formatDateTime(payment.validatedAt)}>{formatDate(payment.validatedAt)}</span> : "Not validated"}
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        <Button size="sm" variant="outline" onClick={() => setOpen(payment)} aria-label={`Details for ${payment.tranId}`}>
                          Details
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Phone and tablet: cards */}
            <ul className="space-y-3 lg:hidden">
              {load.data.items.map((payment) => (
                <li key={payment.id}>
                  <button
                    type="button"
                    onClick={() => setOpen(payment)}
                    className="block w-full rounded-2xl border bg-card p-4 text-left transition-colors hover:bg-muted/40"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="truncate font-mono text-xs font-medium">{payment.tranId}</span>
                      <span className="font-medium tabular-nums">{formatPrice(payment.amount)}</span>
                    </div>
                    <p className="mt-1 truncate text-sm text-muted-foreground">
                      {payment.buyer.email} · Order {orderNumber(payment.orderId)}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <PaymentRecordBadge status={payment.status} />
                      <span className="text-muted-foreground">
                        {payment.validatedAt ? `Validated ${formatDate(payment.validatedAt)}` : `Started ${formatDate(payment.createdAt)}`}
                      </span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>

            <Pager meta={load.meta} hrefFor={(page) => hrefFor({ ...query, page })} />
          </>
        ))}

      <Dialog open={open !== null} onOpenChange={(isOpen) => !isOpen && setOpen(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">{open && <PaymentDetails key={open.id} row={open} />}</DialogContent>
      </Dialog>
    </div>
  );
}

/* ---------- Validation details ---------- */

type DetailsLoad = { state: "loading" } | { state: "ready"; payment: AdminPaymentDetails } | { state: "error"; message: string };

/** Any currency: the charge is in USD, SSLCommerz settles in BDT. */
function formatMoney(money: Money): string {
  if (money.currency === "USD") return formatPrice(money);
  return new Intl.NumberFormat("en-US", { style: "currency", currency: money.currency, maximumFractionDigits: 2 }).format(money.amount / 100);
}

function PaymentDetails({ row }: { row: AdminPaymentRow }) {
  const [load, setLoad] = useState<DetailsLoad>({ state: "loading" });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stopped = false;
    void getAdminPayment(row.id).then((result) => {
      if (stopped) return;
      setLoad(result.ok ? { state: "ready", payment: result.data } : { state: "error", message: result.message });
    });
    return () => {
      stopped = true;
    };
  }, [row.id, round]);

  return (
    <>
      <DialogHeader>
        <DialogTitle className="font-mono text-base tracking-normal break-all">{row.tranId}</DialogTitle>
        <DialogDescription>
          {row.gateway} payment of {formatPrice(row.amount)} by {row.buyer.name} · started {formatDateTime(row.createdAt)}
        </DialogDescription>
      </DialogHeader>

      {load.state === "loading" && (
        <div className="space-y-3" aria-busy="true" aria-label="Loading payment">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      )}
      {load.state === "error" && <ErrorCard message={load.message} onRetry={() => setRound((n) => n + 1)} />}
      {load.state === "ready" && <DetailsBody payment={load.payment} />}
    </>
  );
}

function DetailsBody({ payment }: { payment: AdminPaymentDetails }) {
  const v = payment.validation;
  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <PaymentRecordBadge status={payment.status} />
        {payment.orderStatus && (
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            Order <AdminOrderBadge status={payment.orderStatus} />
          </span>
        )}
      </div>

      <Group title="Transaction">
        <Row label="Order">
          <Link href={`/dashboard/admin/orders/${payment.orderId}`} className="font-mono text-primary hover:underline">
            {orderNumber(payment.orderId)}
          </Link>
        </Row>
        <Row label="Buyer">
          {payment.buyer.name} <span className="text-muted-foreground">· {payment.buyer.email}</span>
        </Row>
        <Row label="Gateway">{payment.gateway}</Row>
        <Row label="Amount charged">{formatPrice(payment.amount)}</Row>
        <Row label="Last change">{formatDateTime(payment.updatedAt)}</Row>
      </Group>

      {v ? (
        <Group title="SSLCommerz validation">
          <Row label="Validation ID" mono>
            {v.valId}
          </Row>
          <Row label="Gateway status">{v.gatewayStatus}</Row>
          <Row label="Validated">{formatDateTime(v.validatedAt)}</Row>
          {v.gatewayTranDate && <Row label="Gateway time">{v.gatewayTranDate}</Row>}
          <Row label="Bank reference" mono>
            {v.bankTranId ?? "Not given"}
          </Row>
          <Row label="Paid with">{[v.cardType, v.cardBrand].filter(Boolean).join(" · ") || "Not given"}</Row>
          {(v.cardIssuer || v.cardIssuerCountry) && <Row label="Issuer">{[v.cardIssuer, v.cardIssuerCountry].filter(Boolean).join(", ")}</Row>}
          <Row label="Risk check">
            {v.riskTitle ?? "Not given"}
            {v.riskLevel !== null && <span className="text-muted-foreground"> (level {v.riskLevel})</span>}
          </Row>
          <Row label="Amount confirmed">{formatMoney(v.chargedAmount)}</Row>
          {v.settledAmount && (
            <Row label="Settled">
              {formatMoney(v.settledAmount)}
              {v.currencyRate && <span className="text-muted-foreground"> at {v.currencyRate} BDT/USD</span>}
            </Row>
          )}
          {v.storeAmount && <Row label="After gateway fee">{formatMoney(v.storeAmount)}</Row>}
        </Group>
      ) : (
        <p className="rounded-xl border border-dashed p-3 text-muted-foreground">
          Not validated: SSLCommerz never confirmed this payment, so the order wasn&apos;t unlocked.
          {payment.failureReason && <span className="mt-1 block text-destructive">{payment.failureReason}</span>}
        </p>
      )}

      <section aria-label="Gateway events" className="rounded-xl border p-4">
        <h3 className="font-sans text-sm font-semibold tracking-normal">Gateway events</h3>
        {payment.events.length === 0 ? (
          <p className="mt-2 text-muted-foreground">No events recorded.</p>
        ) : (
          <ol className="mt-2 space-y-2">
            {payment.events.map((event, index) => (
              <li key={index} className="flex gap-3">
                <span
                  className={cn(
                    "mt-1.5 size-2 shrink-0 rounded-full",
                    event.type === "success" ? "bg-success" : ["fail", "validation_failed", "session_failed"].includes(event.type) ? "bg-destructive" : "bg-muted-foreground/40",
                  )}
                  aria-hidden
                />
                <div className="min-w-0">
                  <p>{PAYMENT_EVENT_LABEL[event.type] ?? event.type}</p>
                  {event.note && <p className="text-muted-foreground">{event.note}</p>}
                  <p className="text-xs text-muted-foreground">{formatDateTime(event.at)}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Lock className="size-3" aria-hidden /> Card numbers are never stored. The gateway session key stays on the server.
      </p>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="rounded-xl border p-4">
      <h3 className="font-sans text-sm font-semibold tracking-normal">{title}</h3>
      <dl className="mt-2 space-y-1.5">{children}</dl>
    </section>
  );
}

function Row({ label, mono, children }: { label: string; mono?: boolean; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8.5rem_1fr] gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("min-w-0 break-words", mono && "font-mono text-xs leading-5")}>{children}</dd>
    </div>
  );
}
