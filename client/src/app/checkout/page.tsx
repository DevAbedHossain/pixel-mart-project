import type { Metadata } from "next";
import { CheckoutView } from "@/components/checkout/checkout-view";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Review your order and pay securely with SSLCommerz.",
  robots: { index: false },
};

/** Ids from ?product=a,b (Buy now). Anything that isn't a product id is dropped. */
function productIdsFrom(raw: string | string[] | undefined): string[] {
  const value = Array.isArray(raw) ? raw.join(",") : (raw ?? "");
  const ids = value
    .split(",")
    .map((id) => id.trim().toLowerCase())
    .filter((id) => /^[a-f0-9]{24}$/.test(id));
  return [...new Set(ids)].slice(0, 20);
}

/**
 * /checkout          → everything in the buyer's cart
 * /checkout?product= → only the product(s) named (Buy now)
 */
export default async function CheckoutPage({ searchParams }: PageProps<"/checkout">) {
  const { product } = await searchParams;
  const productIds = productIdsFrom(product);

  return <CheckoutView key={productIds.join(",")} productIds={productIds} />;
}
