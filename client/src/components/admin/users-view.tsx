"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Ban,
  CalendarDays,
  Eye,
  Loader2,
  Mail,
  MoreHorizontal,
  Phone,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  UserCog,
  UserRoundCheck,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyCard, ErrorCard, Pager } from "@/components/purchases/purchases-view";
import {
  changeUserRole,
  changeUserStatus,
  getUser,
  getUsers,
  ROLE_NAME,
  USER_ROLES,
  type UserDetails,
  type UserRole,
  type UserRow,
  type UsersData,
  type UsersQuery,
} from "@/lib/admin-api";
import { authClient } from "@/lib/auth-client";
import type { PageMeta } from "@/lib/client-api";
import { formatDate, formatPrice, initials, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

type Load = { state: "loading" } | { state: "ready"; data: UsersData; meta: PageMeta } | { state: "error"; message: string };
type Action = { kind: "details" | "role" | "block" | "unblock"; user: UserRow } | null;

const BASE = "/dashboard/admin/users";

function hrefFor(query: UsersQuery): string {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.role) params.set("role", query.role);
  if (query.status) params.set("status", query.status);
  if (query.page > 1) params.set("page", String(query.page));
  const text = params.toString();
  return text ? `${BASE}?${text}` : BASE;
}

/** Filter tabs: role tabs and the Blocked tab are separate filters, but one tab is shown active at a time. */
const TABS: { label: string; role?: UserRole; status?: "blocked"; count: keyof UsersData["counts"] }[] = [
  { label: "All", count: "all" },
  { label: "Buyers", role: "buyer", count: "buyer" },
  { label: "Sellers", role: "seller", count: "seller" },
  { label: "Admins", role: "admin", count: "admin" },
  { label: "Blocked", status: "blocked", count: "blocked" },
];

