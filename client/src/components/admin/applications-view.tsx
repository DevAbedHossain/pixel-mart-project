"use client";

import { useEffect, useState } from "react";
import {
  Ban,
  CalendarDays,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Loader2,
  Mail,
  Phone,
  Store,
  UserRound,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { Fact, FilterTabs, ListSkeleton, ResultsLine, SearchBox, UserAvatar } from "@/components/admin/list-parts";
import { EmptyCard, ErrorCard, Pager } from "@/components/purchases/purchases-view";
import {
  decideApplication,
  getApplications,
  type Applicant,
  type ApplicationsData,
  type ApplicationsQuery,
  type ApplicationStatus,
} from "@/lib/admin-api";
import type { PageMeta } from "@/lib/client-api";
import { formatDate, formatDateTime, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

type Load = { state: "loading" } | { state: "ready"; data: ApplicationsData; meta: PageMeta } | { state: "error"; message: string };

const BASE = "/dashboard/admin/sellers";

function hrefFor(query: ApplicationsQuery): string {
  const params = new URLSearchParams();
  if (query.status !== "pending") params.set("status", query.status);
  if (query.search) params.set("search", query.search);
  if (query.page > 1) params.set("page", String(query.page));
  const text = params.toString();
  return text ? `${BASE}?${text}` : BASE;
}

const TABS: { label: string; status: ApplicationsQuery["status"] }[] = [
  { label: "Pending", status: "pending" },
  { label: "Approved", status: "approved" },
  { label: "Rejected", status: "rejected" },
  { label: "All", status: "all" },
];

const EMPTY_TEXT: Record<ApplicationsQuery["status"], [string, string]> = {
  pending: ["Nothing to review", "New seller applications show here. You're all caught up."],
  approved: ["No approved applications", "Applications you approve show here."],
  rejected: ["No rejected applications", "Applications you reject show here with the reason."],
  all: ["No applications yet", "Buyers apply from the Become a Seller page."],
};

/** Seller Applications (brief): review applications and approve (role becomes seller) or reject them. */
export function ApplicationsView({ query }: { query: ApplicationsQuery }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [round, setRound] = useState(0);
  const [open, setOpen] = useState<Applicant | null>(null);

  useEffect(() => {
    let stopped = false;
    void getApplications(query).then((result) => {
      if (stopped) return;
      if (result.ok) {
        setLoad({ state: "ready", data: result.data, meta: result.meta ?? { total: 0, page: 1, totalPages: 0, pageSize: 12 } });
      } else setLoad({ state: "error", message: result.message });
    });
    return () => {
      stopped = true;
    };
  }, [query, round]);

  const reload = () => setRound((n) => n + 1);
  const counts = load.state === "ready" ? load.data.counts : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <FilterTabs
          label="Filter applications"
          tabs={TABS.map((tab) => ({
            label: tab.label,
            href: hrefFor({ search: query.search, status: tab.status, page: 1 }),
            active: query.status === tab.status,
            count: counts ? (tab.status === "all" ? counts.all : counts[tab.status]) : undefined,
          }))}
        />
        <SearchBox
          id="application-search"
          label="Search applications by name, email or store"
          placeholder="Search name, email or store"
          value={query.search}
          hrefFor={(search) => hrefFor({ ...query, search, page: 1 })}
        />
      </div>

      {load.state === "ready" && query.search && (
        <ResultsLine total={load.meta.total} noun={["application", "applications"]} search={query.search} clearHref={hrefFor({ status: query.status, page: 1 })} />
      )}

      {load.state === "loading" && <ListSkeleton label="Loading applications" />}
      {load.state === "error" && <ErrorCard message={load.message} onRetry={reload} />}
      {load.state === "ready" &&
        (load.data.items.length === 0 ? (
          <EmptyCard
            icon={Store}
            title={query.search ? "No matching applications" : EMPTY_TEXT[query.status][0]}
            text={query.search ? "Try another name, email or store name." : EMPTY_TEXT[query.status][1]}
          />
        ) : (
          <>
            {/* Desktop: table */}
            <div className="hidden overflow-hidden rounded-2xl border bg-card lg:block">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-5">Applicant</TableHead>
                    <TableHead>Store</TableHead>
                    <TableHead>Categories</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="pr-5 text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {load.data.items.map((row) => (
                    <TableRow key={row.userId}>
                      <TableCell className="py-3 pl-5">
                        <div className="flex items-center gap-3">
                          <UserAvatar user={row} />
                          <div className="min-w-0">
                            <p className="max-w-52 truncate font-medium">{row.name}</p>
                            <p className="max-w-52 truncate text-xs text-muted-foreground">{row.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-56">
                        <p className="truncate font-medium">{row.application.storeName}</p>
                        <p className="truncate text-xs text-muted-foreground">{row.application.storeDescription}</p>
                      </TableCell>
                      <TableCell className="max-w-48 truncate text-muted-foreground">
                        {row.categoryNames.length ? row.categoryNames.join(", ") : "Not chosen"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground" title={formatDateTime(row.application.submittedAt)}>
                        {formatDate(row.application.submittedAt)}
                      </TableCell>
                      <TableCell>
                        <ApplicationBadge status={row.application.status} />
                        {row.accountStatus === "blocked" && <BlockedNote />}
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        <Button size="sm" variant={row.application.status === "pending" ? "default" : "outline"} onClick={() => setOpen(row)}>
                          {row.application.status === "pending" ? "Review" : "View"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Phone and tablet: cards */}
            <ul className="space-y-3 lg:hidden">
              {load.data.items.map((row) => (
                <li key={row.userId} className="rounded-2xl border bg-card p-4">
                  <div className="flex items-start gap-3">
                    <UserAvatar user={row} large />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{row.application.storeName}</p>
                      <p className="truncate text-sm text-muted-foreground">
                        {row.name} · {row.email}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <ApplicationBadge status={row.application.status} />
                        {row.accountStatus === "blocked" && <BlockedNote />}
                        <span className="text-muted-foreground">Sent {formatDate(row.application.submittedAt)}</span>
                      </div>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant={row.application.status === "pending" ? "default" : "outline"}
                    className="mt-3 w-full"
                    onClick={() => setOpen(row)}
                  >
                    {row.application.status === "pending" ? "Review application" : "View application"}
                  </Button>
                </li>
              ))}
            </ul>

            <Pager meta={load.meta} hrefFor={(page) => hrefFor({ ...query, page })} />
          </>
        ))}

      <Dialog open={open !== null} onOpenChange={(isOpen) => !isOpen && setOpen(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          {open && (
            <ReviewPanel
              key={open.userId}
              applicant={open}
              onDecided={() => {
                setOpen(null);
                reload();
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ---------- Badges ---------- */

const BADGE: Record<ApplicationStatus, { label: string; icon: React.ElementType; className: string }> = {
  pending: { label: "Pending", icon: Clock3, className: "bg-warning/12 text-warning" },
  approved: { label: "Approved", icon: CheckCircle2, className: "bg-success/12 text-success" },
  rejected: { label: "Rejected", icon: XCircle, className: "bg-destructive/10 text-destructive" },
};

function ApplicationBadge({ status }: { status: ApplicationStatus }) {
  const { label, icon: Icon, className } = BADGE[status];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium", className)}>
      <Icon className="size-3" aria-hidden /> {label}
    </span>
  );
}

function BlockedNote() {
  return (
    <span className="ml-1.5 inline-flex items-center gap-1 text-xs text-destructive">
      <Ban className="size-3" aria-hidden /> Account blocked
    </span>
  );
}

/* ---------- Review dialog ---------- */

const REASON_MIN = 5;
const REASON_MAX = 500;

function ReviewPanel({ applicant, onDecided }: { applicant: Applicant; onDecided: () => void }) {
  const app = applicant.application;
  const [mode, setMode] = useState<"view" | "reject">("view");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pending = app.status === "pending";
  const blocked = applicant.accountStatus === "blocked";
  const notBuyer = applicant.role !== "buyer";
  const canDecide = pending && !blocked && !notBuyer;
  const trimmed = reason.trim();

  async function decide(decision: "approved" | "rejected") {
    setError(null);
    if (decision === "rejected" && (trimmed.length < REASON_MIN || trimmed.length > REASON_MAX)) {
      setError(`Write a reason of ${REASON_MIN}–${REASON_MAX} characters. The applicant will see it.`);
      return;
    }
    setBusy(decision === "approved" ? "approve" : "reject");
    const result = await decideApplication(
      applicant.userId,
      decision === "approved" ? { status: "approved" } : { status: "rejected", reason: trimmed },
    );
    setBusy(null);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success(
      decision === "approved"
        ? `${applicant.name} is now a seller and can open the seller dashboard.`
        : `Application from ${app.storeName} rejected. ${applicant.name} can see the reason and apply again.`,
    );
    onDecided();
  }

  return (
    <>
      <DialogHeader>
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary">
            <Store className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 text-left">
            <DialogTitle className="truncate font-sans text-lg tracking-normal">{app.storeName}</DialogTitle>
            <DialogDescription>
              Sent {formatDate(app.submittedAt)} · {timeAgo(app.submittedAt)}
            </DialogDescription>
          </div>
        </div>
      </DialogHeader>

      <div className="space-y-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <ApplicationBadge status={app.status} />
          {blocked && <BlockedNote />}
        </div>

        <section aria-label="Store">
          <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">About the store</h3>
          <p className="mt-1.5 leading-relaxed whitespace-pre-line">{app.storeDescription}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {applicant.categoryNames.length ? (
              applicant.categoryNames.map((name) => (
                <span key={name} className="rounded-full bg-muted px-2.5 py-0.5 text-xs">
                  {name}
                </span>
              ))
            ) : (
              <span className="text-xs text-muted-foreground">No categories chosen</span>
            )}
          </div>
        </section>

        <dl className="space-y-2.5 rounded-xl border p-4">
          <Fact icon={UserRound} label="Applicant" value={applicant.name} />
          <Fact icon={Mail} label="Email" value={applicant.email} />
          <Fact icon={Phone} label="Store phone" value={app.phone} />
          <Fact
            icon={ExternalLink}
            label="Portfolio"
            muted={!app.portfolioUrl}
            value={
              app.portfolioUrl ? (
                <a href={app.portfolioUrl} target="_blank" rel="noopener noreferrer nofollow" className="text-primary hover:underline">
                  {app.portfolioUrl.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
                </a>
              ) : (
                "Not added"
              )
            }
          />
          <Fact icon={CalendarDays} label="Member since" value={formatDate(applicant.joinedAt)} />
        </dl>

        {!pending && (
          <div className={cn("rounded-xl p-3", app.status === "approved" ? "bg-success/10" : "bg-destructive/8")}>
            <p className="font-medium">
              {app.status === "approved" ? "Approved" : "Rejected"}
              {app.reviewedAt && ` on ${formatDate(app.reviewedAt)}`}
              {applicant.reviewedBy && ` by ${applicant.reviewedBy.name}`}
            </p>
            {app.status === "rejected" && app.rejectionReason && (
              <p className="mt-1 text-muted-foreground">
                <span className="text-foreground">Reason:</span> {app.rejectionReason}
              </p>
            )}
          </div>
        )}

        {pending && blocked && (
          <p className="rounded-lg bg-destructive/8 p-3 text-xs">This account is blocked. Unblock it from Users before deciding.</p>
        )}
        {pending && !blocked && notBuyer && (
          <p className="rounded-lg bg-warning/10 p-3 text-xs">
            This account is already {applicant.role === "admin" ? "an admin" : "a seller"}, so this application can&apos;t be decided.
          </p>
        )}

        {canDecide && mode === "reject" && (
          <div className="space-y-2">
            <Label htmlFor="reject-reason">Reason for rejecting</Label>
            <Textarea
              id="reject-reason"
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                setError(null);
              }}
              maxLength={REASON_MAX}
              rows={4}
              autoFocus
              placeholder="For example: The store description doesn't say what you will sell. Add details and apply again."
              aria-describedby="reject-help"
              aria-invalid={error ? true : undefined}
            />
            <p id="reject-help" className={cn("flex justify-between gap-3 text-xs", error ? "text-destructive" : "text-muted-foreground")}>
              <span>{error ?? "The applicant sees this reason and can apply again."}</span>
              <span className="tabular-nums text-muted-foreground">
                {trimmed.length}/{REASON_MAX}
              </span>
            </p>
          </div>
        )}

        {canDecide && mode === "view" && (
          <p className="text-xs text-muted-foreground">Approving makes {applicant.name} a seller straight away. They can then list products for review.</p>
        )}
      </div>

      {canDecide && (
        <DialogFooter className="gap-2">
          {mode === "view" ? (
            <>
              <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setMode("reject")} disabled={busy !== null}>
                <XCircle aria-hidden /> Reject
              </Button>
              <Button onClick={() => decide("approved")} disabled={busy !== null}>
                {busy === "approve" ? <Loader2 className="animate-spin" aria-hidden /> : <CheckCircle2 aria-hidden />} Approve seller
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                onClick={() => {
                  setMode("view");
                  setError(null);
                }}
                disabled={busy !== null}
              >
                Back
              </Button>
              <Button variant="destructive" onClick={() => decide("rejected")} disabled={busy !== null}>
                {busy === "reject" && <Loader2 className="animate-spin" aria-hidden />} Reject application
              </Button>
            </>
          )}
        </DialogFooter>
      )}
    </>
  );
}
