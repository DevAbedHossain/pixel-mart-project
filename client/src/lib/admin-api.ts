/** Browser-side calls for the Admin Dashboard. Every endpoint is admin-only on the API. */
import type { Money } from "@/lib/api";
import { apiFetch } from "@/lib/client-api";

export interface RevenueMonth {
  month: string;
  orders: number;
  revenue: Money;
  commission: Money;
}

export interface RegistrationMonth {
  month: string;
  buyers: number;
  sellers: number;
  total: number;
}

export interface CategoryShare {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  products: number;
}

export interface AdminOverview {
  users: { total: number; buyers: number; sellers: number; admins: number; blocked: number };
  products: { total: number; approved: number; pending: number; rejected: number; archived: number };
  pendingApprovals: { products: number; sellerApplications: number; total: number };
  orders: { total: number; paid: number; pending: number; failed: number; cancelled: number };
  revenue: { gross: Money; commission: Money };
  monthly: RevenueMonth[];
  registrations: RegistrationMonth[];
  categories: CategoryShare[];
  queue: {
    products: { id: string; name: string; thumbnail: string; sellerName: string; submittedAt: string }[];
    applications: { userId: string; name: string; email: string; image: string | null; storeName: string; submittedAt: string }[];
  };
}

export const getAdminOverview = () => apiFetch<AdminOverview>("/admin/overview");