/** User Management (brief): table of accounts with View Details, Change Role, Block and Unblock. */
export function UsersView({ query }: { query: UsersQuery }) {
  const { data: session } = authClient.useSession();
  const myId = session?.user.id;
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [round, setRound] = useState(0);
  const [action, setAction] = useState<Action>(null);

  useEffect(() => {
    let stopped = false;
    void getUsers(query).then((result) => {
      if (stopped) return;
      if (result.ok) {
        setLoad({ state: "ready", data: result.data, meta: result.meta ?? { total: 0, page: 1, totalPages: 0, pageSize: 10 } });
      } else setLoad({ state: "error", message: result.message });
    });
    return () => {
      stopped = true;
    };
  }, [query, round]);

  const reload = () => setRound((n) => n + 1);
  const done = () => {
    setAction(null);
    reload();
  };
  const counts = load.state === "ready" ? load.data.counts : null;
  const filtered = Boolean(query.search || query.role || query.status);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <nav aria-label="Filter users" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
          {TABS.map((tab) => {
            const active = query.role === tab.role && (query.status === "blocked") === (tab.status === "blocked");
            return (
              <Link
                key={tab.label}
                href={hrefFor({ search: query.search, role: tab.role, status: tab.status, page: 1 })}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
                  active ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
                )}
              >
                {tab.label}
                {counts && (
                  <span className={cn("text-xs tabular-nums", active ? "text-primary-foreground/80" : "text-muted-foreground")}>
                    {counts[tab.count]}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <SearchBox query={query} />
      </div>

      {load.state === "ready" && filtered && (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {load.meta.total === 1 ? "1 account" : `${load.meta.total} accounts`}
          {query.search && (
            <>
              {" "}
              matching <span className="font-medium text-foreground">&ldquo;{query.search}&rdquo;</span>
            </>
          )}
          .{" "}
          <Link href={BASE} className="font-medium text-primary hover:underline">
            Clear filters
          </Link>
        </p>
      )}

      {load.state === "loading" && <ListSkeleton />}
      {load.state === "error" && <ErrorCard message={load.message} onRetry={reload} />}
      {load.state === "ready" &&
        (load.data.items.length === 0 ? (
          <EmptyCard
            icon={Users}
            title={filtered ? "No matching accounts" : "No accounts yet"}
            text={filtered ? "Try another name, email or filter." : "Accounts show here as people sign up."}
          />
        ) : (
          <>
            {/* Desktop: table with the brief's columns */}
            <div className="hidden overflow-hidden rounded-2xl border bg-card lg:block">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-5">Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Account status</TableHead>
                    <TableHead>Registered</TableHead>
                    <TableHead className="pr-5 text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {load.data.items.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="py-3 pl-5">
                        <div className="flex items-center gap-3">
                          <UserAvatar user={user} />
                          <button
                            type="button"
                            onClick={() => setAction({ kind: "details", user })}
                            className="max-w-56 truncate text-left font-medium hover:underline focus-visible:underline focus-visible:outline-none"
                          >
                            {user.name}
                          </button>
                          {user.id === myId && <span className="text-xs text-muted-foreground">(you)</span>}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-64 truncate text-muted-foreground">{user.email}</TableCell>
                      <TableCell>
                        <RoleBadge user={user} />
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={user.status} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">{formatDate(user.createdAt)}</TableCell>
                      <TableCell className="pr-5 text-right">
                        <Actions user={user} isSelf={user.id === myId} onAction={(kind) => setAction({ kind, user })} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Phone and tablet: cards */}
            <ul className="space-y-3 lg:hidden">
              {load.data.items.map((user) => (
                <li key={user.id} className="rounded-2xl border bg-card p-4">
                  <div className="flex items-start gap-3">
                    <UserAvatar user={user} large />
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => setAction({ kind: "details", user })}
                        className="block max-w-full truncate text-left font-medium hover:underline"
                      >
                        {user.name}
                        {user.id === myId && <span className="ml-1 text-xs font-normal text-muted-foreground">(you)</span>}
                      </button>
                      <p className="truncate text-sm text-muted-foreground">{user.email}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <RoleBadge user={user} />
                        <StatusBadge status={user.status} />
                        <span className="text-muted-foreground">Joined {formatDate(user.createdAt)}</span>
                      </div>
                    </div>
                    <Actions user={user} isSelf={user.id === myId} onAction={(kind) => setAction({ kind, user })} />
                  </div>
                </li>
              ))}
            </ul>

            <Pager meta={load.meta} hrefFor={(page) => hrefFor({ ...query, page })} />
          </>
        ))}

      <DetailsDialog
        user={action?.kind === "details" ? action.user : null}
        onClose={() => setAction(null)}
        onAction={(kind, user) => setAction({ kind, user })}
      />
      <RoleDialog user={action?.kind === "role" ? action.user : null} onClose={() => setAction(null)} onDone={done} />
      <BlockDialog
        action={action?.kind === "block" || action?.kind === "unblock" ? { kind: action.kind, user: action.user } : null}
        onClose={() => setAction(null)}
        onDone={done}
      />
    </div>
  );
}

/* ---------- Search ---------- */

function SearchBox({ query }: { query: UsersQuery }) {
  const router = useRouter();
  const [text, setText] = useState(query.search ?? "");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(hrefFor({ ...query, search: text.trim() || undefined, page: 1 }));
  }

  return (
    <form role="search" onSubmit={submit} className="relative w-full xl:w-80">
      <label htmlFor="user-search" className="sr-only">
        Search users by name or email
      </label>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        id="user-search"
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Search name or email"
        maxLength={100}
        className="h-10 bg-card pr-9 pl-9"
      />
      {text && (
        <button
          type="button"
          onClick={() => {
            setText("");
            if (query.search) router.push(hrefFor({ ...query, search: undefined, page: 1 }));
          }}
          className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:text-foreground"
          aria-label="Clear search"
        >
          <X className="size-4" aria-hidden />
        </button>
      )}
    </form>
  );
}

/* ---------- Row pieces ---------- */

