"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CircleCheck, Clock, LayoutDashboard, RefreshCw, ShieldCheck, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApplicationForm } from "@/components/seller/application-form";
import type { Category } from "@/lib/api";
import { authClient, type SessionUser } from "@/lib/auth-client";
import { getMyApplication, type MyApplication, type SellerApplication } from "@/lib/client-api";
import { cn } from "@/lib/utils";

const NEXT = encodeURIComponent("/become-seller");

/**
 * The right-hand card of Become a Seller. What it shows depends on who is looking:
 * guest → log in prompt · buyer → form or application status · seller/admin → their dashboard.
 */
export function BecomeSellerPanel({ categories }: { categories: Category[] }) {
  const { data: session, isPending, refetch } = authClient.useSession();
  const user = session?.user as SessionUser | undefined;

  const [mine, setMine] = useState<MyApplication | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reapplying, setReapplying] = useState(false);

  const load = useCallback(
    () =>
      getMyApplication().then((result) => {
        if (result.ok) {
          setMine(result.data);
          setLoadError(null);
        } else {
          setLoadError(result.message);
        }
      }),
    []
  );

  const userId = user?.id;
  useEffect(() => {
    if (userId) void load();
  }, [userId, load]);

  // Approved since the session was created: refresh it so the navbar shows the seller dashboard.
  useEffect(() => {
    if (mine?.role === "seller" && user?.role === "buyer") void refetch();
  }, [mine?.role, user?.role, refetch]);

  let content: React.ReactNode;

  if (isPending || (user && !mine && !loadError)) {
    content = <PanelSkeleton />;
  } else if (!user) {
    content = (
      <Notice
        icon={<ShieldCheck className="size-6" aria-hidden />}
        title="Log in to apply"
        text="Applications are linked to your PixelMart account. Log in or create a free buyer account first. It takes a minute."
      >
        <Button asChild size="lg" className="h-11 sm:flex-1">
          <Link href={`/login?next=${NEXT}`}>Log in</Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="h-11 sm:flex-1">
          <Link href={`/register?next=${NEXT}`}>Create account</Link>
        </Button>
      </Notice>
    );
  } else if (loadError) {
    content = (
      <Notice icon={<XCircle className="size-6" aria-hidden />} tone="danger" title="Couldn't load your application" text={loadError}>
        <Button size="lg" variant="outline" className="h-11" onClick={() => void load()}>
          <RefreshCw aria-hidden /> Try again
        </Button>
      </Notice>
    );
  } else if (mine!.role === "admin") {
    content = (
      <Notice
        icon={<ShieldCheck className="size-6" aria-hidden />}
        title="You're signed in as an admin"
        text="Admins review seller applications instead of submitting them."
      >
        <Button asChild size="lg" className="h-11">
          <Link href="/dashboard/admin/sellers">
            <LayoutDashboard aria-hidden /> Review applications
          </Link>
        </Button>
      </Notice>
    );
  } else if (mine!.role === "seller") {
    content = (
      <Notice
        icon={<CircleCheck className="size-6" aria-hidden />}
        tone="success"
        title="You're already a seller"
        text={
          mine!.application
            ? `Your store "${mine!.application.storeName}" is approved. Add products from your seller dashboard.`
            : "Add and manage your products from your seller dashboard."
        }
      >
        <Button asChild size="lg" className="h-11">
          <Link href="/dashboard/seller">
            <LayoutDashboard aria-hidden /> Go to seller dashboard
          </Link>
        </Button>
      </Notice>
    );
  } else if (mine!.application && !(mine!.application.status === "rejected" && reapplying)) {
    content = <StatusCard application={mine!.application} onReapply={() => setReapplying(true)} />;
  } else {
    content = (
      <div>
        <h2 className="font-sans text-xl font-semibold tracking-normal">
          {reapplying ? "Apply again" : "Seller application"}
        </h2>
        <p className="mt-1.5 mb-6 text-sm text-muted-foreground">
          {reapplying
            ? "We've filled in your last answers. Update what the reviewer asked for."
            : `Applying as ${user.name}. All fields except the optional ones are required.`}
        </p>
        <ApplicationForm
          categories={categories}
          previous={reapplying ? mine!.application : null}
          onSubmitted={(result) => {
            setMine(result);
            setReapplying(false);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      </div>
    );
  }

  return (
    <div className="rounded-3xl border bg-card p-6 shadow-sm sm:p-8" aria-live="polite">
      {content}
    </div>
  );
}

const STATUS = {
  pending: {
    label: "Pending review",
    icon: Clock,
    badge: "bg-warning/15 text-warning",
    text: "An admin will review your application soon. Seller features unlock as soon as it's approved.",
  },
  approved: {
    label: "Approved",
    icon: CircleCheck,
    badge: "bg-success/15 text-success",
    text: "Your application was approved.",
  },
  rejected: {
    label: "Not approved",
    icon: XCircle,
    badge: "bg-destructive/10 text-destructive",
    text: "Your application wasn't approved this time. You can update it and apply again.",
  },
} as const;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

function StatusCard({ application, onReapply }: { application: SellerApplication; onReapply: () => void }) {
  const status = STATUS[application.status];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-sans text-xl font-semibold tracking-normal">Your application</h2>
        <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold", status.badge)}>
          <status.icon className="size-4" aria-hidden /> {status.label}
        </span>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{status.text}</p>

      {application.status === "rejected" && application.rejectionReason && (
        <div className="mt-5 rounded-xl border border-destructive/30 bg-destructive/5 p-4">
          <p className="text-sm font-semibold">Reviewer&apos;s note</p>
          <p className="mt-1 text-sm text-muted-foreground">{application.rejectionReason}</p>
        </div>
      )}

      <dl className="mt-6 divide-y rounded-xl border text-sm">
        <Row label="Store name" value={application.storeName} />
        <Row label="Phone" value={application.phone} />
        {application.portfolioUrl && (
          <Row
            label="Portfolio"
            value={
              <a href={application.portfolioUrl} target="_blank" rel="noreferrer" className="break-all text-primary underline-offset-4 hover:underline">
                {application.portfolioUrl}
              </a>
            }
          />
        )}
        <Row label="Submitted" value={formatDate(application.submittedAt)} />
        {application.reviewedAt && <Row label="Reviewed" value={formatDate(application.reviewedAt)} />}
        <div className="px-4 py-3">
          <dt className="text-muted-foreground">Description</dt>
          <dd className="mt-1 whitespace-pre-line">{application.storeDescription}</dd>
        </div>
      </dl>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        {application.status === "rejected" && (
          <Button size="lg" className="h-11 sm:flex-1" onClick={onReapply}>
            <RefreshCw aria-hidden /> Apply again
          </Button>
        )}
        <Button asChild size="lg" variant="outline" className="h-11 sm:flex-1">
          <Link href="/explore">Keep browsing</Link>
        </Button>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-3">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right font-medium">{value}</dd>
    </div>
  );
}

function Notice({
  icon,
  title,
  text,
  tone = "primary",
  children,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  tone?: "primary" | "success" | "danger";
  children: React.ReactNode;
}) {
  const toneClass = {
    primary: "bg-accent text-primary",
    success: "bg-success/15 text-success",
    danger: "bg-destructive/10 text-destructive",
  }[tone];

  return (
    <div className="py-4 text-center sm:py-8">
      <span className={cn("mx-auto grid size-14 place-items-center rounded-2xl", toneClass)}>{icon}</span>
      <h2 className="mt-5 font-sans text-xl font-semibold tracking-normal">{title}</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">{text}</p>
      <div className="mx-auto mt-7 flex max-w-sm flex-col gap-3 sm:flex-row sm:justify-center">{children}</div>
    </div>
  );
}

function PanelSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-4 w-72 max-w-full" />
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-11 w-full" />
        </div>
      ))}
      <Skeleton className="h-11 w-full" />
    </div>
  );
}
