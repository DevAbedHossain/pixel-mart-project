import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/shared/reveal";

const PERKS = ["Keep 90% of every sale", "Sales and earnings dashboard", "Every product reviewed before launch"];

export function SellerCta() {
  return (
    <section aria-labelledby="sell-heading" className="py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="grid gap-8 overflow-hidden rounded-3xl bg-primary px-6 py-12 text-primary-foreground sm:px-12 md:py-16 lg:grid-cols-[1.4fr_1fr] lg:items-center">
            <div>
              <p className="mb-3 text-xs font-semibold tracking-[0.08em] uppercase opacity-80">Become a seller</p>
              <h2 id="sell-heading" className="text-3xl leading-tight font-semibold sm:text-4xl">
                Sell your work to buyers who are already looking for it.
              </h2>
              <p className="mt-4 max-w-lg text-base leading-relaxed opacity-85">
                Apply with your store name and a short description. Once approved, you can list products straight away.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg" variant="secondary" className="h-11 px-5">
                  <Link href="/become-seller">
                    Apply to sell <ArrowRight aria-hidden />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="ghost"
                  className="h-11 px-5 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
                >
                  <Link href="#how-it-works">How selling works</Link>
                </Button>
              </div>
            </div>
            <ul className="space-y-4">
              {PERKS.map((perk) => (
                <li key={perk} className="flex items-center gap-3 text-base">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-foreground/15">
                    <Check className="size-4" aria-hidden />
                  </span>
                  {perk}
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