function UserAvatar({ user, large }: { user: Pick<UserRow, "name" | "image">; large?: boolean }) {
  return (
    <Avatar className={cn("shrink-0 border", large ? "size-11" : "size-9")}>
      {user.image && <AvatarImage src={user.image} alt="" className="object-cover" />}
      <AvatarFallback className="text-xs">{initials(user.name)}</AvatarFallback>
    </Avatar>
  );
}

const ROLE_STYLE: Record<UserRole, string> = {
  buyer: "bg-muted text-foreground",
  seller: "bg-accent text-primary",
  admin: "bg-primary text-primary-foreground",
};

function RoleBadge({ user }: { user: Pick<UserRow, "role" | "application"> }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", ROLE_STYLE[user.role])}>{ROLE_NAME[user.role]}</span>
      {user.role === "buyer" && user.application === "pending" && (
        <span className="text-xs text-warning" title="Applied to become a seller">
          Applied to sell
        </span>
      )}
    </span>
  );
}

function StatusBadge({ status }: { status: UserRow["status"] }) {
  return status === "blocked" ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-medium text-destructive">
      <Ban className="size-3" aria-hidden /> Blocked
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-success/12 px-2.5 py-0.5 text-xs font-medium text-success">
      <ShieldCheck className="size-3" aria-hidden /> Active
    </span>
  );
}

