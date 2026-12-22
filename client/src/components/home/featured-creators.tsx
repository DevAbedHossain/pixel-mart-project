import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Reveal } from "@/components/shared/reveal";
import { SectionHeading } from "@/components/shared/section-heading";
import type { CreatorCard } from "@/lib/api";
import { initials } from "@/lib/format";

export function FeaturedCreators({ creators }: { creators: CreatorCard[] }) {
  if (creators.length === 0) return null;

  return (
    <section aria-labelledby="creators-heading" className="py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            id="creators-heading"
            eyebrow="Featured creators"
            title="Meet the people behind the products"
            description="Independent designers, developers and writers selling on PixelMart."
          />
        </Reveal>

        <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {creators.map((creator, index) => (
            <li key={creator.id}>
              <Reveal delay={index * 0.05} className="h-full">
                <Link
                  href={`/sellers/${creator.id}`}
                  className="group flex h-full flex-col items-start rounded-xl border bg-card p-4 sm:p-6 transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <div className="flex w-full items-start justify-between">
                    <Avatar className="size-12 border sm:size-16">
                      {creator.image && <AvatarImage src={creator.image} alt="" />}
                      <AvatarFallback className="text-lg">{initials(creator.name)}</AvatarFallback>
                    </Avatar>
                    <ArrowUpRight
                      className="size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
                      aria-hidden
                    />
                  </div>
                  <h3 className="mt-4 text-base font-semibold sm:mt-5 sm:text-lg">{creator.name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {creator.productCount} published {creator.productCount === 1 ? "product" : "products"}
                  </p>
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
