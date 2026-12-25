import { StatusPill, type Tone } from "@/components/purchases/status-badge";
import type { AdminOrderStatus, PaymentRecordStatus } from "@/lib/admin-api";

/** Order and payment status pills for the admin Orders and Payments pages. */

const ORDER: Record<AdminOrderStatus, { label: string; tone: Tone }> = {
  paid: { label: "Paid", tone: "success" },
  pending: { label: "Awaiting payment", tone: "warning" },
  failed: { label: "Failed", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "muted" },
};

const PAYMENT: Record<PaymentRecordStatus, { label: string; tone: Tone }> = {
  paid: { label: "Verified", tone: "success" },
  initiated: { label: "Initiated", tone: "warning" },
  failed: { label: "Failed", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "muted" },
};

export const ORDER_STATUS_LABEL = Object.fromEntries(Object.entries(ORDER).map(([key, value]) => [key, value.label])) as Record<AdminOrderStatus, string>;

export function AdminOrderBadge({ status }: { status: AdminOrderStatus }) {
  return <StatusPill {...ORDER[status]} />;
}

export function PaymentRecordBadge({ status }: { status: PaymentRecordStatus }) {
  return <StatusPill {...PAYMENT[status]} />;
}

/** Plain-language names for the payment events the API records. */
export const PAYMENT_EVENT_LABEL: Record<string, string> = {
  session_opened: "SSLCommerz payment page opened",
  session_failed: "Couldn't open the payment page",
  success: "SSLCommerz reported success",
  ipn: "SSLCommerz notification (IPN) received",
  fail: "Payment failed",
  cancel: "Buyer cancelled the payment",
  validation_failed: "Validation failed: payment not confirmed",
  superseded: "Replaced by a newer payment attempt",
  expired: "Payment session expired",
};
