"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Reveal } from "@/components/shared/reveal";
import { SectionHeading } from "@/components/shared/section-heading";

const STEPS = {
  buyers: [
    { title: "Find what you need", text: "Search by name, creator or tag, then filter by category, price, rating and file type." },
    { title: "Pay securely", text: "Check the order summary, then pay through SSLCommerz by card or mobile banking." },
    { title: "Download any time", text: "Purchased files stay in your library, and you can review what you bought." },
  ],
  sellers: [
    { title: "Apply to sell", text: "Send your store name and a short description. Our team reviews every application." },
    { title: "List your products", text: "Add images, a description, price and your file. Each product is approved before it goes live." },
    { title: "Earn from every sale", text: "Keep 90% of each sale and follow your sales and earnings in your dashboard." },
  ],
};

function StepList({ steps }: { steps: { title: string; text: string }[] }) {
  return (
    <ol className="grid gap-5 md:grid-cols-3">
      {steps.map((step, index) => (
        <li key={step.title} className="relative rounded-xl border bg-card p-6">
          <span className="grid size-10 place-items-center rounded-full bg-primary font-heading text-lg font-semibold text-primary-foreground">
            {index + 1}
          </span>
          <h3 className="mt-5 text-base font-semibold">{step.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
        </li>
      ))}
    </ol>
  );
}

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-heading" className="scroll-mt-20 py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading id="how-heading" eyebrow="How it works" title="Three steps, whichever side you're on" />
        </Reveal>
        <Reveal delay={0.05}>
          <Tabs defaultValue="buyers">
            <TabsList className="mb-6">
              <TabsTrigger value="buyers" className="px-4">
                For buyers
              </TabsTrigger>
              <TabsTrigger value="sellers" className="px-4">
                For sellers
              </TabsTrigger>
            </TabsList>
            <TabsContent value="buyers">
              <StepList steps={STEPS.buyers} />
            </TabsContent>
            <TabsContent value="sellers">
              <StepList steps={STEPS.sellers} />
            </TabsContent>
          </Tabs>
        </Reveal>
      </div>
    </section>
  );
}
