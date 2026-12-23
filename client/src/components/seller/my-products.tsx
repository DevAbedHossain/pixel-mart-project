"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Archive, Eye, Loader2, MoreHorizontal, Package, PackagePlus, Pencil, Star, Trash2, XCircle } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyCard, ErrorCard, Pager } from "@/components/purchases/purchases-view";
import { ProductStatusBadge, STATUS_LABEL } from "@/components/seller/parts";
import type { PageMeta } from "@/lib/client-api";
import { formatDate, formatPrice } from "@/lib/format";
import {
  archiveProduct,
  deleteProduct,
  getMyProducts,
  getSellerOverview,
  PRODUCT_STATUSES,
  type ManagedProduct,
  type ProductStatus,
} from "@/lib/seller-api";
import { cn } from "@/lib/utils";

export interface MyProductsQuery {
  status?: ProductStatus;
  page: number;
}

type Load =
  { state: "loading" } | { state: "ready"; items: ManagedProduct[]; meta: PageMeta } | { state: "error"; message: string };
type Counts = Record<ProductStatus | "all", number>;

const BASE = "/dashboard/seller/products";

function hrefFor(query: MyProductsQuery): string {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.page > 1) params.set("page", String(query.page));
  const text = params.toString();
  return text ? `${BASE}?${text}` : BASE;
}

