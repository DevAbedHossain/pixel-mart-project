import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BadgePercent,
  CreditCard,
  Download,
  Search,
  ShieldCheck,
  Store,
  PackagePlus,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/shared/reveal";
import { SectionHeading } from "@/components/shared/section-heading";
import { getCategories, getProductTotal } from "@/lib/api";
import { categoryIcon } from "@/lib/category-icons";

export const metadata: Metadata = {
  title: "About",
  description:
    "PixelMart is a marketplace where independent creators sell UI kits, templates, source code, graphics and e-books to buyers in Bangladesh.",
};

const VALUES: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: BadgeCheck,
    title: "Every product is checked",
    text: "Sellers are approved before they can list, and every product is reviewed by an admin before it goes live.",
  },
  {
    icon: ShieldCheck,
    title: "Payments you can trust",
    text: "Checkout runs through SSLCommerz. Your card or mobile banking details never reach PixelMart.",
  },
  {
    icon: BadgePercent,
    title: "Fair to creators",
    text: "Sellers keep 90% of every sale. The flat 10% commission is shown on every order in their dashboard.",
  },
  {
    icon: Download,
    title: "Yours to keep",
    text: "Buyers can download their files right after a verified payment, and again any time from their purchases.",
  },
];

const JOURNEYS: { label: string; title: string; steps: { icon: LucideIcon; title: string; text: string }[]; cta: { label: string; href: string } }[] = [
  {
    label: "For buyers",
    title: "Find it, pay in Taka, download.",
    steps: [
      { icon: Search, title: "Browse", text: "Search and filter by category, price, rating and file type." },
      { icon: CreditCard, title: "Pay securely", text: "Check out with cards or mobile banking through SSLCommerz." },
      { icon: Download, title: "Download", text: "Get your files right away, then leave a review." },
    ],
    cta: { label: "Explore products", href: "/explore" },
  },
  {
    label: "For sellers",
    title: "Apply once, then sell what you make.",
    steps: [
      { icon: Store, title: "Apply", text: "Tell us your store name and what you'll sell." },
      { icon: PackagePlus, title: "List products", text: "Add files, previews and prices. Each product is reviewed first." },
      { icon: Wallet, title: "Earn", text: "Track sales, commission and net earnings in one dashboard." },
    ],
    cta: { label: "Become a seller", href: "/become-seller" },
  },
];

