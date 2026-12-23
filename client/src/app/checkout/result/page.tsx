import type { Metadata } from "next";
import { PaymentResult } from "@/components/checkout/payment-result";

export const metadata: Metadata = {
  title: "Payment status",
  robots: { index: false },
};

/** SSLCommerz callbacks land on the API, which redirects here with ?orderId=. */
export default async function PaymentResultPage({ searchParams }: PageProps<"/checkout/result">) {
  const { orderId } = await searchParams;
  const id = typeof orderId === "string" && /^[a-f0-9]{24}$/i.test(orderId) ? orderId : null;

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 md:py-16">
      <PaymentResult key={id ?? "none"} orderId={id} />
    </div>
  );
}
