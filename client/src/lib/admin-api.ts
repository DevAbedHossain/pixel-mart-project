/** Browser-side calls for the Admin Dashboard. Every endpoint is admin-only on the API. */
import type { Money } from "@/lib/api";
import { apiFetch } from "@/lib/client-api";
import type { ManagedProduct, ProductStatus } from "@/lib/seller-api";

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

/* ---------- Profile ---------- */

export type AdminActivityItem = {
  kind: "product" | "application";
  id: string;
  title: string;
  subtitle: string;
  decision: "approved" | "rejected" | "archived";
  at: string;
};

export interface AdminProfile {
  account: { id: string; name: string; email: string; image: string | null; phone: string | null; bio: string | null; createdAt: string };
  activity: {
    products: { reviewed: number; approved: number; rejected: number; archived: number };
    applications: { reviewed: number; approved: number; rejected: number };
    lastActiveAt: string | null;
  };
  recent: AdminActivityItem[];
  waiting: { products: number; applications: number };
  team: { id: string; name: string; image: string | null; joinedAt: string }[];
}

export const getAdminProfile = () => apiFetch<AdminProfile>("/admin/profile");

/* ---------- User management ---------- */

export type UserRole = "buyer" | "seller" | "admin";
export type AccountStatus = "active" | "blocked";
export const USER_ROLES: UserRole[] = ["buyer", "seller", "admin"];
export const ROLE_NAME: Record<UserRole, string> = { buyer: "Buyer", seller: "Seller", admin: "Admin" };

export interface UserRow {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: UserRole;
  status: AccountStatus;
  createdAt: string;
  application: "pending" | "approved" | "rejected" | null;
}

export interface UsersData {
  items: UserRow[];
  counts: { all: number; buyer: number; seller: number; admin: number; blocked: number };
}

export interface UserDetails extends UserRow {
  phone: string | null;
  bio: string | null;
  updatedAt: string;
  lastActiveAt: string | null;
  activeSessions: number;
  isSelf: boolean;
  sellerApplication: {
    storeName: string;
    status: "pending" | "approved" | "rejected";
    submittedAt: string;
    reviewedAt: string | null;
    rejectionReason: string | null;
  } | null;
  buying: { orders: number; spent: Money; reviews: number };
  selling: { products: number; approved: number; pending: number; sales: number; earnings: Money };
}

export interface UsersQuery {
  search?: string;
  role?: UserRole;
  status?: AccountStatus;
  page: number;
}

export function getUsers(query: UsersQuery) {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.role) params.set("role", query.role);
  if (query.status) params.set("status", query.status);
  if (query.page > 1) params.set("page", String(query.page));
  const text = params.toString();
  return apiFetch<UsersData>(`/admin/users${text ? `?${text}` : ""}`);
}

export const getUser = (id: string) => apiFetch<UserDetails>(`/admin/users/${encodeURIComponent(id)}`);

export const changeUserRole = (id: string, role: UserRole) =>
  apiFetch<UserRow>(`/admin/users/${encodeURIComponent(id)}/role`, { method: "PATCH", body: JSON.stringify({ role }) });

export const changeUserStatus = (id: string, status: AccountStatus) =>
  apiFetch<UserRow>(`/admin/users/${encodeURIComponent(id)}/status`, { method: "PATCH", body: JSON.stringify({ status }) });

/* ---------- Seller applications ---------- */

export type ApplicationStatus = "pending" | "approved" | "rejected";

export interface Applicant {
  userId: string;
  name: string;
  email: string;
  image: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
  joinedAt: string;
  application: {
    storeName: string;
    storeDescription: string;
    phone: string;
    portfolioUrl: string | null;
    categories: string[];
    status: ApplicationStatus;
    rejectionReason: string | null;
    submittedAt: string;
    reviewedAt: string | null;
  };
  categoryNames: string[];
  reviewedBy: { id: string; name: string } | null;
}

export interface ApplicationsData {
  items: Applicant[];
  counts: { all: number; pending: number; approved: number; rejected: number };
}

/** status "all" lists every application; the page opens on "pending". */
export interface ApplicationsQuery {
  search?: string;
  status: ApplicationStatus | "all";
  page: number;
}

