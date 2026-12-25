"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { SidebarContent } from "@/components/dashboard/sidebar";
import { Topbar } from "@/components/dashboard/topbar";
import { authClient, dashboardPath, type Role, type SessionUser } from "@/lib/auth-client";
import { activeNavItem, roleOfPath } from "@/lib/dashboard-nav";
import { AssistantChat } from "@/components/dashboard/assistant-chat";

type GuardState = "checking" | "ok" | "redirecting";

/**
 * Dashboard layout and route guard.
 * - Waits for the session before deciding, so a reload never sends a signed-in user to Login.
 * - Guests → /login?next=<this page>. Blocked accounts are signed out.
 * - /dashboard → the user's own dashboard. Another role's dashboard → /unauthorized.
 * The API checks roles again on every request; this guard only decides what to show.
 */
export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [menuOpen, setMenuOpen] = useState(false);

  const user = session?.user as (SessionUser & { status?: string }) | undefined;
  const role: Role = user?.role ?? "buyer";
  const pathRole = roleOfPath(pathname);

  const state: GuardState = isPending
    ? "checking"
    : !user || user.status === "blocked" || pathname === "/dashboard" || (pathRole !== null && pathRole !== role)
      ? "redirecting"
      : "ok";

  useEffect(() => {
    if (isPending) return;
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    } else if (user.status === "blocked") {
      toast.error("Your account is blocked. Contact support.");
      void authClient.signOut().then(() => router.replace("/login"));
    } else if (pathname === "/dashboard") {
      router.replace(dashboardPath(role));
    } else if (pathRole !== null && pathRole !== role) {
      router.replace("/unauthorized");
    }
  }, [isPending, user, role, pathRole, pathname, router]);

  if (state !== "ok" || !user) return <ShellSkeleton />;

  const page = activeNavItem(role, pathname);

  return (
    <div className="flex min-h-screen w-full">
      <a
        href="#dashboard-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r bg-card lg:block">
        <SidebarContent role={role} user={user} pathname={pathname} />
      </aside>

      {/* Mobile and tablet drawer */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-72 p-0" showCloseButton={false}>
          <SheetTitle className="sr-only">Dashboard menu</SheetTitle>
          <SidebarContent role={role} user={user} pathname={pathname} onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <Topbar user={user} page={page} onOpenMenu={() => setMenuOpen(true)} />
        <main id="dashboard-main" className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      {/* AI product assistant, on every dashboard page for every role. */}
      <AssistantChat key={user.id} userId={user.id} name={user.name} role={role} />
    </div>
  );
}

/** Same frame as the real shell, shown while the session loads. */
function ShellSkeleton() {
  return (
    <div className="flex min-h-screen w-full" aria-busy="true" aria-label="Loading dashboard">
      <div className="fixed inset-y-0 left-0 hidden w-64 space-y-3 border-r bg-card p-5 lg:block">
        <Skeleton className="mb-8 h-8 w-36" />
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
      <div className="flex flex-1 flex-col lg:pl-64">
        <div className="flex h-16 items-center gap-3 border-b px-4 sm:px-6 lg:px-8">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="ml-auto size-9 rounded-full" />
        </div>
        <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-4 lg:p-8">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
