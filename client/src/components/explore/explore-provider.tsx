"use client";

import { useRouter } from "next/navigation";
import { createContext, use, useTransition } from "react";
import { exploreHref, type ExploreParams } from "@/lib/explore";
import { cn } from "@/lib/utils";

interface ExploreContextValue {
  params: ExploreParams;
  /** Updates the URL. Any change other than the page goes back to page 1. */
  navigate: (patch: Partial<ExploreParams>, options?: { scrollToResults?: boolean }) => void;
  pending: boolean;
}

const ExploreContext = createContext<ExploreContextValue | null>(null);

export function useExplore() {
  const value = use(ExploreContext);
  if (!value) throw new Error("useExplore must be used inside <ExploreProvider>");
  return value;
}

export function ExploreProvider({ params, children }: { params: ExploreParams; children: React.ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const navigate: ExploreContextValue["navigate"] = (patch, options) => {
    const next: ExploreParams = { ...params, page: 1, ...patch };
    startTransition(() => {
      router.push(exploreHref(next), { scroll: false });
    });
    if (options?.scrollToResults) {
      document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return <ExploreContext value={{ params, navigate, pending }}>{children}</ExploreContext>;
}

/** Dims the results while the next page loads, and tells screen readers it's busy. */
export function ResultsFrame({ children }: { children: React.ReactNode }) {
  const { pending } = useExplore();
  return (
    <div
      id="results"
      aria-busy={pending}
      className={cn("scroll-mt-24 transition-opacity duration-200", pending && "pointer-events-none opacity-50")}
    >
      {children}
    </div>
  );
}
