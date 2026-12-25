"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowUp, BookOpen, Loader2, RotateCcw, Sparkles, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ProductCard } from "@/lib/api";
import { ASSISTANT_HISTORY, ASSISTANT_MESSAGE_MAX, askAssistant, type AssistantTurn } from "@/lib/assistant-api";
import type { Role } from "@/lib/auth-client";
import { finalPrice, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

type Message =
  | { id: string; role: "user"; content: string }
  | { id: string; role: "assistant"; content: string; products: ProductCard[]; followUps: string[]; faqs?: { id: string; question: string }[] };

type Status = { kind: "idle" } | { kind: "waiting" } | { kind: "error"; message: string };

const SUGGESTIONS: Record<Role, string[]> = {
  buyer: ["A UI kit for a SaaS dashboard", "Best-rated e-books under $15", "Templates for a restaurant website", "How do I download my files?"],
  seller: ["Which products sell best?", "Top-rated UI kits right now", "Graphics under $20", "How do my earnings work?"],
  admin: ["Show the top-rated products", "Best-selling source code", "Products under $10", "How do I approve a product?"],
};

const storageKey = (userId: string) => `pixelmart-assistant:${userId}`;
const newId = () => Math.random().toString(36).slice(2, 10);

/** Saved for this browser tab, so opening a recommended product and coming back keeps the chat. */
function loadSaved(userId: string): Message[] {
  if (typeof window === "undefined") return [];
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey(userId)) ?? "[]");
    return Array.isArray(saved) ? (saved as Message[]).slice(-30) : [];
  } catch {
    return [];
  }
}

/**
 * PixelMart Assistant (brief: AI Integration). A floating chat in every dashboard that recommends
 * real marketplace products. The Express API searches the catalog and asks Gemini to choose and explain.
 */
