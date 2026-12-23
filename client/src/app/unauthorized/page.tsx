"use client";

import Link from "next/link";
import { LayoutDashboard, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authClient, dashboardPath, type SessionUser } from "@/lib/auth-client";

/** Unauthorized page (brief: required page). Shown when a user opens another role's dashboard. */
export default function UnauthorizedPage() {
  const { data } = authClient.useSession();
  const user = data?.user as SessionUser | undefined;

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center md:py-32">
      <span className="grid size-14 place-items-center rounded-2xl bg-destructive/10 text-destructive">
        <ShieldAlert className="size-7" aria-hidden />
      </span>
      <h1 className="mt-6 text-3xl font-semibold sm:text-4xl">You don&apos;t have access to this page.</h1>
      <p className="mt-4 text-muted-foreground">
        This area is for a different account type. If you think this is a mistake, contact support.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        {user ? (
          <Button asChild size="lg" className="h-11 px-5">
            <Link href={dashboardPath(user.role)}>
              <LayoutDashboard aria-hidden /> Go to my dashboard
            </Link>
          </Button>
        ) : (
          <Button asChild size="lg" className="h-11 px-5">
            <Link href="/login">Log in</Link>
          </Button>
        )}
        <Button asChild size="lg" variant="outline" className="h-11 px-5">
          <Link href="/">Back to home</Link>
        </Button>
      </div>
    </div>
  );
}
