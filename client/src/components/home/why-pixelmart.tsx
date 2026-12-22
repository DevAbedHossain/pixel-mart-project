import { Download, FileSearch, ShieldCheck, Store } from "lucide-react";
import { Reveal } from "@/components/shared/reveal";

const POINTS = [
  {
    Icon: ShieldCheck,
    title: "Secure purchases",
    text: "Checkout runs through SSLCommerz, and our server verifies every payment with the gateway before an order is marked paid.",
  },
  {
    Icon: Download,
    title: "Instant downloads",
    text: "Your files are ready in your library as soon as payment is confirmed. Download links are private to you.",
  },
  {
    Icon: Store,
    title: "Creator-friendly selling",
    text: "Sellers get a dashboard for products, sales and earnings, and keep 90% of every sale.",
  },
  {
    Icon: FileSearch,
    title: "Transparent product information",
    text: "File type, file size, price, seller and verified reviews are shown before you buy.",
  },
];

/** Left: heading and intro. Right: four points in a 2×2 grid. */
export function WhyPixelMart() {
  return (
    <section aria-labelledby="why-heading" className="border-y bg-card py-16 md:py-24">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.4fr] lg:gap-16 lg:px-8">
        <Reveal>
          <p className="mb-3 text-xs font-semibold tracking-[0.08em] text-primary uppercase">Why PixelMart</p>
          <h2 id="why-heading" className="text-3xl leading-tight font-semibold sm:text-4xl">
            Built for buyers and the creators they buy from.
          </h2>
          <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground">
            Every product is reviewed by our team before it goes live, so what you see in the catalog is ready to use.
          </p>
        </Reveal>

        <ul className="grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-2">
          {POINTS.map(({ Icon, title, text }, index) => (
            <li key={title} className="bg-card">
              <Reveal delay={index * 0.05} className="h-full p-6 sm:p-8">
                <Icon className="size-6 text-primary" strokeWidth={1.75} aria-hidden />
                <h3 className="mt-5 text-base font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
