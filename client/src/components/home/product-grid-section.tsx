import { ProductCard } from "@/components/shared/product-card";
import { Reveal } from "@/components/shared/reveal";
import { SectionHeading } from "@/components/shared/section-heading";
import type { ProductCard as Product } from "@/lib/api";
import { cn } from "@/lib/utils";

/** A headed grid of equal product cards (Featured, Recently added). */
export function ProductGridSection({
  id,
  eyebrow,
  title,
  description,
  products,
  action,
  columns = 3,
  muted = false,
}: {
  id: string;
  eyebrow: string;
  title: string;
  description?: string;
  products: Product[];
  action?: { label: string; href: string };
  columns?: 3 | 4;
  muted?: boolean;
}) {
  if (products.length === 0) return null;

  return (
    <section aria-labelledby={`${id}-heading`} className={cn("py-16 md:py-24", muted && "bg-muted/60")}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading id={`${id}-heading`} eyebrow={eyebrow} title={title} description={description} action={action} />
        </Reveal>
        <ul
          className={cn("grid gap-5 sm:grid-cols-2", columns === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4")}
        >
          {products.map((product, index) => (
            // Phones show the first 4 of a 4-column section to keep the page short.
            <li key={product.id} className={cn(columns === 4 && index >= 4 && "hidden sm:block")}>
              <Reveal delay={Math.min(index, 5) * 0.05} className="h-full">
                <ProductCard product={product} />
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
