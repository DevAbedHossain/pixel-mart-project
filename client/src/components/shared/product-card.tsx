import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Rating } from "@/components/shared/rating";
import type { ProductCard as Product } from "@/lib/api";
import { formatPrice } from "@/lib/format";

/**
 * Product card used in every grid: equal height, 4:3 thumbnail, category, name,
 * seller, rating, price (regular price struck through when discounted) and a View details button.
 * The whole card is one link to the details page; the button is its visible call to action.
 */
export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const discounted = product.discountPrice !== null;

  return (
    <Link
      href={`/products/${product.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-xl border bg-card transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        <Image
          src={product.thumbnail}
          alt=""
          fill
          priority={priority}
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        {discounted && (
          <Badge className="absolute top-3 left-3 bg-background/90 text-foreground shadow-none backdrop-blur-none">
            Sale
          </Badge>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-xs font-medium text-muted-foreground">{product.category.name}</p>
        <h3 className="line-clamp-2 min-h-12 text-base leading-6 font-semibold">{product.name}</h3>
        <p className="text-sm text-muted-foreground">
          by <span className="text-foreground">{product.seller.name}</span>
        </p>

        <div className="mt-auto flex items-end justify-between gap-2 border-t pt-3">
          <Rating average={product.rating.average} count={product.rating.count} />
          <p className="text-right tabular-nums">
            {discounted && (
              <span className="mr-1.5 text-sm text-muted-foreground line-through">
                <span className="sr-only">Regular price </span>
                {formatPrice(product.price)}
              </span>
            )}
            <span className="font-semibold">
              {discounted && <span className="sr-only">Sale price </span>}
              {formatPrice(product.discountPrice ?? product.price)}
            </span>
          </p>
        </div>

        <span
          aria-hidden
          className="mt-2 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border bg-background text-sm font-medium transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground"
        >
          View details
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}
