"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Archive,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  FileLock2,
  Info,
  PackageX,
  Pencil,
  Star,
  Trash2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyCard, ErrorCard } from "@/components/purchases/purchases-view";
import { ConfirmAction } from "@/components/seller/my-products";
import { ProductStatusBadge } from "@/components/seller/parts";
import { ProductForm } from "@/components/seller/product-form";
import { formatBytes, formatDate, formatDateTime, formatPrice } from "@/lib/format";
import { getMyProduct, type ManagedProduct } from "@/lib/seller-api";

type Load =
  { state: "loading" } | { state: "ready"; product: ManagedProduct } | { state: "missing" } | { state: "error"; message: string };

const BASE = "/dashboard/seller/products";

function useMyProduct(id: string): [Load, () => void] {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stopped = false;
    void getMyProduct(id).then((result) => {
      if (stopped) return;
      if (result.ok) setLoad({ state: "ready", product: result.data });
      else setLoad(result.status === 404 ? { state: "missing" } : { state: "error", message: result.message });
    });
    return () => {
      stopped = true;
    };
  }, [id, round]);

  return [load, () => setRound((n) => n + 1)];
}

function Missing() {
  return (
    <EmptyCard icon={PackageX} title="Product not found" text="It may have been deleted, or it belongs to another seller.">
      <Button asChild variant="outline">
        <Link href={BASE}>
          <ArrowLeft aria-hidden /> Back to My Products
        </Link>
      </Button>
    </EmptyCard>
  );
}

/* ---------- Details ---------- */

