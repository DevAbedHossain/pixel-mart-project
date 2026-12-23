"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Logo } from "@/components/shared/logo";
import type { Role, SessionUser } from "@/lib/auth-client";
import { activeNavItem, dashboardExtraLinks, dashboardNav, ROLE_LABEL } from "@/lib/dashboard-nav";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Sidebar content: logo, the role's menu, extra links and the user profile section.
 * Rendered in the fixed desktop sidebar and inside the mobile drawer.
 * `onNavigate` lets the drawer close after a link is chosen.
 */
export function SidebarContent({
  role,
  user,
  pathname,
  onNavigate,
}: {
  role: Role;
  user: SessionUser;
  pathname: string;
  onNavigate?: () => void;
}) {
  const active = activeNavItem(role, pathname);
  const linkClass = (isActive: boolean) =>
    cn(
      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
      isActive ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
    );

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center border-b px-5">
        <Logo />
      </div>

      <nav aria-label={`${ROLE_LABEL[role]} dashboard`} className="flex-1 overflow-y-auto px-3 py-5">
        <p className="mb-2 px-3 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
          {ROLE_LABEL[role]} menu
        </p>
        <ul className="space-y-0.5">
          {dashboardNav[role].map((item) => {
            const isActive = active?.href === item.href;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={isActive ? "page" : undefined}
                  className={linkClass(isActive)}
                >
                  <item.icon className={cn("size-[18px] shrink-0", isActive && "text-primary")} aria-hidden />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>

        <ul className="mt-6 space-y-0.5 border-t pt-4">
          {dashboardExtraLinks[role].map((item) => (
            <li key={item.href}>
              <Link href={item.href} onClick={onNavigate} className={linkClass(false)}>
                <item.icon className="size-[18px] shrink-0" aria-hidden />
                {item.label}
              </Link>
            </li>
          ))}
          <li>
            <Link href="/" onClick={onNavigate} className={linkClass(false)}>
              <ArrowLeft className="size-[18px] shrink-0" aria-hidden />
              Back to marketplace
            </Link>
          </li>
        </ul>
      </nav>

      {/* User profile section */}
      <div className="border-t p-4">
        <div className="flex items-center gap-3 rounded-xl bg-muted/70 p-3">
          <Avatar className="size-10 border">
            {user.image && <AvatarImage src={user.image} alt="" />}
            <AvatarFallback>{initials(user.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
          <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
            {ROLE_LABEL[role]}
          </span>
        </div>
      </div>
    </div>
  );
}
