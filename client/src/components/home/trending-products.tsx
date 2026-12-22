import Image from "next/image";
import Link from "next/link";
import { Rating } from "@/components/shared/rating";
import { Reveal } from "@/components/shared/reveal";
import { SectionHeading } from "@/components/shared/section-heading";
import type { ProductCard } from "@/lib/api";
import { formatPrice } from "@/lib/format";

/** Ranked list by total sales (a different layout from the card grids, for rhythm). */
export function TrendingProducts({ products }: { products: ProductCard[] }) {
  if (products.length === 0) return null;

  return (
    <section aria-labelledby="trending-heading" className="bg-muted/60 py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            id="trending-heading"
            eyebrow="Trending"
            title="What buyers are picking up"
            description="Ranked by total sales across the marketplace."
            action={{ label: "See best sellers", href: "/explore?sort=best_selling" }}
          />
        </Reveal>

        <ol className="grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-2">
          {products.map((product, index) => (
            <li key={product.id} className="min-w-0">
              <Reveal delay={Math.min(index, 6) * 0.04}>
                <Link
                  href={`/products/${product.slug}`}
                  className="group flex items-center gap-3 rounded-xl border bg-card p-3 sm:gap-4 transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span className="w-7 shrink-0 text-center font-heading text-xl sm:w-8 sm:text-2xl font-semibold text-warm tabular-nums" aria-hidden>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="sr-only">Rank {index + 1}: </span>
                  <span className="relative aspect-[4/3] w-20 shrink-0 overflow-hidden rounded-lg bg-muted sm:w-28">
                    <Image src={product.thumbnail} alt="" fill sizes="112px" className="object-cover" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 font-semibold group-hover:text-primary sm:line-clamp-1">{product.name}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {product.category.name} · {product.seller.name}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <Rating average={product.rating.average} count={product.rating.count} />
                      {product.totalSales > 0 && (
                        <span className="text-sm text-muted-foreground">{product.totalSales} sold</span>
                      )}
                    </span>
                  </span>
                  <span className="shrink-0 self-start pt-0.5 text-sm font-semibold tabular-nums sm:self-center sm:text-base">
                    {formatPrice(product.discountPrice ?? product.price)}
                  </span>
                </Link>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
