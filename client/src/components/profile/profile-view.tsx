"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, BadgeCheck, CalendarDays, Mail, ShieldCheck, Store, UserRound } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PasswordCard } from "@/components/profile/password-card";
import { ProfileForm, valuesOf, type ProfileValues } from "@/components/profile/profile-form";
import { getSellerProducts, type ProductCard } from "@/lib/api";
import { authClient, type SessionUser } from "@/lib/auth-client";
import { formatDate, formatPrice, initials } from "@/lib/format";
import { isHttpUrl } from "@/lib/validation";

const ROLE_LABEL = { buyer: "Buyer", seller: "Seller", admin: "Admin" } as const;

/** My Profile for buyers and sellers (brief: /dashboard/buyer/profile, /dashboard/seller/profile). */
export function ProfileView() {
  const { data: session } = authClient.useSession();
  const user = session?.user as SessionUser | undefined;

  if (!user) return <ProfileSkeleton />;
  return <ProfileLayout key={user.id} user={user} />;
}

function ProfileLayout({ user }: { user: SessionUser }) {
  // Lives here so the account card previews unsaved changes.
  const [values, setValues] = useState<ProfileValues>(() => valuesOf(user));
  const role = user.role ?? "buyer";

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
      <div className="space-y-6">
        <section aria-labelledby="details-heading" className="rounded-2xl border bg-card p-5 sm:p-6">
          <h2 id="details-heading" className="flex items-center gap-2 font-sans text-lg font-semibold tracking-normal">
            <UserRound className="size-5 text-primary" aria-hidden /> Profile details
          </h2>
          <p className="mt-1 mb-5 text-sm text-muted-foreground">
            {role === "seller" ? "Shown on your public seller page and product listings." : "Shown next to your reviews."}
          </p>
          <ProfileForm user={user} values={values} onChange={setValues} />
        </section>
        <PasswordCard />
      </div>

      <div className="order-first space-y-6 lg:sticky lg:top-24 lg:order-none">
        <AccountCard user={user} values={values} />
        {role === "seller" ? <SellerCard sellerId={user.id} /> : role === "buyer" ? <SellCard /> : null}
      </div>
    </div>
  );
}

/* ---------- Side cards ---------- */

function AccountCard({ user, values }: { user: SessionUser; values: ProfileValues }) {
  const role = user.role ?? "buyer";
  const active = user.status !== "blocked";
  const photo = isHttpUrl(values.image.trim()) ? values.image.trim() : undefined;
  const name = values.name.trim() || user.name;

  return (
    <section aria-labelledby="account-heading" className="rounded-2xl border bg-card p-5 sm:p-6">
      <h2 id="account-heading" className="sr-only">
        Account
      </h2>
      <div className="flex flex-col items-center text-center">
        <Avatar className="size-20 ring-4 ring-accent">
          <AvatarImage src={photo} alt="" className="object-cover" />
          <AvatarFallback className="text-lg">{initials(name)}</AvatarFallback>
        </Avatar>
        <p className="mt-3 font-heading text-xl font-semibold">{name}</p>
        {values.bio.trim() && <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{values.bio.trim()}</p>}
      </div>

      <dl className="mt-5 space-y-3 border-t pt-5 text-sm">
        <Info icon={Mail} label="Email" value={user.email} />
        <Info icon={BadgeCheck} label="Role" value={ROLE_LABEL[role]} />
        <div className="flex items-center gap-3">
          <ShieldCheck className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <dt className="text-muted-foreground">Status</dt>
          <dd className="ml-auto">
            <span
              className={
                active
                  ? "rounded-full bg-success/12 px-2.5 py-0.5 text-xs font-medium text-success"
                  : "rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-medium text-destructive"
              }
            >
              {active ? "Active" : "Blocked"}
            </span>
          </dd>
        </div>
        {user.createdAt && <Info icon={CalendarDays} label="Member since" value={formatDate(String(user.createdAt))} />}
      </dl>
      <p className="mt-4 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
        Your role and account status are managed by PixelMart and can&apos;t be changed here.
      </p>
    </section>
  );
}

function Info({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3">
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="ml-auto min-w-0 truncate font-medium" title={value}>
        {value}
      </dd>
    </div>
  );
}

/** Seller: link to the public profile, with the approved listings buyers see there. */
function SellerCard({ sellerId }: { sellerId: string }) {
  const [products, setProducts] = useState<ProductCard[] | null | undefined>(undefined);

  useEffect(() => {
    let stopped = false;
    void getSellerProducts(sellerId).then((items) => {
      if (!stopped) setProducts(items);
    });
    return () => {
      stopped = true;
    };
  }, [sellerId]);

  return (
    <section aria-labelledby="public-heading" className="rounded-2xl border bg-card p-5 sm:p-6">
      <h2 id="public-heading" className="flex items-center gap-2 font-sans text-lg font-semibold tracking-normal">
        <Store className="size-5 text-primary" aria-hidden /> Public profile
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {products === undefined
          ? "Loading your listings…"
          : products === null
            ? "Couldn't load your listings right now."
            : `${products.length} approved ${products.length === 1 ? "product" : "products"} on sale.`}
      </p>

      {products && products.length > 0 && (
        <ul className="mt-4 space-y-3">
          {products.slice(0, 3).map((product) => (
            <li key={product.id}>
              <Link href={`/products/${product.slug}`} className="flex items-center gap-3 rounded-lg hover:bg-muted/60">
                <span className="relative aspect-[4/3] w-14 shrink-0 overflow-hidden rounded-md bg-muted">
                  <Image src={product.thumbnail} alt="" fill sizes="56px" className="object-cover" />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{product.name}</span>
                <span className="text-sm tabular-nums text-muted-foreground">{formatPrice(product.discountPrice ?? product.price)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {products === undefined && <Skeleton className="mt-4 h-24 rounded-lg" />}

      <Button asChild variant="outline" className="mt-5 w-full">
        <Link href={`/sellers/${sellerId}`}>
          View public profile <ArrowUpRight aria-hidden />
        </Link>
      </Button>
    </section>
  );
}

function SellCard() {
  return (
    <section aria-labelledby="sell-heading" className="rounded-2xl border bg-accent/40 p-5 sm:p-6">
      <h2 id="sell-heading" className="font-sans text-lg font-semibold tracking-normal">
        Want to sell your work?
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">Apply to become a seller and keep 90% of every sale.</p>
      <Button asChild className="mt-4">
        <Link href="/become-seller">Become a seller</Link>
      </Button>
    </section>
  );
}

function ProfileSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]" aria-busy="true" aria-label="Loading profile">
      <Skeleton className="h-[36rem] rounded-2xl" />
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  );
}
