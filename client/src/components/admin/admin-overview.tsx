"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  ClipboardList,
  Clock,
  Landmark,
  Package,
  Percent,
  ShoppingBag,
  Store,
  Users,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorCard } from "@/components/purchases/purchases-view";
import { MonthlyChart, Panel, StatCard, axisDollars } from "@/components/seller/parts";
import { getAdminOverview, type AdminOverview as Overview, type CategoryShare } from "@/lib/admin-api";
import { authClient } from "@/lib/auth-client";
import { formatPrice, initials, timeAgo } from "@/lib/format";

type Load = { state: "loading" } | { state: "ready"; data: Overview } | { state: "error"; message: string };

const ADMIN = "/dashboard/admin";
const n = (value: number) => value.toLocaleString("en-US");
const plural = (count: number, one: string, many = `${one}s`) => `${n(count)} ${count === 1 ? one : many}`;

/** Admin Dashboard Overview (brief): platform totals, monthly sales and revenue, registrations, categories. */
export function AdminOverview() {
  const { data: session } = authClient.useSession();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stopped = false;
    void getAdminOverview().then((result) => {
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
      <div>
        <h2 className="font-sans text-xl font-semibold tracking-normal sm:text-2xl">
          {firstName ? `Welcome back, ${firstName}` : "Welcome back"}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">Everything on PixelMart right now, counted from live records.</p>
      </div>

      {load.state === "loading" && <OverviewSkeleton />}
      {load.state === "error" && <ErrorCard message={load.message} onRetry={() => setRound((x) => x + 1)} />}
      {load.state === "ready" && <Ready data={load.data} />}
    </div>
  );
}

function Ready({ data }: { data: Overview }) {
  const { users, products, pendingApprovals, orders, revenue, monthly, registrations, categories, queue } = data;
  const newUsers = registrations.reduce((sum, month) => sum + month.total, 0);

  return (
    <>
      {pendingApprovals.total > 0 && (
        <div role="status" className="flex flex-col gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2.5 text-sm">
            <Clock className="size-5 shrink-0 text-warning" aria-hidden />
            <span>
              <span className="font-semibold">{plural(pendingApprovals.total, "item")} waiting for review:</span>{" "}
              {plural(pendingApprovals.products, "product")} and {plural(pendingApprovals.sellerApplications, "seller application")}.
            </span>
          </p>
          <div className="flex gap-4 text-sm font-medium">
            {pendingApprovals.products > 0 && (
              <Link href={`${ADMIN}/products?status=pending`} className="text-primary hover:underline">
                Review products
              </Link>
            )}
            {pendingApprovals.sellerApplications > 0 && (
              <Link href={`${ADMIN}/sellers`} className="text-primary hover:underline">
                Review applications
              </Link>
            )}
          </div>
        </div>
      )}

      <dl className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          icon={Users}
          label="Total users"
          value={n(users.total)}
          hint={users.blocked ? `${n(users.blocked)} blocked` : `${plural(users.admins, "admin")}`}
        />
        <StatCard icon={ShoppingBag} label="Buyers" value={n(users.buyers)} />
        <StatCard icon={Store} label="Sellers" value={n(users.sellers)} />
        <StatCard icon={Package} label="Total products" value={n(products.total)} hint={`${n(products.approved)} live in the marketplace`} />
        <StatCard
          icon={Clock}
          label="Pending approvals"
          value={n(pendingApprovals.total)}
          hint={`${plural(pendingApprovals.products, "product")} · ${plural(pendingApprovals.sellerApplications, "seller")}`}
          tone={pendingApprovals.total ? "warning" : "primary"}
        />
        <StatCard icon={ClipboardList} label="Total orders" value={n(orders.total)} hint={`${n(orders.paid)} paid · ${n(orders.failed + orders.cancelled)} not completed`} />
        <StatCard icon={Landmark} label="Verified gross revenue" value={formatPrice(revenue.gross)} hint="From SSLCommerz-validated orders" tone="success" />
        <StatCard icon={Percent} label="Platform commission" value={formatPrice(revenue.commission)} hint="10% of every sale" />
      </dl>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel id="monthly-orders" title="Monthly sales" description="Paid orders per month, last 12 months">
          <MonthlyChart data={monthly} value={(m) => m.orders} label="Paid orders" format={(v) => n(v)} emptyText="No paid orders in the last 12 months yet." />
        </Panel>
        <Panel id="monthly-revenue" title="Monthly revenue" description="Verified gross revenue per month, last 12 months">
          <MonthlyChart
            data={monthly}
            value={(m) => m.revenue.amount}
            label="Revenue"
            format={(v) => formatPrice({ amount: v, currency: "USD" })}
            axisFormat={axisDollars}
            emptyText="No revenue in the last 12 months yet."
          />
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel
          id="registrations"
          title="User registrations"
          description={`${plural(newUsers, "new account")} in the last 12 months`}
          action={
            <Link href={`${ADMIN}/users`} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              All users <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          }
        >
          <MonthlyChart data={registrations} value={(m) => m.total} label="New users" format={(v) => n(v)} emptyText="No sign-ups in the last 12 months yet." />
          <dl className="grid grid-cols-3 border-t text-center text-sm">
            <RegTotal label="Buyers" value={registrations.reduce((s, m) => s + m.buyers, 0)} />
            <RegTotal label="Sellers" value={registrations.reduce((s, m) => s + m.sellers, 0)} />
            <RegTotal label="All accounts" value={users.total} />
          </dl>
        </Panel>

        <Panel
          id="categories"
          title="Products by category"
          description="Approved products in each category"
          action={
            <Link href={`${ADMIN}/products`} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              All products <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          }
        >
          <CategoryBars categories={categories} />
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel
          id="queue-products"
          title="Products waiting for review"
          description="Longest waiting first"
          action={
            <Link href={`${ADMIN}/products?status=pending`} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              Review all <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          }
        >
          {queue.products.length === 0 ? (
            <QueueEmpty text="No products waiting. All caught up." />
          ) : (
            <ul className="divide-y">
              {queue.products.map((product) => (
                <li key={product.id} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
                  <span className="relative aspect-[4/3] w-14 shrink-0 overflow-hidden rounded-md bg-muted">
                    <Image src={product.thumbnail} alt="" fill sizes="56px" className="object-cover" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link href={`${ADMIN}/products/${product.id}`} className="block truncate text-sm font-medium hover:underline">
                      {product.name}
                    </Link>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">by {product.sellerName}</p>
                  </div>
                  <Waiting since={product.submittedAt} />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          id="queue-sellers"
          title="Seller applications"
          description="Longest waiting first"
          action={
            <Link href={`${ADMIN}/sellers`} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              Review all <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          }
        >
          {queue.applications.length === 0 ? (
            <QueueEmpty text="No applications waiting. All caught up." />
          ) : (
            <ul className="divide-y">
              {queue.applications.map((application) => (
                <li key={application.userId} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
                  <Avatar className="size-10 border">
                    {application.image && <AvatarImage src={application.image} alt="" />}
                    <AvatarFallback>{initials(application.name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{application.storeName}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {application.name} · {application.email}
                    </p>
                  </div>
                  <Waiting since={application.submittedAt} />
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

/**
 * Category distribution as horizontal bars: one hue, sorted, value at the bar end.
 * Easier to compare than a pie, and the list itself is the accessible table.
 */
function CategoryBars({ categories }: { categories: CategoryShare[] }) {
  const max = Math.max(1, ...categories.map((c) => c.products));
  const total = categories.reduce((sum, c) => sum + c.products, 0);
  if (categories.length === 0) return <QueueEmpty text="No categories yet." />;

  return (
    <ul className="space-y-3 px-5 py-5 sm:px-6">
      {categories.map((category) => {
        const share = total ? Math.round((category.products / total) * 100) : 0;
        return (
          <li key={category.id} className="grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-3 text-sm sm:grid-cols-[11rem_1fr]">
            <span className="truncate" title={category.name}>
              {category.name}
              {!category.isActive && <span className="ml-1 text-xs text-muted-foreground">(off)</span>}
            </span>
            <span className="flex items-center gap-2">
              <span className="h-3.5 flex-1">
                <span
                  className="block h-full min-w-1 rounded-r-[4px] bg-primary"
                  style={{ width: `${(category.products / max) * 100}%` }}
                  aria-hidden
                />
              </span>
              <span className="w-16 shrink-0 text-right tabular-nums">
                {category.products} <span className="text-xs text-muted-foreground">{share}%</span>
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function RegTotal({ label, value }: { label: string; value: number }) {
  return (
    <div className="px-3 py-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-heading text-lg font-semibold tabular-nums">{n(value)}</dd>
    </div>
  );
}

function Waiting({ since }: { since: string }) {
  return (
    <time dateTime={since} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-warning/12 px-2.5 py-0.5 text-xs font-medium text-warning">
      <Clock className="size-3" aria-hidden />
      {timeAgo(since)}
    </time>
  );
}

function QueueEmpty({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <span className="grid size-10 place-items-center rounded-xl bg-success/12 text-success">
        <BadgeCheck className="size-5" aria-hidden />
      </span>
      <p className="mt-3 text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading overview">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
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