/** My Products (brief): only the seller's own products, with view, edit, archive and delete. */
export function MyProducts({ query }: { query: MyProductsQuery }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [counts, setCounts] = useState<Counts | null>(null);
  const [round, setRound] = useState(0);
  const [action, setAction] = useState<{ kind: "archive" | "delete"; product: ManagedProduct } | null>(null);

  useEffect(() => {
    let stopped = false;
    void Promise.all([getMyProducts(query.page, query.status), getSellerOverview()]).then(([list, overview]) => {
      if (stopped) return;
      if (list.ok) {
        setLoad({
          state: "ready",
          items: list.data.items,
          meta: list.meta ?? { total: 0, page: 1, totalPages: 0, pageSize: 10 },
        });
      } else setLoad({ state: "error", message: list.message });
      if (overview.ok) setCounts({ all: overview.data.products.total, ...overview.data.products });
    });
    return () => {
      stopped = true;
    };
  }, [query.page, query.status, round]);

  const reload = () => setRound((n) => n + 1);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Filter by status" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
          {([undefined, ...PRODUCT_STATUSES] as (ProductStatus | undefined)[]).map((status) => {
            const active = query.status === status;
            const count = counts?.[status ?? "all"];
            return (
              <Link
                key={status ?? "all"}
                href={hrefFor({ status, page: 1 })}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
                  active ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
                )}
              >
                {status ? STATUS_LABEL[status] : "All"}
                {count !== undefined && (
                  <span className={cn("text-xs tabular-nums", active ? "text-primary-foreground/80" : "text-muted-foreground")}>
                    {count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <Button asChild className="self-start sm:self-auto">
          <Link href={`${BASE}/add`}>
            <PackagePlus aria-hidden /> Add product
          </Link>
        </Button>
      </div>

      {load.state === "loading" && <ListSkeleton />}
      {load.state === "error" && <ErrorCard message={load.message} onRetry={reload} />}
      {load.state === "ready" &&
        (load.items.length === 0 ? (
          <EmptyCard
            icon={Package}
            title={query.status ? `No ${STATUS_LABEL[query.status].toLowerCase()} products` : "No products yet"}
            text={query.status ? "Try another status." : "Add your first product. It goes live after an admin approves it."}
          >
            {!query.status && (
              <Button asChild>
                <Link href={`${BASE}/add`}>
                  <PackagePlus aria-hidden /> Add product
                </Link>
              </Button>
            )}
          </EmptyCard>
        ) : (
          <>
            {/* Desktop: table */}
            <div className="hidden overflow-hidden rounded-2xl border bg-card lg:block">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-5">Product</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right">Sales</TableHead>
                    <TableHead>Rating</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="pr-5 text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {load.items.map((product) => (
                    <TableRow key={product.id}>
                      <TableCell className="max-w-80 py-3 pl-5 whitespace-normal">
                        <div className="flex items-center gap-3">
                          <Thumb src={product.thumbnail} />
                          <div className="min-w-0">
                            <Link href={`${BASE}/${product.id}`} className="line-clamp-2 font-medium hover:underline">
                              {product.name}
                            </Link>
                            {product.status === "rejected" && product.rejectionReason && (
                              <Reason text={product.rejectionReason} />
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{product.category.name}</TableCell>
                      <TableCell className="text-right">
                        <Price product={product} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{product.totalSales}</TableCell>
                      <TableCell>
                        <Rating product={product} />
                      </TableCell>
                      <TableCell>
                        <ProductStatusBadge status={product.status} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">{formatDate(product.createdAt)}</TableCell>
                      <TableCell className="pr-5 text-right">
                        <Actions product={product} onAction={(kind) => setAction({ kind, product })} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Phone and tablet: cards */}
            <ul className="space-y-3 lg:hidden">
              {load.items.map((product) => (
                <li key={product.id} className="rounded-2xl border bg-card p-4">
                  <div className="flex gap-3">
                    <Thumb src={product.thumbnail} large />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <Link href={`${BASE}/${product.id}`} className="line-clamp-2 font-medium hover:underline">
                          {product.name}
                        </Link>
                        <Actions product={product} onAction={(kind) => setAction({ kind, product })} />
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {product.category.name} · {formatDate(product.createdAt)}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
                        <ProductStatusBadge status={product.status} />
                        <Price product={product} />
                        <span className="text-muted-foreground tabular-nums">{product.totalSales} sold</span>
                        <Rating product={product} />
                      </div>
                    </div>
                  </div>
                  {product.status === "rejected" && product.rejectionReason && <Reason text={product.rejectionReason} block />}
                </li>
              ))}
            </ul>

            <Pager meta={load.meta} hrefFor={(page) => hrefFor({ status: query.status, page })} />
          </>
        ))}

      <ConfirmAction
        action={action}
        onClose={() => setAction(null)}
        onDone={() => {
          setAction(null);
          reload();
        }}
      />
    </div>
  );
}

/* ---------- Row pieces ---------- */

function Thumb({ src, large }: { src: string; large?: boolean }) {
  return (
    <span
      className={cn("relative aspect-[4/3] shrink-0 overflow-hidden rounded-md bg-muted", large ? "w-20 self-start" : "w-14")}
    >
      <Image src={src} alt="" fill sizes={large ? "80px" : "56px"} className="object-cover" />
    </span>
  );
}

function Price({ product }: { product: ManagedProduct }) {
  return product.discountPrice ? (
    <span className="tabular-nums">
      <span className="font-medium">{formatPrice(product.discountPrice)}</span>{" "}
      <s className="text-xs text-muted-foreground">{formatPrice(product.price)}</s>
    </span>
  ) : (
    <span className="font-medium tabular-nums">{formatPrice(product.price)}</span>
  );
}

function Rating({ product }: { product: ManagedProduct }) {
  if (product.rating.count === 0) return <span className="text-sm text-muted-foreground">No reviews</span>;
  return (
    <span className="inline-flex items-center gap-1 text-sm tabular-nums">
      <Star className="size-3.5 fill-warm text-warm" aria-hidden />
      {product.rating.average.toFixed(1)}
      <span className="text-muted-foreground">({product.rating.count})</span>
    </span>
  );
}

function Reason({ text, block }: { text: string; block?: boolean }) {
  return (
    <p className={cn("flex gap-1.5 text-xs text-destructive", block ? "mt-3 rounded-lg bg-destructive/8 p-2.5" : "mt-1")}>
      <XCircle className="mt-px size-3.5 shrink-0" aria-hidden />
      <span>
        <span className="font-medium">Rejected:</span> {text}
      </span>
    </p>
  );
}

function Actions({ product, onAction }: { product: ManagedProduct; onAction: (kind: "archive" | "delete") => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for ${product.name}`}>
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem asChild>
          <Link href={`${BASE}/${product.id}`}>
            <Eye aria-hidden /> View details
          </Link>
        </DropdownMenuItem>
        {product.status !== "archived" && (
          <DropdownMenuItem asChild>
            <Link href={`${BASE}/${product.id}/edit`}>
              <Pencil aria-hidden /> Edit
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        {product.status !== "archived" && (
          <DropdownMenuItem onSelect={() => onAction("archive")}>
            <Archive aria-hidden /> Archive
          </DropdownMenuItem>
        )}
        <DropdownMenuItem variant="destructive" onSelect={() => onAction("delete")}>
          <Trash2 aria-hidden /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/* ---------- Archive / delete confirmation (also used on the details page) ---------- */

export function ConfirmAction({
  action,
  onClose,
  onDone,
}: {
  action: { kind: "archive" | "delete"; product: Pick<ManagedProduct, "id" | "name"> } | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const isDelete = action?.kind === "delete";

  async function confirm(event: React.MouseEvent) {
    event.preventDefault();
    if (!action) return;
    setBusy(true);
    const result = isDelete ? await deleteProduct(action.product.id) : await archiveProduct(action.product.id);
    setBusy(false);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success(isDelete ? "Product deleted." : "Product archived.");
    onDone();
  }

  return (
    <AlertDialog open={action !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{isDelete ? "Delete this product?" : "Archive this product?"}</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="font-medium text-foreground">{action?.product.name}</span>{" "}
            {isDelete
              ? "will be removed from your products and the marketplace. Buyers who already bought it keep their downloads. This can't be undone."
              : "will be hidden from the marketplace and can no longer be bought. Buyers who already bought it keep their downloads. Only an admin can restore it."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Keep it</AlertDialogCancel>
          <AlertDialogAction onClick={confirm} disabled={busy} variant={isDelete ? "destructive" : "default"}>
            {busy && <Loader2 className="animate-spin" aria-hidden />}
            {isDelete ? "Delete product" : "Archive product"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-2 rounded-2xl border bg-card p-4" aria-busy="true" aria-label="Loading products">
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-14 w-full" />
      ))}
    </div>
  );
}