export function getApplications(query: ApplicationsQuery) {
  const params = new URLSearchParams();
  if (query.status !== "all") params.set("status", query.status);
  if (query.search) params.set("q", query.search);
  if (query.page > 1) params.set("page", String(query.page));
  const text = params.toString();
  return apiFetch<ApplicationsData>(`/seller-applications${text ? `?${text}` : ""}`);
}

export const decideApplication = (userId: string, decision: { status: "approved" } | { status: "rejected"; reason: string }) =>
  apiFetch<Applicant>(`/seller-applications/${encodeURIComponent(userId)}`, { method: "PATCH", body: JSON.stringify(decision) });

/* ---------- Product management ---------- */

export interface AdminProduct extends ManagedProduct {
  seller: { id: string; name: string };
  reviewedBy: { id: string; name: string } | null;
  reviewedAt: string | null;
}

export interface AdminProductsData {
  items: AdminProduct[];
  counts: Record<"all" | ProductStatus, number>;
}

export interface AdminProductsQuery {
  search?: string;
  status?: ProductStatus;
  page: number;
}

export function getAdminProducts(query: AdminProductsQuery) {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.search) params.set("q", query.search);
  if (query.page > 1) params.set("page", String(query.page));
  const text = params.toString();
  return apiFetch<AdminProductsData>(`/products/admin${text ? `?${text}` : ""}`);
}

export const getAdminProduct = (id: string) => apiFetch<AdminProduct>(`/products/admin/${encodeURIComponent(id)}`);

export type ModerationTarget = "approved" | "rejected" | "archived";

/** Moves the API allows from each status (mirrors ADMIN_TRANSITIONS on the server). */
export const PRODUCT_MOVES: Record<ProductStatus, ModerationTarget[]> = {
  pending: ["approved", "rejected", "archived"],
  approved: ["rejected", "archived"],
  rejected: ["approved", "archived"],
  archived: ["approved"],
};

