import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown, Mail, MapPin, Phone, type LucideIcon } from "lucide-react";
import { ContactForm } from "@/components/contact/contact-form";
import { FacebookIcon, GitHubIcon, LinkedInIcon, XIcon } from "@/components/shared/social-icons";
import { contact } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "Questions about an order, a payment or selling on PixelMart? Get in touch with the PixelMart team.",
};

const CHANNELS: { icon: LucideIcon; label: string; value: string; href?: string }[] = [
  { icon: Mail, label: "Email", value: contact.email, href: `mailto:${contact.email}` },
  { icon: Phone, label: "Phone", value: contact.phone, href: `tel:${contact.phone.replace(/[^+\d]/g, "")}` },
  { icon: MapPin, label: "Office", value: contact.address },
];

const SOCIALS = [
  { label: "X", href: contact.social.x, Icon: XIcon },
  { label: "Facebook", href: contact.social.facebook, Icon: FacebookIcon },
  { label: "LinkedIn", href: contact.social.linkedin, Icon: LinkedInIcon },
  { label: "GitHub", href: contact.social.github, Icon: GitHubIcon },
];

const FAQS: { q: string; a: React.ReactNode }[] = [
  {
    q: "Where do I find the files I bought?",
    a: (
      <>
        Your downloads unlock as soon as the payment is verified. Find them any time under{" "}
        <Link href="/dashboard/buyer/purchases" className="font-medium text-primary underline-offset-4 hover:underline">
          My Purchases
        </Link>{" "}
        in your dashboard.
      </>
    ),
  },
  {
    q: "Which payment methods can I use?",
    a: "Checkout runs through SSLCommerz, so you can pay with cards, mobile banking and internet banking. PixelMart never sees your card or account details.",
  },
  {
    q: "My payment went through but the order isn't showing.",
    a: "Orders are confirmed once SSLCommerz verifies the payment. If it still isn't there after a few minutes, contact us with your transaction ID.",
  },
  {
    q: "How do I start selling?",
    a: (
      <>
        Apply from the{" "}
        <Link href="/become-seller" className="font-medium text-primary underline-offset-4 hover:underline">
          Become a Seller
        </Link>{" "}
        page. Once an admin approves your application, you can add products. Sellers keep 90% of each sale.
      </>
    ),
  },
];

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 md:py-16 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-[0.9fr_1fr] lg:gap-16">
        <div>
          <p className="text-sm font-semibold tracking-[0.08em] text-warm uppercase">Contact</p>
          <h1 className="mt-3 text-4xl leading-tight font-semibold sm:text-5xl">We&apos;re here to help.</h1>
          <p className="mt-4 max-w-lg text-lg text-muted-foreground">
            Questions about an order, a payment or selling on PixelMart? Send us a message and the team will get back to
            you by email.
          </p>

          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {CHANNELS.map((channel) => {
              const inner = (
                <>
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-primary">
                    <channel.icon className="size-[18px]" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm text-muted-foreground">{channel.label}</span>
                    <span className="block truncate font-medium">{channel.value}</span>
                  </span>
                </>
              );
              const box = "flex h-full items-center gap-3.5 rounded-2xl border bg-card p-4";
              return (
                <li key={channel.label} className={channel.label === "Email" ? "sm:col-span-2 lg:col-span-1 xl:col-span-2" : undefined}>
                  {channel.href ? (
                    <a
                      href={channel.href}
                      className={`${box} transition-colors hover:border-primary/40 hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`}
                    >
                      {inner}
                    </a>
                  ) : (
                    <div className={box}>{inner}</div>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="mt-8">
            <h2 className="font-sans text-sm font-semibold tracking-normal text-muted-foreground">Follow PixelMart</h2>
            <ul className="mt-3 flex gap-2">
              {SOCIALS.map(({ label, href, Icon }) => (
                <li key={label}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`PixelMart on ${label}`}
                    className="grid size-10 place-items-center rounded-lg border bg-card text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <Icon className="size-4" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <section aria-labelledby="form-heading" className="rounded-3xl border bg-card p-6 shadow-sm sm:p-8">
          <h2 id="form-heading" className="font-sans text-xl font-semibold tracking-normal">
            Send us a message
          </h2>
          <p className="mt-1.5 mb-6 text-sm text-muted-foreground">All fields are required.</p>
          <ContactForm />
        </section>
      </div>

      <section aria-labelledby="faq-heading" className="mt-16 border-t pt-12 md:mt-24 md:pt-16">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1fr] lg:gap-16">
          <div>
            <p className="mb-3 text-xs font-semibold tracking-[0.08em] text-primary uppercase">Before you write</p>
            <h2 id="faq-heading" className="text-3xl leading-tight font-semibold sm:text-4xl">
              Common questions
            </h2>
            <p className="mt-3 text-muted-foreground">The quickest answers to what people usually ask us.</p>
          </div>
          <div className="divide-y rounded-2xl border bg-card">
            {FAQS.map((faq) => (
              <details key={faq.q} className="group px-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-md py-4 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                  {faq.q}
                  <ChevronDown
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <p className="pb-5 text-sm leading-relaxed text-muted-foreground">{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
