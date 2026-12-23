"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Loader2, RefreshCw, SearchX, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { authClient, type SessionUser } from "@/lib/auth-client";
import { getOrder, type OrderDetails } from "@/lib/client-api";
import { formatDate, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

/** How long to wait for SSLCommerz to confirm a pending payment (the IPN can lag behind the redirect). */
const POLL_MS = 3000;
const POLL_TRIES = 10;

type Load = { state: "loading" } | { state: "missing" } | { state: "error"; message: string } | { state: "ready"; order: OrderDetails };

/** Paid / failed / cancelled / still confirming, for one of the buyer's orders. */
export function PaymentResult({ orderId }: { orderId: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { data: session, isPending } = authClient.useSession();
  const user = session?.user as SessionUser | undefined;

  const [load, setLoad] = useState<Load>({ state: "loading" });
  /** Checks done while the order is pending. */
  const [polls, setPolls] = useState(0);
  /** Bumped by "Try again" / "Check again" to start a new round. */
  const [round, setRound] = useState(0);
  const userId = user?.id;

  useEffect(() => {
    if (isPending || user) return;
    router.replace(`/login?next=${encodeURIComponent(`${pathname}?${searchParams.toString()}`)}`);
  }, [isPending, user, pathname, searchParams, router]);

  // Load the order; while it's pending, check again every few seconds.
  useEffect(() => {
    if (!userId || orderId === null) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let count = 0;

    const check = () =>
      void getOrder(orderId).then((result) => {
        if (stopped) return;
        if (!result.ok) {
          setLoad(result.status === 404 || result.status === 403 ? { state: "missing" } : { state: "error", message: result.message });
          return;
        }
        setLoad({ state: "ready", order: result.data.order });
        if (result.data.order.status === "pending" && count < POLL_TRIES) {
          count += 1;
          setPolls(count);
          timer = setTimeout(check, POLL_MS);
        } else if (result.data.order.status === "pending") {
          setPolls(POLL_TRIES + 1);
        }
      });

    check();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [userId, orderId, round]);

  const retry = () => {
    setPolls(0);
    setRound((value) => value + 1);
  };

  if (orderId === null || load.state === "missing") {
    return (
      <Panel icon={SearchX} tone="muted" title="We couldn't find this order">
        <p>The link may be incomplete, or the order belongs to another account.</p>
        <Actions>
          <Button asChild>
            <Link href="/dashboard/buyer/purchases">My Purchases</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/explore">Explore products</Link>
          </Button>
        </Actions>
      </Panel>
    );
  }

  if (isPending || !user || load.state === "loading") {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading payment status">
        <Skeleton className="mx-auto size-16 rounded-full" />
        <Skeleton className="mx-auto h-8 w-2/3" />
        <Skeleton className="h-56 rounded-2xl" />
      </div>
    );
  }

  if (load.state === "error") {
    return (
      <Panel icon={XCircle} tone="muted" title="We couldn't check your payment">
        <p>{load.message}</p>
        <Actions>
          <Button onClick={retry}>
            <RefreshCw aria-hidden /> Try again
          </Button>
        </Actions>
      </Panel>
    );
  }

  const { order } = load;
  const retryHref = `/checkout?product=${order.items.map((item) => item.productId).join(",")}`;

  if (order.status === "paid") {
    return (
      <Panel icon={CheckCircle2} tone="success" title="Payment successful">
        <p>Thank you! Your files are ready. A copy of this order is saved in My Purchases.</p>
        <OrderCard order={order} showReview />
        <Actions>
          <Button asChild>
            <Link href={`/dashboard/buyer/purchases/${order.id}`}>Download your files</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/explore">Keep exploring</Link>
          </Button>
        </Actions>
      </Panel>
    );
  }

  if (order.status === "pending") {
    const waiting = polls <= POLL_TRIES;
    return (
      <Panel icon={waiting ? Loader2 : Clock} tone="muted" spin={waiting} title={waiting ? "Confirming your payment…" : "Payment still processing"}>
        <p aria-live="polite">
          {waiting
            ? "We're checking with SSLCommerz. This usually takes a few seconds."
            : "SSLCommerz hasn't confirmed this payment yet. If money was taken, the order will update automatically. Check My Purchases in a few minutes."}
        </p>
        <OrderCard order={order} />
        {!waiting && (
          <Actions>
            <Button onClick={retry}>
              <RefreshCw aria-hidden /> Check again
            </Button>
            <Button asChild variant="outline">
              <Link href="/dashboard/buyer/purchases">My Purchases</Link>
            </Button>
          </Actions>
        )}
      </Panel>
    );
  }

  const cancelled = order.status === "cancelled";
  return (
    <Panel icon={XCircle} tone="danger" title={cancelled ? "Payment cancelled" : "Payment failed"}>
      <p>
        {cancelled
          ? "You cancelled the payment, so nothing was charged. Your items are still waiting for you."
          : "The payment didn't go through and no money was taken. Please try again or use another payment method."}
      </p>
      <OrderCard order={order} />
      <Actions>
        <Button asChild>
          <Link href={retryHref}>
            <RefreshCw aria-hidden /> Try again
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/explore">Back to explore</Link>
        </Button>
      </Actions>
    </Panel>
  );
}

/* ---------- Pieces ---------- */

const TONE = {
  success: "bg-success/15 text-success",
  danger: "bg-destructive/10 text-destructive",
  muted: "bg-accent text-primary",
};

function Panel({
  icon: Icon,
  tone,
  title,
  spin,
  children,
}: {
  icon: React.ElementType;
  tone: keyof typeof TONE;
  title: string;
  spin?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby="result-heading" className="text-center">
      <span className={cn("mx-auto grid size-16 place-items-center rounded-full", TONE[tone])}>
        <Icon className={cn("size-8", spin && "animate-spin")} aria-hidden />
      </span>
      <h1 id="result-heading" className="mt-5 font-heading text-3xl font-semibold tracking-tight md:text-4xl">
        {title}
      </h1>
      <div className="mt-3 space-y-6 text-muted-foreground [&>p]:mx-auto [&>p]:max-w-md">{children}</div>
    </section>
  );
}

function Actions({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col justify-center gap-3 sm:flex-row">{children}</div>;
}

function OrderCard({ order, showReview }: { order: OrderDetails; showReview?: boolean }) {
  return (
    <div className="rounded-2xl border bg-card p-5 text-left text-foreground sm:p-6">
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Order ID</dt>
          <dd className="mt-0.5 break-all font-mono text-xs sm:text-sm">{order.id}</dd>
        </div>
        <div className="sm:text-right">
          <dt className="text-muted-foreground">{order.paidAt ? "Paid on" : "Placed on"}</dt>
          <dd className="mt-0.5 font-medium">{formatDate(order.paidAt ?? order.createdAt)}</dd>
        </div>
      </dl>

      <ul className="mt-5 divide-y border-t">
        {order.items.map((item) => (
          <li key={item.productId} className="flex items-center gap-3 py-3">
            <div className="relative aspect-[4/3] w-16 shrink-0 overflow-hidden rounded-md bg-muted">
              {item.thumbnail && <Image src={item.thumbnail} alt="" fill sizes="64px" className="object-cover" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">
                {item.slug ? (
                  <Link href={`/products/${item.slug}`} className="hover:text-primary hover:underline">
                    {item.title}
                  </Link>
                ) : (
                  item.title
                )}
              </p>
              {showReview && item.slug && (
                <Link href={`/products/${item.slug}#reviews`} className="text-sm text-primary hover:underline">
                  Write a review
                </Link>
              )}
            </div>
            <span className="font-medium tabular-nums">{formatPrice(item.price)}</span>
          </li>
        ))}
      </ul>

      <dl className="space-y-2 border-t pt-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Subtotal</dt>
          <dd className="tabular-nums">{formatPrice(order.subtotal)}</dd>
        </div>
        {order.discount.amount > 0 && (
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Discount</dt>
            <dd className="tabular-nums text-success">−{formatPrice(order.discount)}</dd>
          </div>
        )}
        <div className="flex items-baseline justify-between pt-1">
          <dt className="font-semibold">Total</dt>
          <dd className="font-heading text-2xl font-semibold tabular-nums">{formatPrice(order.total)}</dd>
        </div>
      </dl>
    </div>
  );
}
