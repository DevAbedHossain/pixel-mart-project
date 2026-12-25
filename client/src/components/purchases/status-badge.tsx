import { CheckCircle2, CircleDashed, Clock, XCircle } from "lucide-react";
import type { FulfilmentStatus, PaymentStatus } from "@/lib/client-api";
import { cn } from "@/lib/utils";

export type Tone = "success" | "warning" | "danger" | "muted";

const TONE: Record<Tone, string> = {
  success: "bg-success/12 text-success",
  warning: "bg-warning/12 text-warning",
  danger: "bg-destructive/10 text-destructive",
  muted: "bg-muted text-muted-foreground",
};

const ICON: Record<Tone, React.ElementType> = {
  success: CheckCircle2,
  warning: Clock,
  danger: XCircle,
  muted: CircleDashed,
};

const PAYMENT: Record<PaymentStatus, { label: string; tone: Tone }> = {
  paid: { label: "Paid", tone: "success" },
  unpaid: { label: "Unpaid", tone: "warning" },
  failed: { label: "Failed", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "muted" },
};

const ORDER: Record<FulfilmentStatus, { label: string; tone: Tone }> = {
  completed: { label: "Completed", tone: "success" },
  awaiting_payment: { label: "Awaiting payment", tone: "warning" },
  failed: { label: "Failed", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "muted" },
};

/** Coloured status pill; also used by the admin order and payment tables. */
export function StatusPill({ label, tone, className }: { label: string; tone: Tone; className?: string }) {
  const Icon = ICON[tone];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", TONE[tone], className)}>
      <Icon className="size-3.5" aria-hidden />
      {label}
    </span>
  );
}

export const PaymentBadge = ({ status, className }: { status: PaymentStatus; className?: string }) => (
  <StatusPill {...PAYMENT[status]} className={className} />
);

export const OrderStatusBadge = ({ status, className }: { status: FulfilmentStatus; className?: string }) => (
  <StatusPill {...ORDER[status]} className={className} />
);
