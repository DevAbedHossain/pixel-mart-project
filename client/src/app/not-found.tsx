import Link from "next/link";
import { ArrowLeft, Search } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Not Found page (brief: required page). */
export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center md:py-32">
      <p className="font-heading text-7xl font-semibold text-primary">404</p>
      <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">We can&apos;t find that page.</h1>
      <p className="mt-4 text-muted-foreground">
        The link may be broken, or the page may have moved. Try exploring products instead.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button asChild size="lg" className="h-11 px-5">
          <Link href="/explore">
            <Search aria-hidden /> Explore products
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="h-11 px-5">
          <Link href="/">
            <ArrowLeft aria-hidden /> Back to home
          </Link>
        </Button>
      </div>
    </div>
  );
}
