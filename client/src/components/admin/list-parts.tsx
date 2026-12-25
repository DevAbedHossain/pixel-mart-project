"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Shared pieces of the admin list pages (users, seller applications, products, orders, payments, reviews). */

export interface FilterTab {
  label: string;
  href: string;
  active: boolean;
  count?: number;
}

/** Pill tabs that are links, so each filter has its own URL. */
export function FilterTabs({ label, tabs }: { label: string; tabs: FilterTab[] }) {
  return (
    <nav aria-label={label} className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
      {tabs.map((tab) => (
        <Link
          key={tab.label}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
            tab.active ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
          )}
        >
          {tab.label}
          {tab.count !== undefined && (
            <span className={cn("text-xs tabular-nums", tab.active ? "text-primary-foreground/80" : "text-muted-foreground")}>
              {tab.count}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

/** Search form that puts the text in the URL (hrefFor builds the link, resetting to page 1). */
export function SearchBox({
  id,
  label,
  placeholder,
  value,
  hrefFor,
}: {
  id: string;
  label: string;
  placeholder: string;
  value?: string;
  hrefFor: (search: string | undefined) => string;
}) {
  const router = useRouter();
  const [text, setText] = useState(value ?? "");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(hrefFor(text.trim() || undefined));
  }

  return (
    <form role="search" onSubmit={submit} className="relative w-full xl:w-80">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        id={id}
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={placeholder}
        maxLength={100}
        className="h-10 bg-card pr-9 pl-9"
      />
      {text && (
        <button
          type="button"
          onClick={() => {
            setText("");
            if (value) router.push(hrefFor(undefined));
          }}
          className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:text-foreground"
          aria-label="Clear search"
        >
          <X className="size-4" aria-hidden />
        </button>
      )}
    </form>
  );
}

/** "3 results matching "x". Clear filters" line shown under filtered lists. */
export function ResultsLine({ total, noun, search, clearHref }: { total: number; noun: [string, string]; search?: string; clearHref: string }) {
  return (
    <p className="text-sm text-muted-foreground" aria-live="polite">
      {total === 1 ? `1 ${noun[0]}` : `${total} ${noun[1]}`}
      {search && (
        <>
          {" "}
          matching <span className="font-medium text-foreground">&ldquo;{search}&rdquo;</span>
        </>
      )}
      .{" "}
      <Link href={clearHref} className="font-medium text-primary hover:underline">
        Clear filters
      </Link>
    </p>
  );
}

export function UserAvatar({ user, large }: { user: { name: string; image: string | null }; large?: boolean }) {
  return (
    <Avatar className={cn("shrink-0 border", large ? "size-11" : "size-9")}>
      {user.image && <AvatarImage src={user.image} alt="" className="object-cover" />}
      <AvatarFallback className="text-xs">{initials(user.name)}</AvatarFallback>
    </Avatar>
  );
}

export function ListSkeleton({ label }: { label: string }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label={label}>
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-16 rounded-xl" />
      ))}
    </div>
  );
}

/** A label/value line in a details dialog. */
export function Fact({ icon: Icon, label, value, muted }: { icon: React.ElementType; label: string; value: React.ReactNode; muted?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <dt className="text-muted-foreground">{label}</dt>
      <dd
        className={cn("ml-auto min-w-0 truncate text-right", muted ? "text-muted-foreground" : "font-medium")}
        title={typeof value === "string" ? value : undefined}
      >
        {value}
      </dd>
    </div>
  );
}
