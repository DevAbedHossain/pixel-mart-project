"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CART_CHANGED, getCart } from "@/lib/client-api";

/**
 * Cart link with the item count, for buyers. The count refreshes when the
 * cart changes and on every page change (a paid order empties the cart).
 */
export function CartButton() {
  const pathname = usePathname();
  const [count, setCount] = useState<number | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const bump = () => setVersion((value) => value + 1);
    window.addEventListener(CART_CHANGED, bump);
    return () => window.removeEventListener(CART_CHANGED, bump);
  }, []);

  useEffect(() => {
    let stopped = false;
    void getCart().then((result) => {
      if (!stopped && result.ok) setCount(result.data.items.length);
    });
    return () => {
      stopped = true;
    };
  }, [pathname, version]);

  const label = count ? `Cart, ${count} ${count === 1 ? "item" : "items"}` : "Cart";

  return (
    <Button asChild variant="ghost" size="icon-lg" className="relative">
      <Link href="/checkout" aria-label={label}>
        <ShoppingCart className="size-5" aria-hidden />
        {count ? (
          <span
            aria-hidden
            className="absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] leading-5 font-semibold text-primary-foreground tabular-nums"
          >
            {count > 9 ? "9+" : count}
          </span>
        ) : null}
      </Link>
    </Button>
  );
}
