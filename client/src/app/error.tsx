"use client";

import Link from "next/link";
import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Shown when a page throws while rendering (brief: error page). */
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <p className="text-xs font-semibold tracking-[0.08em] text-primary uppercase">Something went wrong</p>
      <h1 className="mt-3 text-4xl font-semibold">We hit a snag loading this page.</h1>
      <p className="mt-4 text-muted-foreground">Try again in a moment. If it keeps happening, go back to the home page.</p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button size="lg" className="h-11 px-5" onClick={reset}>
          <RotateCw aria-hidden /> Try again
        </Button>
        <Button asChild size="lg" variant="outline" className="h-11 px-5">
          <Link href="/">Go home</Link>
        </Button>
      </div>
    </div>
  );
}
