import type { Metadata } from "next";
import { BadgePercent, ClipboardCheck, Download, PackagePlus, Store, Wallet } from "lucide-react";
import { BecomeSellerPanel } from "@/components/seller/become-seller-panel";
import { getCategories } from "@/lib/api";

export const metadata: Metadata = {
  title: "Become a Seller",
  description: "Sell UI kits, templates, source code, graphics and e-books on PixelMart. Apply for a seller account in minutes.",
};

const BENEFITS = [
  { icon: BadgePercent, title: "Keep 90% of every sale", text: "A flat 10% platform commission. No listing or monthly fees." },
  { icon: Download, title: "Instant delivery", text: "Buyers download your files right after payment. You don't send anything." },
  { icon: Wallet, title: "Clear earnings", text: "See gross sales, commission and net earnings for every order in your dashboard." },
];

const STEPS = [
  { icon: Store, title: "Apply", text: "Tell us about your store and what you make." },
  { icon: ClipboardCheck, title: "Get approved", text: "An admin reviews your application." },
  { icon: PackagePlus, title: "Start selling", text: "Add products. Each one is checked before it goes live." },
];

export default async function BecomeSellerPage() {
  const categories = (await getCategories()) ?? [];

  return (
    <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:px-6 md:py-16 lg:grid-cols-[0.9fr_1fr] lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:gap-y-10 lg:px-8">
      {/* Phones: heading, form, details. Desktop: heading and details on the left, form on the right. */}
      <div>
        <p className="text-sm font-semibold tracking-[0.08em] text-warm uppercase">For creators</p>
        <h1 className="mt-3 text-4xl leading-tight font-semibold sm:text-5xl">Turn your work into a store.</h1>
        <p className="mt-4 max-w-lg text-lg text-muted-foreground">
          Sell UI kits, templates, source code, graphics, e-books and more to buyers across Bangladesh.
        </p>
      </div>

      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <BecomeSellerPanel categories={categories} />
      </div>

      <div className="lg:col-start-1">
        <ul className="space-y-5">
          {BENEFITS.map((benefit) => (
            <li key={benefit.title} className="flex gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                <benefit.icon className="size-5" aria-hidden />
              </span>
              <div>
                <p className="font-semibold">{benefit.title}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">{benefit.text}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-10 border-t pt-8">
          <h2 className="font-sans text-sm font-semibold tracking-[0.08em] text-muted-foreground uppercase">How it works</h2>
          <ol className="mt-5 grid gap-4 sm:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="rounded-2xl border bg-card p-4">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <span className="grid size-6 place-items-center rounded-full bg-primary text-xs text-primary-foreground">
                    {index + 1}
                  </span>
                  {step.title}
                </span>
                <p className="mt-2 text-sm text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