export default async function AboutPage() {
  const [categories, productTotal] = await Promise.all([getCategories(), getProductTotal()]);
  const list = categories ?? [];

  // Live counts from the database; a count is hidden if the API didn't answer.
  const stats = [
    productTotal !== null && { value: productTotal.toLocaleString("en-US"), label: "Products on sale" },
    list.length > 0 && { value: String(list.length), label: "Categories" },
    { value: "90%", label: "Of each sale goes to the creator" },
    { value: "৳", label: "Prices and payments in Taka" },
  ].filter(Boolean) as { value: string; label: string }[];

  return (
    <>
      {/* Intro */}
      <section aria-labelledby="about-heading" className="border-b">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-[1.15fr_1fr] lg:items-end lg:px-8">
          <div>
            <p className="text-sm font-semibold tracking-[0.08em] text-warm uppercase">About PixelMart</p>
            <h1 id="about-heading" className="mt-3 text-4xl leading-[1.1] font-semibold sm:text-5xl lg:text-6xl">
              A marketplace for the things creators make on screen.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
              PixelMart connects independent designers, developers and writers with people who need their work: UI kits,
              website templates, source code, graphics, illustrations, e-books and presentation templates. One place to
              buy them, and one fair place to sell them.
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-3">
            {stats.map((stat) => (
              <div key={stat.label} className="rounded-2xl border bg-card p-5">
                <dt className="text-sm text-muted-foreground">{stat.label}</dt>
                <dd className="mt-2 font-heading text-4xl font-semibold tracking-tight">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Mission */}
      <section aria-labelledby="mission-heading" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-24 lg:px-8">
        <Reveal className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <p className="mb-3 text-xs font-semibold tracking-[0.08em] text-primary uppercase">Why it exists</p>
            <h2 id="mission-heading" className="text-3xl leading-tight font-semibold sm:text-4xl">
              Good digital work deserves a proper shop.
            </h2>
          </div>
          <div className="space-y-5 text-base leading-relaxed text-muted-foreground sm:text-lg">
            <p>
              Many creators sell templates and design assets through messages, shared drives and manual bank transfers.
              Buyers can&apos;t easily compare products or trust what they&apos;re getting, and sellers spend more time on
              delivery than on making things.
            </p>
            <p>
              PixelMart handles the parts in between. Products have clear previews, prices, file details and reviews from
              verified buyers. Payments are verified before a download unlocks. Sellers get a dashboard that shows exactly
              what they sold and what they earned.
            </p>
          </div>
        </Reveal>
      </section>

      {/* Values */}
      <section aria-labelledby="values-heading" className="border-y bg-card/60">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-24 lg:px-8">
          <Reveal>
            <SectionHeading id="values-heading" eyebrow="What we stand for" title="Built on trust from both sides" />
          </Reveal>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map((value, index) => (
              <li key={value.title}>
                <Reveal delay={index * 0.06} className="h-full rounded-2xl border bg-background p-6">
                  <span className="grid size-11 place-items-center rounded-xl bg-accent text-primary">
                    <value.icon className="size-5" aria-hidden />
                  </span>
                  <h3 className="mt-5 font-semibold">{value.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{value.text}</p>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Buyers and sellers */}
      <section aria-labelledby="journeys-heading" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-24 lg:px-8">
        <Reveal>
          <SectionHeading id="journeys-heading" eyebrow="How it works" title="Two sides, one simple marketplace" />
        </Reveal>
        <div className="grid gap-6 lg:grid-cols-2">
          {JOURNEYS.map((journey, index) => (
            <Reveal key={journey.label} delay={index * 0.08} className="h-full">
              <article className="flex h-full flex-col rounded-3xl border bg-card p-6 sm:p-8">
                <p className="text-xs font-semibold tracking-[0.08em] text-warm uppercase">{journey.label}</p>
                <h3 className="mt-2 font-heading text-2xl font-semibold tracking-tight">{journey.title}</h3>
                <ol className="mt-6 flex-1 space-y-5">
                  {journey.steps.map((step, stepIndex) => (
                    <li key={step.title} className="flex gap-4">
                      <span className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-primary">
                        <step.icon className="size-[18px]" aria-hidden />
                        <span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
                          {stepIndex + 1}
                        </span>
                      </span>
                      <div>
                        <p className="font-semibold">{step.title}</p>
                        <p className="mt-0.5 text-sm text-muted-foreground">{step.text}</p>
                      </div>
                    </li>
                  ))}
                </ol>
                <Link
                  href={journey.cta.href}
                  className="group mt-8 inline-flex items-center gap-1.5 self-start rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                >
                  {journey.cta.label}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Categories (live) */}
      {list.length > 0 && (
        <section aria-labelledby="catalog-heading" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 md:pb-24 lg:px-8">
          <Reveal>
            <SectionHeading
              id="catalog-heading"
              eyebrow="What you'll find"
              title={`${list.length} kinds of digital products`}
              action={{ label: "Browse everything", href: "/explore" }}
            />
          </Reveal>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {list.map((category) => {
              const Icon = categoryIcon(category.slug);
              return (
                <li key={category.id}>
                  <Link
                    href={`/explore?category=${category.slug}`}
                    className="group flex h-full gap-4 rounded-2xl border bg-card p-5 transition-colors hover:border-primary/40 hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-primary transition-colors group-hover:bg-background">
                      <Icon className="size-[18px]" aria-hidden />
                    </span>
                    <span>
                      <span className="block font-semibold">{category.name}</span>
                      <span className="mt-1 block text-sm text-muted-foreground">{category.description}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Closing call to action */}
      <section aria-labelledby="about-cta-heading" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 md:pb-24 lg:px-8">
        <Reveal>
          <div className="flex flex-col items-start gap-6 rounded-3xl bg-primary px-6 py-12 text-primary-foreground sm:px-12 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl">
              <h2 id="about-cta-heading" className="text-3xl leading-tight font-semibold">
                Ready to find your next asset?
              </h2>
              <p className="mt-3 opacity-85">Browse approved products from independent creators, or open your own store.</p>
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Button asChild size="lg" variant="secondary" className="h-11 px-5">
                <Link href="/explore">
                  Explore products <ArrowRight aria-hidden />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="ghost"
                className="h-11 px-5 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
              >
                <Link href="/become-seller">Become a seller</Link>
              </Button>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
