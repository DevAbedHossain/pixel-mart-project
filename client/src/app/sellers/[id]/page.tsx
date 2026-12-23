import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BadgeCheck, CalendarDays, Package, ShoppingBag, Star } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ProductCard } from "@/components/shared/product-card";
import { getSellerProducts, getSellerProfile } from "@/lib/api";
import { formatDate, initials } from "@/lib/format";

export async function generateMetadata({ params }: PageProps<"/sellers/[id]">): Promise<Metadata> {
  const { id } = await params;
  const result = await getSellerProfile(id);
  if (result.status !== "ok") return { title: "Seller" };
  return { title: result.data.name, description: result.data.bio ?? `Digital products by ${result.data.name} on PixelMart.` };
}

/** Public seller profile: who they are and their approved products. */
export default async function SellerPage({ params }: PageProps<"/sellers/[id]">) {
  const { id } = await params;
  const [profile, products] = await Promise.all([getSellerProfile(id), getSellerProducts(id)]);
  if (profile.status === "not_found") notFound();
  if (profile.status === "error") throw new Error("The marketplace server didn't respond.");

  const seller = profile.data;
  const stats = [
    { icon: Package, label: "Products", value: seller.stats.productCount.toLocaleString("en-US") },
    { icon: ShoppingBag, label: "Sales", value: seller.stats.totalSales.toLocaleString("en-US") },
    { icon: Star, label: "Avg. rating", value: seller.stats.averageRating > 0 ? seller.stats.averageRating.toFixed(1) : "–" },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 md:py-14 lg:px-8">
      <header className="flex flex-col gap-6 rounded-3xl border bg-card p-6 sm:p-8 md:flex-row md:items-center">
        <Avatar className="size-20 border sm:size-24">
          {seller.image && <AvatarImage src={seller.image} alt="" />}
          <AvatarFallback className="text-2xl">{initials(seller.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.08em] text-warm uppercase">
            Creator
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium tracking-normal text-primary normal-case">
              <BadgeCheck className="size-3.5" aria-hidden /> Verified seller
            </span>
          </p>
          <h1 className="mt-1 text-3xl leading-tight font-semibold sm:text-4xl">{seller.name}</h1>
          {seller.bio && <p className="mt-2 max-w-2xl text-muted-foreground">{seller.bio}</p>}
          <p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground">
            <CalendarDays className="size-4" aria-hidden /> On PixelMart since {formatDate(seller.joinedAt)}
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-3 md:w-80">
          {stats.map((stat) => (
            <div key={stat.label} className="flex flex-col items-center rounded-xl bg-muted/70 p-3 text-center">
              <stat.icon className="size-4 text-primary" aria-hidden />
              <dt className="order-last text-xs text-muted-foreground">{stat.label}</dt>
              <dd className="mt-1.5 font-heading text-2xl font-semibold">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </header>

      <section aria-labelledby="seller-products-heading" className="mt-12">
        <h2 id="seller-products-heading" className="mb-6 text-2xl font-semibold sm:text-3xl">
          Products by {seller.name}
        </h2>
        {products === null ? (
          <p className="rounded-2xl border border-dashed p-10 text-center text-muted-foreground">
            We couldn&apos;t load this creator&apos;s products. Please try again.
          </p>
        ) : products.length === 0 ? (
          <p className="rounded-2xl border border-dashed p-10 text-center text-muted-foreground">No products published yet.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((product) => (
              <li key={product.id}>
                <ProductCard product={product} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
