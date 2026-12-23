import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PaymentResult } from "@/components/checkout/payment-result";

const OUTCOMES = {
  success: "Payment successful",
  failed: "Payment failed",
  cancelled: "Payment cancelled",
} as const;

type Outcome = keyof typeof OUTCOMES;
const isOutcome = (value: string): value is Outcome => value in OUTCOMES;

export async function generateMetadata({ params }: PageProps<"/payment/[outcome]">): Promise<Metadata> {
  const { outcome } = await params;
  return { title: isOutcome(outcome) ? OUTCOMES[outcome] : "Payment", robots: { index: false } };
}

/**
 * /payment/success, /payment/failed, /payment/cancelled — where the API sends the
 * browser after SSLCommerz. The page always shows the order's real status from
 * the API, so a tampered URL can't make an unpaid order look paid.
 */
export default async function PaymentOutcomePage({ params, searchParams }: PageProps<"/payment/[outcome]">) {
  const { outcome } = await params;
  if (!isOutcome(outcome)) notFound();

  const { orderId } = await searchParams;
  const id = typeof orderId === "string" && /^[a-f0-9]{24}$/i.test(orderId) ? orderId : null;

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 md:py-16">
      <PaymentResult key={id ?? "none"} orderId={id} />
    </div>
  );
}