/** Product details as the seller sees them, including the private file link. */
export function SellerProductDetails({ id }: { id: string }) {
  const router = useRouter();
  const [load, reload] = useMyProduct(id);
  const [action, setAction] = useState<"archive" | "delete" | null>(null);

  if (load.state === "loading") return <DetailsSkeleton />;
  if (load.state === "missing") return <Missing />;
  if (load.state === "error") return <ErrorCard message={load.message} onRetry={reload} />;

  const { product } = load;
  const archived = product.status === "archived";

  return (
    <div className="space-y-6">
      <Link href={BASE} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> My Products
      </Link>

      <header className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <ProductStatusBadge status={product.status} />
            <span className="text-sm text-muted-foreground">{product.category.name}</span>
          </div>
          <h2 className="mt-2 font-sans text-2xl font-semibold tracking-normal break-words">{product.name}</h2>
          <p className="mt-1 max-w-2xl text-muted-foreground">{product.shortDescription}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {product.status === "approved" && (
            <Button asChild variant="outline">
              <Link href={`/products/${product.slug}`}>
                View in marketplace <ArrowUpRight aria-hidden />
              </Link>
            </Button>
          )}
          {!archived && (
            <Button asChild>
              <Link href={`${BASE}/${product.id}/edit`}>
                <Pencil aria-hidden /> Edit
              </Link>
            </Button>
          )}
          {!archived && (
            <Button variant="outline" onClick={() => setAction("archive")}>
              <Archive aria-hidden /> Archive
            </Button>
          )}
          <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setAction("delete")}>
            <Trash2 aria-hidden /> Delete
          </Button>
        </div>
      </header>

      <StatusNote product={product} />

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="space-y-6">
          <section aria-labelledby="images-heading" className="rounded-2xl border bg-card p-5 sm:p-6">
            <h3 id="images-heading" className="font-sans text-base font-semibold tracking-normal">
              Images
            </h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-[16rem_1fr]">
              <figure>
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl border bg-muted">
                  <Image src={product.thumbnail} alt={`${product.name} thumbnail`} fill sizes="256px" className="object-cover" />
                </div>
                <figcaption className="mt-1.5 text-xs text-muted-foreground">Thumbnail</figcaption>
              </figure>
              <ul className="grid grid-cols-3 content-start gap-2">
                {product.previewImages.map((url, index) => (
                  <li key={url} className="relative aspect-[4/3] overflow-hidden rounded-lg border bg-muted">
                    <Image src={url} alt={`Preview ${index + 1}`} fill sizes="120px" className="object-cover" />
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section aria-labelledby="description-heading" className="rounded-2xl border bg-card p-5 sm:p-6">
            <h3 id="description-heading" className="font-sans text-base font-semibold tracking-normal">
              Full description
            </h3>
            <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-muted-foreground">{product.description}</p>
            <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Tags">
              {product.tags.map((tag) => (
                <li key={tag} className="rounded-md bg-accent px-2 py-1 text-xs font-medium text-accent-foreground">
                  {tag}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="space-y-6">
          <section aria-labelledby="facts-heading" className="rounded-2xl border bg-card p-5">
            <h3 id="facts-heading" className="font-sans text-base font-semibold tracking-normal">
              Details
            </h3>
            <dl className="mt-3 space-y-2.5 text-sm">
              <Fact label="Price">
                {product.discountPrice ? (
                  <>
                    {formatPrice(product.discountPrice)} <s className="text-muted-foreground">{formatPrice(product.price)}</s>
                  </>
                ) : (
                  formatPrice(product.price)
                )}
              </Fact>
              <Fact label="Sales">{product.totalSales}</Fact>
              <Fact label="Rating">
                {product.rating.count ? (
                  <span className="inline-flex items-center gap-1">
                    <Star className="size-3.5 fill-warm text-warm" aria-hidden />
                    {product.rating.average.toFixed(1)} ({product.rating.count})
                  </span>
                ) : (
                  "No reviews"
                )}
              </Fact>
              <Fact label="File type">{product.fileType}</Fact>
              <Fact label="File size">{formatBytes(product.fileSize)}</Fact>
              <Fact label="Created">{formatDate(product.createdAt)}</Fact>
              <Fact label="Last updated">{formatDateTime(product.updatedAt)}</Fact>
            </dl>
          </section>
          <PrivateFile url={product.fileUrl} />
        </aside>
      </div>

      <ConfirmAction
        action={action ? { kind: action, product } : null}
        onClose={() => setAction(null)}
        onDone={() => {
          if (action === "delete") router.push(BASE);
          else {
            setAction(null);
            reload();
          }
        }}
      />
    </div>
  );
}

function StatusNote({ product }: { product: ManagedProduct }) {
  if (product.status === "rejected") {
    return (
      <div role="status" className="flex gap-3 rounded-2xl border border-destructive/30 bg-destructive/6 p-4 text-sm">
        <XCircle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
        <div>
          <p className="font-medium">An admin rejected this product</p>
          <p className="mt-1 text-muted-foreground">{product.rejectionReason ?? "No reason was given."}</p>
          <p className="mt-2 text-muted-foreground">Fix the issue and save your changes: the product goes back for review.</p>
        </div>
      </div>
    );
  }
  const text = {
    pending: "Waiting for admin review. Buyers can't see it until it's approved.",
    archived: "Archived: hidden from the marketplace. Buyers who bought it keep their downloads. Only an admin can restore it.",
    approved: null,
  }[product.status];
  if (!text) return null;
  return (
    <div role="status" className="flex gap-3 rounded-2xl border bg-muted/50 p-4 text-sm text-muted-foreground">
      <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
      <p>{text}</p>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium tabular-nums">{children}</dd>
    </div>
  );
}

/** The private file link: hidden until asked for, never shown to buyers. Also used on the admin product page. */
export function PrivateFile({ url, note = "Only you and admins can see this. Buyers get a short-lived download link." }: { url: string; note?: string }) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);

  return (
    <section aria-labelledby="file-heading" className="rounded-2xl border bg-card p-5">
      <h3 id="file-heading" className="flex items-center gap-2 font-sans text-base font-semibold tracking-normal">
        <FileLock2 className="size-4 text-primary" aria-hidden /> Private file link
      </h3>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
      <p className="mt-3 rounded-lg bg-muted px-3 py-2 font-mono text-xs break-all">{shown ? url : "•".repeat(28)}</p>
      <div className="mt-2 flex gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setShown((v) => !v)} aria-pressed={shown}>
          {shown ? <EyeOff aria-hidden /> : <Eye aria-hidden />} {shown ? "Hide" : "Show"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            void navigator.clipboard.writeText(url).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            });
          }}
        >
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? "Copied" : "Copy"}
        </Button>
      </div>
    </section>
  );
}

function DetailsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading product">
      <Skeleton className="h-24 rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <Skeleton className="h-96 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </div>
  );
}

/* ---------- Edit ---------- */

/** Edit Product: same form as Add, filled in. Archived products can't be edited. */
export function EditProduct({ id }: { id: string }) {
  const [load, reload] = useMyProduct(id);

  if (load.state === "loading") return <DetailsSkeleton />;
  if (load.state === "missing") return <Missing />;
  if (load.state === "error") return <ErrorCard message={load.message} onRetry={reload} />;

  const { product } = load;
  if (product.status === "archived") {
    return (
      <EmptyCard icon={Archive} title="Archived products can't be edited" text="Ask an admin to restore it first.">
        <Button asChild variant="outline">
          <Link href={`${BASE}/${product.id}`}>
            <ArrowLeft aria-hidden /> Back to the product
          </Link>
        </Button>
      </EmptyCard>
    );
  }

  return (
    <div className="space-y-5">
      <Link
        href={`${BASE}/${product.id}`}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden /> {product.name}
      </Link>
      <ProductForm product={product} />
    </div>
  );
}
