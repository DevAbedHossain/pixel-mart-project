"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, BadgeCheck, CalendarDays, Eye, Package, PackagePlus, ShoppingBag, Star } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductCard } from "@/components/shared/product-card";
import type { ProfileValues } from "@/components/profile/profile-form";
import { getSellerProducts, getSellerProfile, type ProductCard as Product, type SellerProfile } from "@/lib/api";
import { formatDate, initials } from "@/lib/format";
import { isHttpUrl } from "@/lib/validation";

export type SellerPublic =
  | { state: "loading" }
  | { state: "error" }
  | { state: "ready"; profile: SellerProfile; products: Product[] };

/** The seller's public page data: profile stats and approved products, as buyers see them. */
export function useSellerPublic(sellerId: string): SellerPublic {
  const [data, setData] = useState<SellerPublic>({ state: "loading" });

  useEffect(() => {
    let stopped = false;
    void Promise.all([getSellerProfile(sellerId), getSellerProducts(sellerId)]).then(([profile, products]) => {
      if (stopped) return;
      setData(profile.status === "ok" && products ? { state: "ready", profile: profile.data, products } : { state: "error" });
    });
    return () => {
      stopped = true;
    };
  }, [sellerId]);

  return data;
}

/**
 * The header buyers see on /sellers/:id. Name, photo and bio come from the form,
 * so unsaved edits show here first; the stats come from the seller's real data.
 */
export function SellerPreview({ sellerId, values, data }: { sellerId: string; values: ProfileValues; data: SellerPublic }) {
  const photo = isHttpUrl(values.image.trim()) ? values.image.trim() : undefined;
  const name = values.name.trim() || "Your name";
  const bio = values.bio.trim();
  const ready = data.state === "ready";

  const stats = [
    { icon: Package, label: "Products", value: ready ? String(data.profile.stats.productCount) : "–" },
    { icon: ShoppingBag, label: "Sales", value: ready ? data.profile.stats.totalSales.toLocaleString("en-US") : "–" },
    {
      icon: Star,
      label: "Avg. rating",
      value: ready && data.profile.stats.averageRating > 0 ? data.profile.stats.averageRating.toFixed(1) : "–",
    },
  ];

  return (
    <section aria-labelledby="preview-heading" className="overflow-hidden rounded-2xl border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/40 px-5 py-3 sm:px-6">
        <h2 id="preview-heading" className="flex items-center gap-2 font-sans text-sm font-medium tracking-normal text-muted-foreground">
          <Eye className="size-4" aria-hidden /> Public profile preview
        </h2>
        <Link
          href={`/sellers/${sellerId}`}
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          View public page <ArrowUpRight className="size-3.5" aria-hidden />
        </Link>
      </div>

      <div className="flex flex-col gap-6 p-5 sm:p-6 md:flex-row md:items-center">
        <Avatar className="size-20 border sm:size-24">
          <AvatarImage src={photo} alt="" className="object-cover" />
          <AvatarFallback className="text-2xl">{initials(name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.08em] text-warm uppercase">
            Creator
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium tracking-normal text-primary normal-case">
              <BadgeCheck className="size-3.5" aria-hidden /> Verified seller
            </span>
          </p>
          <p className="mt-1 font-heading text-2xl leading-tight font-semibold break-words sm:text-3xl">{name}</p>
          {bio ? (
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">{bio}</p>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground italic">Add a bio below so buyers know who you are.</p>
          )}
          {ready && (
            <p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground">
              <CalendarDays className="size-4" aria-hidden /> On PixelMart since {formatDate(data.profile.joinedAt)}
            </p>
          )}
        </div>
        <dl className="grid grid-cols-3 gap-3 md:w-80">
          {stats.map((stat) => (
            <div key={stat.label} className="flex flex-col items-center rounded-xl bg-muted/70 p-3 text-center">
              <stat.icon className="size-4 text-primary" aria-hidden />
              <dt className="order-last text-xs text-muted-foreground">{stat.label}</dt>
              <dd className="mt-1.5 font-heading text-2xl font-semibold tabular-nums">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {data.state === "error" && (
        <p role="status" className="border-t px-5 py-3 text-sm text-muted-foreground sm:px-6">
          Couldn&apos;t load your sales numbers right now. Reload the page to try again.
        </p>
      )}
    </section>
  );
}

/** Approved products, exactly as they appear on the public page. */
export function SellerListings({ data }: { data: SellerPublic }) {
  return (
    <section aria-labelledby="listings-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="listings-heading" className="font-sans text-lg font-semibold tracking-normal">
            Approved listings
            {data.state === "ready" && <span className="ml-2 text-muted-foreground tabular-nums">({data.products.length})</span>}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">Live on the marketplace and shown on your public page.</p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/dashboard/seller/products">Manage products</Link>
        </Button>
      </div>

      {data.state === "loading" && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-busy="true" aria-label="Loading listings">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-80 rounded-xl" />
          ))}
        </div>
      )}
      {data.state === "error" && (
        <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          We couldn&apos;t load your listings. Reload the page to try again.
        </p>
      )}
      {data.state === "ready" &&
        (data.products.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-dashed px-6 py-12 text-center">
            <span className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
              <Package className="size-5" aria-hidden />
            </span>
            <p className="mt-3 font-medium">No approved products yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Products appear here once an admin approves them.</p>
            <Button asChild size="sm" className="mt-4">
              <Link href="/dashboard/seller/products/add">
                <PackagePlus aria-hidden /> Add a product
              </Link>
            </Button>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {data.products.map((product) => (
              <li key={product.id}>
                <ProductCard product={product} />
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
