import { notFound } from "next/navigation";
import { Construction } from "lucide-react";
import { dashboardNav } from "@/lib/dashboard-nav";

/**
 * Placeholder for every dashboard menu link until its real page exists.
 * Adding a real page (e.g. app/dashboard/seller/products/page.tsx) takes priority over this file.
 */
export default async function DashboardPlaceholder({ params }: PageProps<"/dashboard/[role]/[[...slug]]">) {
  const { role, slug } = await params;
  if (role !== "buyer" && role !== "seller" && role !== "admin") notFound();

  const href = ["/dashboard", role, ...(slug ?? [])].join("/");
  const item = dashboardNav[role].find((navItem) => navItem.href === href);
  if (!item) notFound();

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center rounded-2xl border border-dashed bg-card px-6 py-16 text-center">
      <span className="grid size-12 place-items-center rounded-xl bg-accent text-primary">
        <item.icon className="size-6" aria-hidden />
      </span>
      <h2 className="mt-5 font-sans text-xl font-semibold tracking-normal">{item.label}</h2>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">{item.description}</p>
      <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
        <Construction className="size-3.5" aria-hidden /> This page is coming soon
      </p>
    </div>
  );
}
