"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, Info, PackageX, Star, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ACTION_META, actionsFor, ProductActionDialog, type ProductAction } from "@/components/admin/product-actions";
import { PRODUCTS_BASE } from "@/components/admin/products-view";
import { EmptyCard, ErrorCard } from "@/components/purchases/purchases-view";
import { ProductStatusBadge } from "@/components/seller/parts";
import { PrivateFile } from "@/components/seller/product-details";
import { getAdminProduct, type AdminProduct } from "@/lib/admin-api";
import { formatBytes, formatDate, formatDateTime, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

type Load = { state: "loading" } | { state: "ready"; product: AdminProduct } | { state: "missing" } | { state: "error"; message: string };

/** Admin view of one product, any status: everything the seller submitted plus moderation actions. */
export function AdminProductDetails({ id }: { id: string }) {
  const router = useRouter();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [round, setRound] = useState(0);
  const [action, setAction] = useState<ProductAction | null>(null);

  useEffect(() => {
    let stopped = false;
    void getAdminProduct(id).then((result) => {
      if (stopped) return;
      if (result.ok) setLoad({ state: "ready", product: result.data });
      else if (result.status === 404) setLoad({ state: "missing" });
      else setLoad({ state: "error", message: result.message });
    });
    return () => {
      stopped = true;
    };
  }, [id, round]);

  if (load.state === "loading") return <DetailsSkeleton />;
  if (load.state === "missing") {
    return (
      <EmptyCard icon={PackageX} title="Product not found" text="It may have been deleted.">
        <Button asChild variant="outline" className="mt-4">
          <Link href={PRODUCTS_BASE}>Back to products</Link>
        </Button>
      </EmptyCard>
    );
  }
  if (load.state === "error") return <ErrorCard message={load.message} onRetry={() => setRound((n) => n + 1)} />;

  const { product } = load;

  return (
    <div className="space-y-6">
      <Link href={PRODUCTS_BASE} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Products
      </Link>

      <header className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <ProductStatusBadge status={product.status} />
            <span className="text-sm text-muted-foreground">{product.category.name}</span>
          </div>
          <h2 className="mt-2 font-sans text-2xl font-semibold tracking-normal break-words">{product.name}</h2>
          <p className="mt-1 max-w-2xl text-muted-foreground">{product.shortDescription}</p>
          <p className="mt-2 text-sm">
            by{" "}
            <Link href={`/sellers/${product.seller.id}`} className="font-medium text-primary hover:underline">
              {product.seller.name}
            </Link>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {product.status === "approved" && (
            <Button asChild variant="outline">
              <Link href={`/products/${product.slug}`}>
                View in marketplace <ArrowUpRight aria-hidden />
              </Link>
            </Button>
          )}
          {actionsFor(product).map((kind) => {
            const { label, icon: Icon, destructive } = ACTION_META[kind];
            const primary = kind === "approve" || kind === "restore";
            return (
              <Button
                key={kind}
                variant={primary ? "default" : "outline"}
                className={cn(destructive && "text-destructive hover:text-destructive")}
                onClick={() => setAction(kind)}
              >
                <Icon aria-hidden /> {label}
              </Button>
            );
          })}
        </div>
      </header>

      <ModerationNote product={product} />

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
                  <li key={url}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="relative block aspect-[4/3] overflow-hidden rounded-lg border bg-muted"
                      aria-label={`Open preview ${index + 1} in a new tab`}
                    >
                      <Image src={url} alt="" fill sizes="120px" className="object-cover" />
                    </a>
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
            {product.tags.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Tags">
                {product.tags.map((tag) => (
                  <li key={tag} className="rounded-md bg-accent px-2 py-1 text-xs font-medium text-accent-foreground">
                    {tag}
                  </li>
                ))}
              </ul>
            )}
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
              <Fact label="Submitted">{formatDate(product.createdAt)}</Fact>
              <Fact label="Last updated">{formatDateTime(product.updatedAt)}</Fact>
            </dl>
          </section>
          <PrivateFile url={product.fileUrl} note="Check the file before approving. Buyers only ever get a short-lived download link." />
        </aside>
      </div>

      <ProductActionDialog
        action={action ? { kind: action, product } : null}
        onClose={() => setAction(null)}
        onDone={(kind) => {
          setAction(null);
          if (kind === "delete") router.push(PRODUCTS_BASE);
          else setRound((n) => n + 1);
        }}
      />
    </div>
  );
}

/** Where the product stands, who decided it and (for rejections) why. */
function ModerationNote({ product }: { product: AdminProduct }) {
  const by = product.reviewedBy ? ` by ${product.reviewedBy.name}` : "";
  const when = product.reviewedAt ? ` on ${formatDate(product.reviewedAt)}` : "";

  if (product.status === "rejected") {
    return (
      <div role="status" className="flex gap-3 rounded-2xl border border-destructive/30 bg-destructive/6 p-4 text-sm">
        <XCircle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
        <div>
          <p className="font-medium">
            Rejected{by}
            {when}
          </p>
          <p className="mt-1 text-muted-foreground">{product.rejectionReason ?? "No reason was given."}</p>
          <p className="mt-2 text-muted-foreground">The seller sees this reason. Editing the product sends it back for review.</p>
        </div>
      </div>
    );
  }

  const text = {
    pending: product.reviewedAt
      ? `Waiting for review. The seller changed it after it was last reviewed${by}${when}. Buyers can't see it until it's approved.`
      : "Waiting for review. Buyers can't see it until it's approved.",
    approved: `Live in the marketplace. Approved${by}${when}.`,
    archived: `Archived${by}${when}: hidden from the marketplace. Buyers who own it keep their downloads.`,
  }[product.status];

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