export function AssistantChat({ userId, name, role }: { userId: string; name: string; role: Role }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>(() => loadSaved(userId));
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    sessionStorage.setItem(storageKey(userId), JSON.stringify(messages.slice(-30)));
  }, [messages, userId]);

  // Keep the newest message (or the loading bubble) in view.
  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ block: "end" });
  }, [open, messages, status]);

  // Focus the input on open; on close, hand focus back to the launcher once it is rendered again.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) inputRef.current?.focus();
    else if (wasOpen.current) launcherRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  function close() {
    setOpen(false);
  }

  async function request(history: Message[]) {
    setStatus({ kind: "waiting" });
    const turns: AssistantTurn[] = history.slice(-ASSISTANT_HISTORY).map((m) => ({ role: m.role, content: m.content }));
    const result = await askAssistant(turns);
    if (!result.ok) {
      setStatus({ kind: "error", message: result.message });
      return;
    }
    setMessages([...history, {
        id: newId(),
        role: "assistant",
        content: result.data.reply,
        products: result.data.products,
        followUps: result.data.followUps,
        faqs: result.data.faqs ?? [],
      }]);
    setStatus({ kind: "idle" });
  }

  function send(content: string) {
    const question = content.trim().slice(0, ASSISTANT_MESSAGE_MAX);
    if (!question || status.kind === "waiting") return;
    const history: Message[] = [...messages, { id: newId(), role: "user", content: question }];
    setMessages(history);
    setText("");
    void request(history);
  }

  function reset() {
    setMessages([]);
    setStatus({ kind: "idle" });
    setText("");
    inputRef.current?.focus();
  }

  const waiting = status.kind === "waiting";
  const last = messages.at(-1);

  return (
    <>
      {!open && (
        <button
          ref={launcherRef}
          type="button"
          onClick={() => setOpen(true)}
          className="fixed right-4 bottom-4 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground shadow-lg transition hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none sm:right-6 sm:bottom-6"
          aria-label="Open PixelMart Assistant"
        >
          <Sparkles className="size-5" aria-hidden />
          <span className="hidden sm:inline">Ask AI</span>
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="PixelMart Assistant"
          onKeyDown={(event) => event.key === "Escape" && close()}
          className="fixed inset-0 z-50 flex flex-col bg-card sm:inset-auto sm:right-6 sm:bottom-6 sm:h-[min(640px,calc(100vh-3rem))] sm:w-[400px] sm:rounded-2xl sm:border sm:shadow-2xl"
        >
          <header className="flex items-center gap-3 border-b px-4 py-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-primary">
              <Sparkles className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-sans text-sm font-semibold tracking-normal">PixelMart Assistant</h2>
              <p className="truncate text-xs text-muted-foreground">AI product recommendations</p>
            </div>
            {messages.length > 0 && (
              <Button variant="ghost" size="icon" className="size-8" onClick={reset} disabled={waiting} aria-label="Start a new chat" title="New chat">
                <RotateCcw aria-hidden />
              </Button>
            )}
            <Button variant="ghost" size="icon" className="size-8" onClick={close} aria-label="Close assistant">
              <X aria-hidden />
            </Button>
          </header>

          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite" aria-busy={waiting}>
            {messages.length === 0 && (
              <div className="space-y-3">
                <Bubble side="assistant">
                  Hi {name.split(" ")[0]}! Tell me what you&apos;re building or looking for, and I&apos;ll suggest products from the PixelMart catalog.
                </Bubble>
                <div className="flex flex-wrap gap-2 pl-1">
                  {SUGGESTIONS[role].map((suggestion) => (
                    <Chip key={suggestion} onClick={() => send(suggestion)} disabled={waiting}>
                      {suggestion}
                    </Chip>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message) =>
              message.role === "user" ? (
                <Bubble key={message.id} side="user">
                  {message.content}
                </Bubble>
              ) : (
                <div key={message.id} className="space-y-2">
                  <Bubble side="assistant">{message.content}</Bubble>
                  {message.faqs && message.faqs.length > 0 && (
                    <p className="flex items-start gap-1.5 pl-1 text-xs text-muted-foreground">
                      <BookOpen className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                      <span>
                        From the FAQ: {message.faqs.map((faq) => faq.question).join(" · ")}
                      </span>
                    </p>
                  )}
                  {message.products.length > 0 && (
                    <ul className="space-y-2" aria-label="Recommended products">
                      {message.products.map((product) => (
                        <li key={product.id}>
                          <ProductRow product={product} />
                        </li>
                      ))}
                    </ul>
                  )}
                  {message === last && status.kind === "idle" && message.followUps.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {message.followUps.map((question) => (
                        <Chip key={question} onClick={() => send(question)}>
                          {question}
                        </Chip>
                      ))}
                    </div>
                  )}
                </div>
              ),
            )}

            {waiting && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
                <span className="inline-flex gap-1 rounded-2xl rounded-bl-md bg-muted px-3 py-3" aria-hidden>
                  {[0, 150, 300].map((delay) => (
                    <span key={delay} className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60" style={{ animationDelay: `${delay}ms` }} />
                  ))}
                </span>
                Finding products for you…
              </div>
            )}

            {status.kind === "error" && (
              <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/6 p-3 text-sm">
                <p className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
                  {status.message}
                </p>
                <Button size="sm" variant="outline" className="mt-2" onClick={() => void request(messages)}>
                  <RotateCcw aria-hidden /> Try again
                </Button>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              send(text);
            }}
            className="border-t p-3"
          >
            <div className="flex items-end gap-2 rounded-xl border bg-background p-1.5 focus-within:ring-2 focus-within:ring-ring">
              <label htmlFor="assistant-input" className="sr-only">
                Ask about products
              </label>
              <textarea
                id="assistant-input"
                ref={inputRef}
                value={text}
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    send(text);
                  }
                }}
                rows={1}
                maxLength={ASSISTANT_MESSAGE_MAX}
                placeholder="Ask for a product, budget or use…"
                className="max-h-28 min-h-9 flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none [field-sizing:content] placeholder:text-muted-foreground"
              />
              <Button type="submit" size="icon" className="size-9 shrink-0 rounded-lg" disabled={waiting || !text.trim()} aria-label="Send">
                {waiting ? <Loader2 className="animate-spin" aria-hidden /> : <ArrowUp aria-hidden />}
              </Button>
            </div>
            <p className="mt-1.5 flex justify-between gap-3 px-1 text-[11px] text-muted-foreground">
              <span>AI can make mistakes. Check details on the product page.</span>
              {text.length > ASSISTANT_MESSAGE_MAX - 100 && (
                <span className="tabular-nums">
                  {text.length}/{ASSISTANT_MESSAGE_MAX}
                </span>
              )}
            </p>
          </form>
        </section>
      )}
    </>
  );
}

function Bubble({ side, children }: { side: "user" | "assistant"; children: React.ReactNode }) {
  return (
    <div className={cn("flex", side === "user" ? "justify-end" : "justify-start")}>
      <p
        className={cn(
          "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line",
          side === "user" ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-muted text-foreground",
        )}
      >
        {children}
      </p>
    </div>
  );
}

function Chip({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="rounded-full border bg-background px-3 py-1.5 text-left text-xs transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
    >
      {children}
    </button>
  );
}

function ProductRow({ product }: { product: ProductCard }) {
  const price = finalPrice(product.price, product.discountPrice);
  return (
    <Link href={`/products/${product.slug}`} className="flex items-center gap-3 rounded-xl border bg-background p-2 transition-colors hover:border-primary/50 hover:bg-accent/40">
      <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-muted">
        <Image src={product.thumbnail} alt="" fill sizes="64px" className="object-cover" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{product.name}</span>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="truncate">{product.category.name}</span>
          {product.rating.count > 0 && (
            <span className="inline-flex shrink-0 items-center gap-0.5">
              · <Star className="size-3 fill-warm text-warm" aria-hidden /> {product.rating.average.toFixed(1)}
            </span>
          )}
        </span>
      </span>
      <span className="shrink-0 text-right text-sm font-semibold tabular-nums">
        {formatPrice(price)}
        {product.discountPrice && <s className="block text-[11px] font-normal text-muted-foreground">{formatPrice(product.price)}</s>}
      </span>
    </Link>
  );
}
