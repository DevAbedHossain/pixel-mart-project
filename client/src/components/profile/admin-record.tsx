"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Archive, CheckCircle2, Clock, Package, Store, Users, XCircle } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorCard } from "@/components/purchases/purchases-view";
import { Panel, StatCard } from "@/components/seller/parts";
import { getAdminProfile, type AdminActivityItem, type AdminProfile } from "@/lib/admin-api";
import { formatDate, initials, timeAgo } from "@/lib/format";
import { cn } from "cn";

export type AdminRecordState = { state: "loading" } | { state: "ready"; data: AdminProfile } | { state: "error"; message: string };

const ADMIN = "/dashboard/admin";
const n = (value: number) => value.toLocaleString("en-US");

/** Loads the signed-in admin's moderation record from GET /admin/profile. */
export function useAdminRecord() {
  const [load, setLoad] = useState<AdminRecordState>({ state: "loading" });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stopped = false;
    void getAdminProfile().then((result) => {
      if (stopped) return;
      setLoad(result.ok ? { state: "ready", data: result.data } : { state: "error", message: result.message });
    });
    return () => {
      stopped = true;
    };
  }, [round]);

  return { load, retry: () => setRound((x) => x + 1) };
}

/** Four counts of what this admin has decided. */
export function AdminActivityStats({ load, retry }: { load: AdminRecordState; retry: () => void }) {
  if (load.state === "error") return <ErrorCard message={load.message} onRetry={retry} />;
  if (load.state === "loading") {
    return (
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" aria-busy="true" aria-label="Loading moderation record">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
    );
  }

  const { products, applications, lastActiveAt } = load.data.activity;
  return (
    <section aria-labelledby="record-heading">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="record-heading" className="font-sans text-lg font-semibold tracking-normal">
          Your moderation record
        </h2>
        <p className="text-sm text-muted-foreground">
          {lastActiveAt ? `Last decision ${timeAgo(lastActiveAt)}` : "No decisions yet"}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard icon={Package} label="Products reviewed" value={n(products.reviewed)} />
        <StatCard
          icon={CheckCircle2}
          label="Products approved"
          value={n(products.approved)}
          hint={`${n(products.rejected)} rejected · ${n(products.archived)} archived`}
          tone="success"
        />
        <StatCard icon={Store} label="Applications reviewed" value={n(applications.reviewed)} />
        <StatCard
          icon={Users}
          label="Sellers approved"
          value={n(applications.approved)}
          hint={`${n(applications.rejected)} rejected`}
          tone="success"
        />
      </dl>
    </section>
  );
}

/** Side card: work still waiting for any admin. */
export function WaitingCard({ load }: { load: AdminRecordState }) {
  if (load.state !== "ready") return null;
  const { products, applications } = load.data.waiting;
  const rows = [
    { label: "Products to review", count: products, href: `${ADMIN}/products?status=pending` },
    { label: "Seller applications", count: applications, href: `${ADMIN}/sellers` },
  ];

  return (
    <section aria-labelledby="waiting-heading" className="rounded-2xl border bg-card p-5 sm:p-6">
      <h2 id="waiting-heading" className="flex items-center gap-2 font-sans text-lg font-semibold tracking-normal">
        <Clock className="size-5 text-primary" aria-hidden /> Waiting for review
      </h2>
      <ul className="mt-4 space-y-2">
        {rows.map((row) => (
          <li key={row.label}>
            <Link
              href={row.href}
              className="flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span className="flex-1">{row.label}</span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
                  row.count ? "bg-warning/15 text-warning" : "bg-muted text-muted-foreground"
                )}
              >
                {n(row.count)}
              </span>
              <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const DECISION = {
  approved: { label: "Approved", icon: CheckCircle2, className: "bg-success/12 text-success" },
  rejected: { label: "Rejected", icon: XCircle, className: "bg-destructive/10 text-destructive" },
  archived: { label: "Archived", icon: Archive, className: "bg-muted text-muted-foreground" },
} as const;

/** The admin's last decisions, and the other admins on the platform. */
export function AdminRecentAndTeam({ load }: { load: AdminRecordState }) {
  if (load.state !== "ready") return null;
  const { recent, team, account } = load.data;

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_22rem] xl:items-start">
      <Panel id="recent-decisions" title="Recent decisions" description="Your last 10 product and seller decisions">
        {recent.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-muted-foreground">
            Decisions you make on products and seller applications will show here.
          </p>
        ) : (
          <ul className="divide-y">
            {recent.map((item) => (
              <DecisionRow key={`${item.kind}-${item.id}`} item={item} />
            ))}
          </ul>
        )}
      </Panel>

      <Panel id="admin-team" title="Admin team" description={`${team.length} ${team.length === 1 ? "admin" : "admins"} on PixelMart`}>
        <ul className="divide-y">
          {team.map((member) => (
            <li key={member.id} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
              <Avatar className="size-9 border">
                {member.image && <AvatarImage src={member.image} alt="" className="object-cover" />}
                <AvatarFallback>{initials(member.name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {member.name}
                  {member.id === account.id && <span className="ml-1.5 text-xs font-normal text-muted-foreground">(you)</span>}
                </p>
                <p className="text-xs text-muted-foreground">Admin since {formatDate(member.joinedAt)}</p>
              </div>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

function DecisionRow({ item }: { item: AdminActivityItem }) {
  const decision = DECISION[item.decision];
  const Icon = decision.icon;
  const KindIcon = item.kind === "product" ? Package : Store;
  const href = item.kind === "product" ? `${ADMIN}/products/${item.id}` : `${ADMIN}/sellers?status=all`;

  return (
    <li className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-primary" aria-hidden>
        <KindIcon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <Link href={href} className="block truncate text-sm font-medium hover:underline">
          {item.title}
        </Link>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {item.kind === "product" ? `Product by ${item.subtitle}` : `Seller application from ${item.subtitle}`}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", decision.className)}>
          <Icon className="size-3" aria-hidden />
          {decision.label}
        </span>
        <time dateTime={item.at} className="text-xs text-muted-foreground">
          {timeAgo(item.at)}
        </time>
      </div>
    </li>
  );
}
