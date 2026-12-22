import type { Money } from "./api";

const taka = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

/** Paisa → "৳1,990". */
export function formatPrice(money: Money): string {
  return `৳${taka.format(money.amount / 100)}`;
}

/** The price the buyer pays (discount price when set). */
export const finalPrice = (price: Money, discount: Money | null) => discount ?? price;

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}
