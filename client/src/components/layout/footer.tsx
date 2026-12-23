import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { FacebookIcon, GitHubIcon, LinkedInIcon, XIcon } from "@/components/shared/social-icons";
import { contact, footerNav } from "@/lib/site";

const socials = [
  { label: "PixelMart on X", href: contact.social.x, Icon: XIcon },
  { label: "PixelMart on Facebook", href: contact.social.facebook, Icon: FacebookIcon },
  { label: "PixelMart on LinkedIn", href: contact.social.linkedin, Icon: LinkedInIcon },
  { label: "PixelMart on GitHub", href: contact.social.github, Icon: GitHubIcon },
];

const linkClass =
  "text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-ring";

export function Footer() {
  return (
    <footer className="border-t bg-card">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr] lg:px-8">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            A marketplace for UI kits, templates, source code, graphics and e-books, made by independent creators.
          </p>
          <ul className="mt-6 flex gap-2">
            {socials.map(({ label, href, Icon }) => (
              <li key={label}>
                <a
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={label}
                  className="grid size-10 place-items-center rounded-lg border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <Icon className="size-4" />
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="mb-4 font-sans text-sm font-semibold tracking-normal">Marketplace</h2>
          <ul className="space-y-3">
            {footerNav.marketplace.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={linkClass}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="mb-4 font-sans text-sm font-semibold tracking-normal">Legal</h2>
          <ul className="space-y-3">
            {footerNav.legal.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={linkClass}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="mb-4 font-sans text-sm font-semibold tracking-normal">Contact</h2>
          <ul className="space-y-3 text-sm text-muted-foreground">
            <li className="flex items-center gap-2.5">
              <Mail className="size-4 shrink-0" aria-hidden />
              <a href={`mailto:${contact.email}`} className={linkClass}>
                {contact.email}
              </a>
            </li>
            <li className="flex items-center gap-2.5">
              <Phone className="size-4 shrink-0" aria-hidden />
              <span>{contact.phone}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <MapPin className="size-4 shrink-0" aria-hidden />
              <span>{contact.address}</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} PixelMart. All rights reserved.</p>
          <p>Prices in US dollars ($). Secure payments by SSLCommerz.</p>
        </div>
      </div>
    </footer>
  );
}
