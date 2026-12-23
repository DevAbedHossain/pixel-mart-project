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

/** Bytes → "22 MB". */
export function formatBytes(bytes: number): string {
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value >= 10 || unit === 0 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

/** ISO date → "3 Oct 2026". */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
}

/** Whole-number percentage saved by a discount. */
export const percentOff = (price: Money, discount: Money) => Math.round((1 - discount.amount / price.amount) * 100);