export const moderateProduct = (id: string, status: ModerationTarget, reason?: string) =>
  apiFetch<AdminProduct>(`/products/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify(status === "rejected" ? { status, reason } : { status }),
  });

export const deleteAnyProduct = (id: string) =>
  apiFetch<{ id: string }>(`/products/${encodeURIComponent(id)}`, { method: "DELETE" });

/* ---------- Order management ---------- */

export type AdminOrderStatus = "pending" | "paid" | "failed" | "cancelled";
export type PaymentRecordStatus = "initiated" | "paid" | "failed" | "cancelled";
export const ADMIN_ORDER_STATUSES: AdminOrderStatus[] = ["pending", "paid", "failed", "cancelled"];

export interface OrderBuyer {
  id: string;
  name: string;
  email: string | null;
  image: string | null;
}

export interface AdminOrderRow {
  id: string;
  buyer: OrderBuyer;
  items: { productId: string; title: string }[];
  total: Money;
  status: AdminOrderStatus;
  paymentStatus: PaymentRecordStatus | null;
  tranId: string;
  createdAt: string;
  paidAt: string | null;
}

export interface AdminOrdersData {
  items: AdminOrderRow[];
  counts: Record<"all" | AdminOrderStatus, number>;
}

export interface AdminOrderDetails extends Omit<AdminOrderRow, "items"> {
  items: {
    productId: string;
    title: string;
    slug: string | null;
    thumbnail: string | null;
    productStatus: ProductStatus | "deleted" | null;
    seller: { id: string; name: string };
    price: Money;
    commission: Money;
    sellerEarning: Money;
    downloads: number;
    lastDownloadedAt: string | null;
  }[];
  subtotal: Money;
  discount: Money;
  commission: Money;
  sellerEarnings: Money;
  payment: {
    gateway: "SSLCommerz";
    tranId: string;
    status: PaymentRecordStatus;
    amount: Money;
    valId: string | null;
    validatedAt: string | null;
    bankTranId: string | null;
    cardType: string | null;
    cardBrand: string | null;
    riskTitle: string | null;
    failureReason: string | null;
  } | null;
  activity: { type: "created" | "payment" | "paid" | "download"; event: string | null; at: string; note: string | null }[];
}

export interface AdminOrdersQuery {
  search?: string;
  status?: AdminOrderStatus;
  page: number;
}

export function getAdminOrders(query: AdminOrdersQuery) {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.status) params.set("status", query.status);
  if (query.page > 1) params.set("page", String(query.page));
  const text = params.toString();
  return apiFetch<AdminOrdersData>(`/admin/orders${text ? `?${text}` : ""}`);
}

export const getAdminOrder = (id: string) => apiFetch<AdminOrderDetails>(`/admin/orders/${encodeURIComponent(id)}`);

/* ---------- Payment management ---------- */

export const PAYMENT_RECORD_STATUSES: PaymentRecordStatus[] = ["initiated", "paid", "failed", "cancelled"];

export interface AdminPaymentRow {
  id: string;
  tranId: string;
  orderId: string;
  buyer: { id: string; name: string; email: string };
  gateway: "SSLCommerz";
  amount: Money;
  status: PaymentRecordStatus;
  validatedAt: string | null;
  createdAt: string;
}

export interface AdminPaymentsData {
  items: AdminPaymentRow[];
  counts: Record<"all" | PaymentRecordStatus, number>;
}

export interface AdminPaymentDetails extends AdminPaymentRow {
  orderStatus: AdminOrderStatus | null;
  failureReason: string | null;
  updatedAt: string;
  validation: {
    valId: string;
    gatewayStatus: string;
    bankTranId: string | null;
    cardType: string | null;
    cardBrand: string | null;
    cardIssuer: string | null;
    cardIssuerCountry: string | null;
    chargedAmount: Money;
    settledAmount: Money | null;
    storeAmount: Money | null;
    currencyRate: number | null;
    riskLevel: string | null;
    riskTitle: string | null;
    gatewayTranDate: string | null;
    validatedAt: string;
  } | null;
  events: { type: string; at: string; note: string | null }[];
}

export interface AdminPaymentsQuery {
  search?: string;
  status?: PaymentRecordStatus;
  page: number;
}

export function getAdminPayments(query: AdminPaymentsQuery) {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.status) params.set("status", query.status);
  if (query.page > 1) params.set("page", String(query.page));
  const text = params.toString();
  return apiFetch<AdminPaymentsData>(`/admin/payments${text ? `?${text}` : ""}`);
}

export const getAdminPayment = (id: string) => apiFetch<AdminPaymentDetails>(`/admin/payments/${encodeURIComponent(id)}`);

/* ---------- Review management ---------- */

export type ReviewState = "published" | "removed";

export interface AdminReview {
  id: string;
  rating: number;
  comment: string;
  reviewer: { id: string; name: string; image: string | null };
  /** status is "deleted" when the product was deleted; slug is null unless it's on sale. */
  product: { id: string; name: string; slug: string | null; thumbnail: string | null; status: string };
  createdAt: string;
  updatedAt: string;
  removal: { reason: string; removedAt: string; removedBy: { id: string; name: string } | null } | null;
}

export interface AdminReviewsData {
  items: AdminReview[];
  counts: { all: number; published: number; removed: number };
}

export interface AdminReviewsQuery {
  search?: string;
  status?: ReviewState;
  rating?: number;
  page: number;
}

export function getAdminReviews(query: AdminReviewsQuery) {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.status) params.set("status", query.status);
  if (query.rating) params.set("rating", String(query.rating));
  if (query.page > 1) params.set("page", String(query.page));
  const text = params.toString();
  return apiFetch<AdminReviewsData>(`/admin/reviews${text ? `?${text}` : ""}`);
}

export const removeReview = (id: string, reason: string) =>
  apiFetch<AdminReview>(`/admin/reviews/${encodeURIComponent(id)}/remove`, { method: "PATCH", body: JSON.stringify({ reason }) });

export const restoreReview = (id: string) =>
  apiFetch<AdminReview>(`/admin/reviews/${encodeURIComponent(id)}/restore`, { method: "PATCH", body: JSON.stringify({}) });