function Actions({
  user,
  isSelf,
  onAction,
}: {
  user: UserRow;
  isSelf: boolean;
  onAction: (kind: "details" | "role" | "block" | "unblock") => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8 shrink-0" aria-label={`Actions for ${user.name}`}>
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onAction("details")}>
          <Eye aria-hidden /> View details
        </DropdownMenuItem>
        {isSelf ? (
          <p className="px-2 py-1.5 text-xs text-muted-foreground">You can&apos;t change your own role or status.</p>
        ) : (
          <>
            <DropdownMenuItem onSelect={() => onAction("role")}>
              <UserCog aria-hidden /> Change role
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {user.status === "blocked" ? (
              <DropdownMenuItem onSelect={() => onAction("unblock")}>
                <UserRoundCheck aria-hidden /> Unblock
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem variant="destructive" onSelect={() => onAction("block")}>
                <Ban aria-hidden /> Block
              </DropdownMenuItem>
            )}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/* ---------- View details ---------- */

type DetailsLoad = { state: "loading" } | { state: "ready"; user: UserDetails } | { state: "error"; message: string };

function DetailsDialog({
  user,
  onClose,
  onAction,
}: {
  user: UserRow | null;
  onClose: () => void;
  onAction: (kind: "role" | "block" | "unblock", user: UserRow) => void;
}) {
  return (
    <Dialog open={user !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {user && <DetailsBody key={user.id} row={user} onAction={onAction} />}
      </DialogContent>
    </Dialog>
  );
}

function DetailsBody({ row, onAction }: { row: UserRow; onAction: (kind: "role" | "block" | "unblock", user: UserRow) => void }) {
  const [load, setLoad] = useState<DetailsLoad>({ state: "loading" });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stopped = false;
    void getUser(row.id).then((result) => {
      if (stopped) return;
      setLoad(result.ok ? { state: "ready", user: result.data } : { state: "error", message: result.message });
    });
    return () => {
      stopped = true;
    };
  }, [row.id, round]);

  return (
    <>
      <DialogHeader>
        <div className="flex items-center gap-3">
          <UserAvatar user={row} large />
          <div className="min-w-0 text-left">
            <DialogTitle className="truncate font-sans text-lg tracking-normal">{row.name}</DialogTitle>
            <DialogDescription className="truncate">{row.email}</DialogDescription>
          </div>
        </div>
      </DialogHeader>

      {load.state === "loading" && (
        <div className="space-y-3" aria-busy="true" aria-label="Loading details">
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
        </div>
      )}
      {load.state === "error" && <ErrorCard message={load.message} onRetry={() => setRound((n) => n + 1)} />}
      {load.state === "ready" && <DetailsFacts user={load.user} />}

      {load.state === "ready" && !load.user.isSelf && (
        <DialogFooter className="gap-2 sm:justify-start">
          <Button variant="outline" onClick={() => onAction("role", load.user)}>
            <UserCog aria-hidden /> Change role
          </Button>
          {load.user.status === "blocked" ? (
            <Button variant="outline" onClick={() => onAction("unblock", load.user)}>
              <UserRoundCheck aria-hidden /> Unblock
            </Button>
          ) : (
            <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => onAction("block", load.user)}>
              <Ban aria-hidden /> Block
            </Button>
          )}
        </DialogFooter>
      )}
    </>
  );
}

function DetailsFacts({ user }: { user: UserDetails }) {
  const app = user.sellerApplication;
  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <RoleBadge user={user} />
        <StatusBadge status={user.status} />
      </div>

      <dl className="space-y-2.5 rounded-xl border p-4">
        <Fact icon={Mail} label="Email" value={user.email} />
        <Fact icon={Phone} label="Phone" value={user.phone ?? "Not added"} muted={!user.phone} />
        <Fact icon={CalendarDays} label="Registered" value={formatDate(user.createdAt)} />
        <Fact
          icon={ShieldCheck}
          label="Last active"
          value={user.lastActiveAt ? `${timeAgo(user.lastActiveAt)} · ${user.activeSessions} signed-in ${user.activeSessions === 1 ? "device" : "devices"}` : "Not signed in"}
          muted={!user.lastActiveAt}
        />
      </dl>

      {user.bio && <p className="rounded-xl bg-muted/60 p-3 text-muted-foreground">{user.bio}</p>}

      <div className="grid gap-3 sm:grid-cols-2">
        <section aria-label="Buying" className="rounded-xl border p-4">
          <h3 className="flex items-center gap-1.5 font-sans text-sm font-semibold tracking-normal">
            <ShoppingBag className="size-4 text-primary" aria-hidden /> Buying
          </h3>
          <dl className="mt-2 space-y-1.5">
            <Count label="Paid orders" value={String(user.buying.orders)} />
            <Count label="Spent" value={formatPrice(user.buying.spent)} />
            <Count label="Reviews" value={String(user.buying.reviews)} />
          </dl>
        </section>
        <section aria-label="Selling" className="rounded-xl border p-4">
          <h3 className="flex items-center gap-1.5 font-sans text-sm font-semibold tracking-normal">
            <Store className="size-4 text-primary" aria-hidden /> Selling
          </h3>
          <dl className="mt-2 space-y-1.5">
            <Count label="Products" value={`${user.selling.products}${user.selling.pending ? ` (${user.selling.pending} pending)` : ""}`} />
            <Count label="Items sold" value={String(user.selling.sales)} />
            <Count label="Earnings" value={formatPrice(user.selling.earnings)} />
          </dl>
        </section>
      </div>

      {app && (
        <section aria-label="Seller application" className="rounded-xl border p-4">
          <h3 className="font-sans text-sm font-semibold tracking-normal">Seller application</h3>
          <p className="mt-1">
            <span className="font-medium">{app.storeName}</span>{" "}
            <span className="text-muted-foreground">
              · {app.status === "pending" ? "Waiting for review" : app.status === "approved" ? "Approved" : "Rejected"} · sent{" "}
              {formatDate(app.submittedAt)}
            </span>
          </p>
          {app.status === "rejected" && app.rejectionReason && <p className="mt-1.5 text-xs text-destructive">{app.rejectionReason}</p>}
          {app.status === "pending" && (
            <Link href="/dashboard/admin/sellers" className="mt-2 inline-block text-sm font-medium text-primary hover:underline">
              Review application
            </Link>
          )}
        </section>
      )}
    </div>
  );
}

function Fact({ icon: Icon, label, value, muted }: { icon: React.ElementType; label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("ml-auto min-w-0 truncate text-right", muted ? "text-muted-foreground" : "font-medium")} title={value}>
        {value}
      </dd>
    </div>
  );
}

