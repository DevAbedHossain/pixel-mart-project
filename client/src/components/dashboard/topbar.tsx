"use client";

import Link from "next/link";
import { ExternalLink, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenu } from "@/components/layout/user-menu";
import type { SessionUser } from "@/lib/auth-client";
import type { DashboardNavItem } from "@/lib/dashboard-nav";

/** Top navigation: mobile menu button, page title and description, and account actions. */
export function Topbar({
  user,
  page,
  onOpenMenu,
}: {
  user: SessionUser;
  page: DashboardNavItem | undefined;
  onOpenMenu: () => void;
}) {
  return (
    <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur sm:px-6 lg:px-8">
      <Button variant="ghost" size="icon-lg" className="lg:hidden" aria-label="Open dashboard menu" onClick={onOpenMenu}>
        <Menu className="size-5" aria-hidden />
      </Button>

      <div className="min-w-0 flex-1">
        <h1 className="truncate font-sans text-lg font-semibold tracking-normal">{page?.label ?? "Dashboard"}</h1>
        {page && <p className="hidden truncate text-sm text-muted-foreground sm:block">{page.description}</p>}
      </div>

      <div className="flex items-center gap-1.5">
        <Button asChild variant="ghost" size="lg" className="hidden h-9 px-3 text-muted-foreground md:inline-flex">
          <Link href="/explore">
            <ExternalLink aria-hidden /> View marketplace
          </Link>
        </Button>
        <ThemeToggle />
        <UserMenu user={user} />
      </div>
    </header>
  );
}
