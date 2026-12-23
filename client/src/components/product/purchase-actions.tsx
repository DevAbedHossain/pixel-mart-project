"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, Loader2, LogIn, ShoppingCart, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { authClient, type SessionUser } from "@/lib/auth-client";
import { addToCart, getCart, getOwnership } from "@/lib/client-api";

type Busy = "cart" | "buy" | null;

/**
 * Buy Now / Add to Cart.
 * Guests go to Login first (Buy Now then continues to checkout). Add to Cart
 * saves the product; Buy Now opens checkout for this product alone, so other
 * cart items are not charged with it. Sellers and admins can't buy
 * (the cart API is for buyers only), and nobody can buy their own product.
 */
export function PurchaseActions({ productId, sellerId, slug }: { productId: string; sellerId: string; slug: string }) {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const user = session?.user as SessionUser | undefined;
  const isBuyer = user?.role === "buyer";

  const [inCart, setInCart] = useState(false);
  const [owned, setOwned] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);

  useEffect(() => {
    if (!isBuyer) return;
    void getCart().then((result) => {
      if (result.ok) setInCart(result.data.items.some((item) => item.productId === productId));
    });
    void getOwnership(productId).then((result) => {
      if (result.ok && result.data.owned) setOwned(true);
    });
  }, [isBuyer, productId]);

  if (isPending) {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        <Skeleton className="h-12 rounded-lg" />
        <Skeleton className="h-12 rounded-lg" />
      </div>
    );
  }

  if (!user) {
    const login = `/login?next=${encodeURIComponent(`/products/${slug}`)}`;
    const loginThenCheckout = `/login?next=${encodeURIComponent(`/checkout?product=${productId}`)}`;
    return (
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Button asChild size="lg" className="h-12 text-base">
            <Link href={loginThenCheckout}>
              <Zap aria-hidden /> Buy now
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="h-12 text-base">
            <Link href={login}>
              <ShoppingCart aria-hidden /> Add to cart
            </Link>
          </Button>
        </div>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <LogIn className="size-4" aria-hidden /> Log in to buy. We&apos;ll bring you back here.
        </p>
      </div>
    );
  }

  if (user.id === sellerId) {
    return (
      <Notice>
        This is your product.{" "}
        <Link href="/dashboard/seller/products" className="font-medium text-primary underline-offset-4 hover:underline">
          Manage it in your dashboard
        </Link>
        .
      </Notice>
    );
  }

  if (!isBuyer) {
    return <Notice>Purchasing is available to buyer accounts. You&apos;re signed in as {user.role === "admin" ? "an admin" : "a seller"}.</Notice>;
  }

  if (owned) {
    return (
      <Notice>
        You already own this product.{" "}
        <Link href="/dashboard/buyer/purchases?view=downloads" className="font-medium text-primary underline-offset-4 hover:underline">
          Download it from My Purchases
        </Link>
        .
      </Notice>
    );
  }

  /** Adds to the cart. Returns true when the product is in the cart afterwards. */
  async function add(): Promise<boolean> {
    const result = await addToCart(productId);
    if (result.ok || (!result.ok && result.code === "ALREADY_IN_CART")) {
      setInCart(true);
      return true;
    }
    if (result.code === "ALREADY_OWNED") setOwned(true);
    toast.error(result.message);
    return false;
  }

  async function handleAdd() {
    setBusy("cart");
    const ok = await add();
    setBusy(null);
    if (ok) toast.success("Added to your cart.", { action: { label: "Checkout", onClick: () => router.push("/checkout") } });
  }

  function handleBuy() {
    setBusy("buy");
    router.push(`/checkout?product=${productId}`);
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Button size="lg" className="h-12 text-base" disabled={busy !== null} onClick={handleBuy}>
        {busy === "buy" ? <Loader2 className="animate-spin" aria-hidden /> : <Zap aria-hidden />} Buy now
      </Button>
      {inCart ? (
        <Button asChild size="lg" variant="outline" className="h-12 text-base">
          <Link href="/checkout">
            <Check aria-hidden /> In your cart · Checkout
          </Link>
        </Button>
      ) : (
        <Button size="lg" variant="outline" className="h-12 text-base" disabled={busy !== null} onClick={() => void handleAdd()}>
          {busy === "cart" ? <Loader2 className="animate-spin" aria-hidden /> : <ShoppingCart aria-hidden />} Add to cart
        </Button>
      )}
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border bg-muted/60 px-4 py-3 text-sm">{children}</p>;
}