function Count({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );
}

/* ---------- Change role ---------- */

const ROLE_HELP: Record<UserRole, string> = {
  buyer: "Buys and reviews products.",
  seller: "Lists products for admin approval and earns 90% of each sale.",
  admin: "Full access: users, approvals, orders and payments.",
};

function RoleDialog({ user, onClose, onDone }: { user: UserRow | null; onClose: () => void; onDone: () => void }) {
  return (
    <Dialog open={user !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">{user && <RoleForm key={user.id} user={user} onDone={onDone} onCancel={onClose} />}</DialogContent>
    </Dialog>
  );
}

function RoleForm({ user, onDone, onCancel }: { user: UserRow; onDone: () => void; onCancel: () => void }) {
  const [role, setRole] = useState<UserRole>(user.role);
  const [busy, setBusy] = useState(false);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (role === user.role) return onCancel();
    setBusy(true);
    const result = await changeUserRole(user.id, role);
    setBusy(false);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success(`${user.name} is now ${role === "admin" ? "an" : "a"} ${ROLE_NAME[role].toLowerCase()}.`);
    onDone();
  }

  return (
    <form onSubmit={save}>
      <DialogHeader>
        <DialogTitle className="font-sans text-lg tracking-normal">Change role</DialogTitle>
        <DialogDescription>
          Choose what <span className="font-medium text-foreground">{user.name}</span> can do on PixelMart. It takes effect on their next action.
        </DialogDescription>
      </DialogHeader>

      <fieldset className="my-5 space-y-2">
        <legend className="sr-only">Role</legend>
        {USER_ROLES.map((option) => (
          <label
            key={option}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
              role === option ? "border-primary bg-accent/50" : "hover:bg-muted/60",
            )}
          >
            <input
              type="radio"
              name="role"
              value={option}
              checked={role === option}
              onChange={() => setRole(option)}
              className="mt-1 accent-primary"
            />
            <span>
              <span className="block text-sm font-medium">
                {ROLE_NAME[option]}
                {option === user.role && <span className="ml-1.5 text-xs font-normal text-muted-foreground">(current)</span>}
              </span>
              <span className="block text-xs text-muted-foreground">{ROLE_HELP[option]}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {user.role === "seller" && role !== "seller" && (
        <p className="mb-4 rounded-lg bg-warning/10 p-3 text-xs text-foreground">
          They will lose access to the seller dashboard. Their existing products stay as they are; archive them from Products if needed.
        </p>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy || role === user.role}>
          {busy && <Loader2 className="animate-spin" aria-hidden />} Save role
        </Button>
      </DialogFooter>
    </form>
  );
}

/* ---------- Block and unblock ---------- */

function BlockDialog({
  action,
  onClose,
  onDone,
}: {
  action: { kind: "block" | "unblock"; user: UserRow } | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const blocking = action?.kind === "block";

  async function confirm(event: React.MouseEvent) {
    event.preventDefault();
    if (!action) return;
    setBusy(true);
    const result = await changeUserStatus(action.user.id, blocking ? "blocked" : "active");
    setBusy(false);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success(blocking ? `${action.user.name} is blocked and signed out.` : `${action.user.name} can sign in again.`);
    onDone();
  }

  return (
    <AlertDialog open={action !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{blocking ? "Block this account?" : "Unblock this account?"}</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="font-medium text-foreground">{action?.user.name}</span>{" "}
            {blocking
              ? "will be signed out everywhere and can't sign in, buy, sell or use their dashboard until you unblock them. Their past orders and products are kept."
              : "will be able to sign in and use PixelMart again with their current role."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={confirm} disabled={busy} variant={blocking ? "destructive" : "default"}>
            {busy && <Loader2 className="animate-spin" aria-hidden />} {blocking ? "Block account" : "Unblock account"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading users">
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-16 rounded-xl" />
      ))}
    </div>
  );
}
