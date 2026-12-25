import {
  BadgeDollarSign,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  MessageSquareText,
  Package,
  PackagePlus,
  ShoppingBag,
  Star,
  Store,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/auth-client";

export interface DashboardNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Shown under the page title in the top bar. */
  description: string;
}

/** Sidebar items per role, using the routes from the brief. */
export const dashboardNav: Record<Role, DashboardNavItem[]> = {
  buyer: [
    { label: "Overview", href: "/dashboard/buyer", icon: LayoutDashboard, description: "Your purchases, downloads and reviews at a glance." },
    { label: "My Purchases", href: "/dashboard/buyer/purchases", icon: ShoppingBag, description: "Your orders, payment status and transactions." },
    { label: "My Reviews", href: "/dashboard/buyer/reviews", icon: Star, description: "Reviews you've written for products you bought." },
    { label: "Profile", href: "/dashboard/buyer/profile", icon: UserRound, description: "Your name, photo, phone and bio." },
  ],
  seller: [
    { label: "Overview", href: "/dashboard/seller", icon: LayoutDashboard, description: "Products, sales and earnings at a glance." },
    { label: "My Products", href: "/dashboard/seller/products", icon: Package, description: "Products you've submitted, with their review status." },
    { label: "Add Product", href: "/dashboard/seller/products/add", icon: PackagePlus, description: "Submit a new digital product for approval." },
    { label: "Sales", href: "/dashboard/seller/sales", icon: ClipboardList, description: "Paid orders that include your products." },
    { label: "Earnings", href: "/dashboard/seller/earnings", icon: Wallet, description: "Gross sales, platform commission and your net earnings." },
    { label: "Reviews", href: "/dashboard/seller/reviews", icon: MessageSquareText, description: "What buyers say about your products." },
    { label: "Profile", href: "/dashboard/seller/profile", icon: UserRound, description: "Your public seller profile and contact details." },
  ],
  admin: [
    { label: "Overview", href: "/dashboard/admin", icon: LayoutDashboard, description: "Platform users, products, orders and revenue." },
    { label: "Users", href: "/dashboard/admin/users", icon: Users, description: "Change roles and block or unblock accounts." },
    { label: "Seller Applications", href: "/dashboard/admin/sellers", icon: Store, description: "Approve or reject requests to become a seller." },
    { label: "Products", href: "/dashboard/admin/products", icon: Package, description: "Review, approve, reject and archive products." },
    { label: "Orders", href: "/dashboard/admin/orders", icon: ClipboardList, description: "All orders, searchable by order ID or buyer email." },
    { label: "Payments", href: "/dashboard/admin/payments", icon: CreditCard, description: "Verified payments, searchable by transaction ID." },
    { label: "Reviews", href: "/dashboard/admin/reviews", icon: MessageSquareText, description: "Moderate product reviews." },
    { label: "Profile", href: "/dashboard/admin/profile", icon: UserRound, description: "Your account details and moderation record." },
  ],
};

/** Extra links under the main menu. */
export const dashboardExtraLinks: Record<Role, { label: string; href: string; icon: LucideIcon }[]> = {
  buyer: [{ label: "Become a Seller", href: "/become-seller", icon: BadgeDollarSign }],
  seller: [],
  admin: [],
};

export const ROLE_LABEL: Record<Role, string> = { buyer: "Buyer", seller: "Seller", admin: "Admin" };

/** The role a dashboard path belongs to (/dashboard/seller/... → seller). */
export function roleOfPath(pathname: string): Role | null {
  const segment = pathname.split("/")[2];
  return segment === "buyer" || segment === "seller" || segment === "admin" ? segment : null;
}

/** The nav item for the current path: the longest matching href wins (Add Product over My Products). */
export function activeNavItem(role: Role, pathname: string): DashboardNavItem | undefined {
  return dashboardNav[role]
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
}
