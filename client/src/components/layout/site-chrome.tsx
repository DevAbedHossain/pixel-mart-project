"use client";

import { usePathname } from "next/navigation";

/** Public pages get the site navbar and footer; the dashboard has its own shell. */
export function SiteChrome({
  navbar,
  footer,
  children,
}: {
  navbar: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const inDashboard = pathname === "/dashboard" || pathname.startsWith("/dashboard/");

  if (inDashboard) return <>{children}</>;

  return (
    <>
      {navbar}
      <main id="main" className="flex-1">
        {children}
      </main>
      {footer}
    </>
  );
}
