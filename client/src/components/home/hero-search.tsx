"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Reusable search box: sends the keyword to the Explore page (?q=). */
export function HeroSearch({ className }: { className?: string }) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = query.trim();
    router.push(q ? `/explore?q=${encodeURIComponent(q)}` : "/explore");
  }

  return (
    <form role="search" onSubmit={onSubmit} className={className}>
      <label htmlFor="hero-search" className="sr-only">
        Search products
      </label>
      <div className="flex items-center gap-2 rounded-xl border bg-card p-1.5 shadow-sm focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/20">
        <Search className="ml-2.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
        <input
          id="hero-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Products, creators, software…"
          maxLength={100}
          className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
        <Button type="submit" size="lg" className="h-11 px-5">
          Search
        </Button>
      </div>
    </form>
  );
}
