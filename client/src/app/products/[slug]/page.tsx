import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, ChevronRight, Download, FileArchive, HardDrive, MessageSquareText, ShieldCheck, Star } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/shared/product-card";
import { Rating } from "@/components/shared/rating";
import { ProductGallery } from "@/components/product/product-gallery";
import { PurchaseActions } from "@/components/product/purchase-actions";
import { getProduct } from "@/lib/api";
import { formatBytes, formatDate, formatPrice, initials, percentOff } from "@/lib/format";

export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const result = await getProduct(slug);
  if (result.status !== "ok") return { title: "Product" };
  const product = result.data;
  return {
    title: product.name,
    description: product.shortDescription,
    openGraph: { title: product.name, description: product.shortDescription, images: [product.thumbnail] },
  };
}

export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const result = await getProduct(slug);
  if (result.status === "not_found") notFound();
  if (result.status === "error") {
    // Handled by app/error.tsx, which offers a retry.
    throw new Error("The marketplace server didn't respond.");
  }

  const product = result.data;
  const discounted = product.discountPrice !== null;
  const edited = product.updatedAt !== product.createdAt;

  const facts = [
    { icon: FileArchive, label: "File type", value: `.${product.fileType.toLowerCase()}` },
    { icon: HardDrive, label: "File size", value: formatBytes(product.fileSize) },
    { icon: CalendarClock, label: edited ? "Last updated" : "Published", value: formatDate(product.updatedAt) },
    { icon: Download, label: "Sales", value: product.totalSales.toLocaleString("en-US") },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-12 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-6">
        <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          <li>
            <Link href="/explore" className="hover:text-foreground hover:underline">
              Explore
            </Link>
          </li>
          <li className="flex items-center gap-1.5">
            <ChevronRight className="size-3.5" aria-hidden />
            <Link href={`/explore?category=${product.category.slug}`} className="hover:text-foreground hover:underline">
              {product.category.name}
            </Link>
          </li>
          <li className="flex min-w-0 items-center gap-1.5">
            <ChevronRight className="size-3.5 shrink-0" aria-hidden />
            <span aria-current="page" className="max-w-[16rem] truncate text-foreground">
              {product.name}
            </span>
          </li>
        </ol>
      </nav>

      <div className="grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
        <ProductGallery name={product.name} images={[product.thumbnail, ...product.previewImages]} />

        <div>
          <Link
            href={`/explore?category=${product.category.slug}`}
            className="inline-flex rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground hover:bg-primary hover:text-primary-foreground"
          >
            {product.category.name}
          </Link>
          <h1 className="mt-4 text-3xl leading-tight font-semibold sm:text-4xl">{product.name}</h1>
          <p className="mt-3 text-lg text-muted-foreground">{product.shortDescription}</p>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <a href="#reviews" className="rounded-md hover:underline">
              <Rating average={product.rating.average} count={product.rating.count} />
            </a>
            <span className="text-sm text-muted-foreground">
              {product.totalSales > 0 ? `${product.totalSales.toLocaleString("en-US")} sold` : "New release"}
            </span>
          </div>

          <Link
            href={`/sellers/${product.seller.id}`}
            className="group mt-6 flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Avatar className="size-10 border">
              {product.seller.image && <AvatarImage src={product.seller.image} alt="" />}
              <AvatarFallback>{initials(product.seller.name)}</AvatarFallback>
            </Avatar>
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-muted-foreground">Sold by</span>
              <span className="block truncate font-semibold">{product.seller.name}</span>
            </span>
            <span className="flex items-center gap-1 pr-1 text-sm font-medium text-primary">
              View profile <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </span>
          </Link>

          <div className="mt-6 rounded-2xl border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="font-heading text-4xl font-semibold tracking-tight tabular-nums">
                {discounted && <span className="sr-only">Sale price </span>}
                {formatPrice(product.discountPrice ?? product.price)}
              </p>
              {product.discountPrice && (
                <>
                  <p className="text-lg text-muted-foreground line-through tabular-nums">
                    <span className="sr-only">Regular price </span>
                    {formatPrice(product.price)}
                  </p>
                  <span className="rounded-full bg-success/15 px-2.5 py-0.5 text-sm font-semibold text-success">
                    Save {percentOff(product.price, product.discountPrice)}%
                  </span>
                </>
              )}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">One-time payment. Prices in Bangladeshi Taka.</p>

            <div className="mt-5">
              <PurchaseActions productId={product.id} sellerId={product.seller.id} slug={product.slug} />
            </div>

            <ul className="mt-5 space-y-2 border-t pt-5 text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-success" aria-hidden /> Secure checkout with SSLCommerz
              </li>
              <li className="flex items-center gap-2">
                <Download className="size-4 text-success" aria-hidden /> Instant download after payment
              </li>
            </ul>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-3">
            {facts.map((fact) => (
              <div key={fact.label} className="flex items-center gap-3 rounded-xl border p-3">
                <fact.icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0">
                  <dt className="text-xs text-muted-foreground">{fact.label}</dt>
                  <dd className="truncate text-sm font-semibold">{fact.value}</dd>
                </div>
              </div>
            ))}
          </dl>

          {product.tags.length > 0 && (
            <div className="mt-6">
              <h2 className="sr-only">Tags</h2>
              <ul className="flex flex-wrap gap-2">
                {product.tags.map((tag) => (
                  <li key={tag}>
                    <Link
                      href={`/explore?q=${encodeURIComponent(tag)}`}
                      className="inline-flex rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                    >
                      #{tag}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="mt-14 grid gap-10 border-t pt-12 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
        <section aria-labelledby="description-heading">
          <h2 id="description-heading" className="text-2xl font-semibold sm:text-3xl">
            About this product
          </h2>
          <div className="mt-4 space-y-4 text-base leading-relaxed whitespace-pre-line text-muted-foreground">
            {product.description}
          </div>
        </section>

        <section id="reviews" aria-labelledby="reviews-heading" className="scroll-mt-24">
          <h2 id="reviews-heading" className="text-2xl font-semibold sm:text-3xl">
            Reviews
          </h2>
          <div className="mt-4 flex items-center gap-4 rounded-2xl border bg-card p-5">
            <div className="text-center">
              <p className="font-heading text-4xl font-semibold">{product.rating.count > 0 ? product.rating.average.toFixed(1) : "–"}</p>
              <div className="mt-1 flex gap-0.5" aria-hidden>
                {Array.from({ length: 5 }, (_, i) => (
                  <Star
                    key={i}
                    className={`size-3.5 ${i < Math.round(product.rating.average) ? "fill-warm text-warm" : "text-muted-foreground/40"}`}
                  />
                ))}
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              {product.rating.count > 0
                ? `Based on ${product.rating.count} review${product.rating.count === 1 ? "" : "s"} from verified buyers.`
                : "No reviews yet. Only buyers who purchased this product can review it."}
            </p>
          </div>
          {/* Review list: shown here once the reviews API (backend "reviews" commit) is built. */}
          {product.rating.count === 0 && (
            <div className="mt-4 flex flex-col items-center rounded-2xl border border-dashed px-6 py-10 text-center">
              <MessageSquareText className="size-6 text-muted-foreground" aria-hidden />
              <p className="mt-3 font-medium">Be the first to review</p>
              <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                Bought this product? You can leave a review from My Reviews in your dashboard.
              </p>
            </div>
          )}
        </section>
      </div>

      {product.related.length > 0 && (
        <section aria-labelledby="related-heading" className="mt-16 border-t pt-12">
          <div className="mb-6 flex items-end justify-between gap-4">
            <h2 id="related-heading" className="text-2xl font-semibold sm:text-3xl">
              More in {product.category.name}
            </h2>
            <Button asChild variant="ghost" className="shrink-0">
              <Link href={`/explore?category=${product.category.slug}`}>
                See all <ChevronRight aria-hidden />
              </Link>
            </Button>
          </div>
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {product.related.slice(0, 4).map((item) => (
              <li key={item.id}>
                <ProductCard product={item} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
