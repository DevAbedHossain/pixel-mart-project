import Link from "next/link";
import { BookOpen, Code2, Component, Image as ImageIcon, LayoutTemplate, Layers, PenTool, Presentation } from "lucide-react";
import type { Category } from "@/lib/api";
import { Reveal } from "@/components/shared/reveal";

const ICONS: Record<string, typeof Layers> = {
  "website-templates": LayoutTemplate,
  "ui-kits": Component,
  "source-code": Code2,
  graphics: ImageIcon,
  illustrations: PenTool,
  "e-books": BookOpen,
  "presentation-templates": Presentation,
};

/** Browse by asset type: links to Explore filtered by category. */
export function CategoryStrip({ categories }: { categories: Category[] }) {
  if (categories.length === 0) return null;

  return (
    <section aria-labelledby="categories-heading" className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
      <Reveal>
        <h2 id="categories-heading" className="mb-5 font-sans text-sm font-semibold tracking-normal text-muted-foreground">
          Browse by asset type
        </h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {categories.map((category) => {
            const Icon = ICONS[category.slug] ?? Layers;
            return (
              <li key={category.id}>
                <Link
                  href={`/explore?category=${category.slug}`}
                  className="group flex h-full items-center gap-3 rounded-xl border bg-card px-3.5 py-3 text-sm font-medium transition-colors hover:border-primary/40 hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:flex-col lg:items-start lg:gap-4 lg:p-4"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-primary transition-colors group-hover:bg-background">
                    <Icon className="size-[18px]" aria-hidden />
                  </span>
                  {category.name}
                </Link>
              </li>
            );
          })}
        </ul>
      </Reveal>
    </section>
  );
}
