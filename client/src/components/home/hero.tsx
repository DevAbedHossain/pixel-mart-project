import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeroSearch } from "@/components/home/hero-search";
import { Reveal } from "@/components/shared/reveal";
import type { ProductCard } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

const POPULAR = ["Figma", "Next.js", "Dashboard", "Icons", "Pitch deck"];

/** One product from each asset type, for the hero preview. */
function pickByCategory(products: ProductCard[], count: number): ProductCard[] {
  const seen = new Set<string>();
  const picks: ProductCard[] = [];
  for (const product of products) {
    if (seen.has(product.category.slug)) continue;
    seen.add(product.category.slug);
    picks.push(product);
    if (picks.length === count) break;
  }
  return picks;
}

export function Hero({ products }: { products: ProductCard[] }) {
  const tiles = pickByCategory(products, 4);

  return (
    <section className="relative overflow-hidden border-b">
      {/* Quiet pixel grid texture; decorative only. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background-image:linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] [background-size:48px_48px] opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
      />

      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pt-12 pb-16 sm:px-6 md:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:px-8 lg:pt-20 lg:pb-24">
        <Reveal>
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <span className="size-1.5 rounded-full bg-success" aria-hidden />
            Templates, UI kits, code, graphics and e-books
          </p>
          <h1 className="text-[2.5rem] leading-[1.08] font-semibold sm:text-5xl lg:text-[4rem]">
            Digital products made by <span className="text-primary italic">independent creators</span>.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground sm:text-xl">
            Find ready-to-use design and code for your next project. Pay securely in US dollars and download your files right
            after checkout.
          </p>

          <HeroSearch className="mt-8 max-w-xl" />

          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Popular:</span>
            {POPULAR.map((term) => (
              <Link
                key={term}
                href={`/explore?q=${encodeURIComponent(term)}`}
                className="rounded-full border bg-card px-3 py-1 text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                {term}
              </Link>
            ))}
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="h-11 px-5">
              <Link href="/explore">
                Explore products <ArrowRight aria-hidden />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="h-11 px-5">
              <Link href="/become-seller">Start selling</Link>
            </Button>
          </div>
        </Reveal>

        {/* Visual preview of different asset types, from real products. */}
        {tiles.length > 0 && (
          <Reveal delay={0.1}>
            <ul
              aria-label="Products by asset type"
              className="grid h-[26rem] grid-cols-2 grid-rows-3 gap-3 sm:h-[32rem] sm:gap-4 lg:h-[34rem]"
            >
              {tiles.map((product, index) => (
                <li key={product.id} className={cn((index === 0 || index === 2) && "row-span-2")}>
                  <Link
                    href={`/products/${product.slug}`}
                    className="group relative block h-full overflow-hidden rounded-2xl border bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <Image
                      src={product.thumbnail}
                      alt=""
                      fill
                      priority={index < 2}
                      sizes="(min-width: 1024px) 25vw, 50vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    <div className="absolute inset-x-2 bottom-2 rounded-xl bg-card/95 p-2.5 text-card-foreground shadow-sm sm:p-3">
                      <p className="text-[11px] font-semibold tracking-[0.08em] text-primary uppercase">
                        {product.category.name}
                      </p>
                      <p className="mt-0.5 truncate text-sm font-semibold">{product.name}</p>
                      <p className="text-sm text-muted-foreground tabular-nums">
                        {formatPrice(product.discountPrice ?? product.price)}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>
        )}
      </div>
    </section>
  );
}
