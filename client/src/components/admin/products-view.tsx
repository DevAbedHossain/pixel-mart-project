"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Eye, MoreHorizontal, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FilterTabs, ListSkeleton, ResultsLine, SearchBox } from "@/components/admin/list-parts";
import { ACTION_META, actionsFor, ProductActionDialog, type ProductAction } from "@/components/admin/product-actions";
import { EmptyCard, ErrorCard, Pager } from "@/components/purchases/purchases-view";
import { ProductStatusBadge } from "@/components/seller/parts";
import { getAdminProducts, type AdminProduct, type AdminProductsData, type AdminProductsQuery } from "@/lib/admin-api";
import type { PageMeta } from "@/lib/client-api";
import { formatDate, formatDateTime, formatPrice } from "@/lib/format";
import type { ProductStatus } from "@/lib/seller-api";

type Load = { state: "loading" } | { state: "ready"; data: AdminProductsData; meta: PageMeta } | { state: "error"; message: string };

export const PRODUCTS_BASE = "/dashboard/admin/products";

function hrefFor(query: AdminProductsQuery): string {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.search) params.set("search", query.search);
  if (query.page > 1) params.set("page", String(query.page));
  const text = params.toString();
  return text ? `${PRODUCTS_BASE}?${text}` : PRODUCTS_BASE;
}

const TABS: { label: string; status?: ProductStatus }[] = [
  { label: "All" },
  { label: "Pending", status: "pending" },
  { label: "Approved", status: "approved" },
  { label: "Rejected", status: "rejected" },
  { label: "Archived", status: "archived" },
];

const EMPTY: Record<ProductStatus | "all", [string, string]> = {
  all: ["No products yet", "Products show here as sellers submit them."],
  pending: ["Nothing to review", "Products sellers submit or update show here. You're all caught up."],
  approved: ["No approved products", "Products you approve show here."],
  rejected: ["No rejected products", "Products you reject show here with the reason."],
  archived: ["No archived products", "Archived products are hidden from the marketplace and show here."],
};

/** Product Management (brief): every product with View, Approve, Reject (reason), Archive and Delete. */
export function ProductsView({ query }: { query: AdminProductsQuery }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [round, setRound] = useState(0);
  const [action, setAction] = useState<{ kind: ProductAction; product: AdminProduct } | null>(null);

  useEffect(() => {
    let stopped = false;
    void getAdminProducts(query).then((result) => {
      if (stopped) return;
      if (result.ok) {
        setLoad({ state: "ready", data: result.data, meta: result.meta ?? { total: 0, page: 1, totalPages: 0, pageSize: 12 } });
      } else setLoad({ state: "error", message: result.message });
    });
    return () => {
      stopped = true;
    };
  }, [query, round]);

  const reload = () => setRound((n) => n + 1);
  const counts = load.state === "ready" ? load.data.counts : null;
  const act = (kind: ProductAction, product: AdminProduct) => setAction({ kind, product });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <FilterTabs
          label="Filter products"
          tabs={TABS.map((tab) => ({
            label: tab.label,
            href: hrefFor({ search: query.search, status: tab.status, page: 1 }),
            active: query.status === tab.status,
            count: counts?.[tab.status ?? "all"],
          }))}
        />
        <SearchBox
          id="product-search"
          label="Search products by name or seller"
          placeholder="Search product or seller"
          value={query.search}
          hrefFor={(search) => hrefFor({ ...query, search, page: 1 })}
        />
      </div>

      {load.state === "ready" && query.search && (
        <ResultsLine total={load.meta.total} noun={["product", "products"]} search={query.search} clearHref={hrefFor({ status: query.status, page: 1 })} />
      )}

      {load.state === "loading" && <ListSkeleton label="Loading products" />}
      {load.state === "error" && <ErrorCard message={load.message} onRetry={reload} />}
      {load.state === "ready" &&
        (load.data.items.length === 0 ? (
          <EmptyCard
            icon={Package}
            title={query.search ? "No matching products" : EMPTY[query.status ?? "all"][0]}
            text={query.search ? "Try another product or seller name." : EMPTY[query.status ?? "all"][1]}
          />
        ) : (
          <>
            {/* Desktop: table with the brief's columns */}
            <div className="hidden overflow-hidden rounded-2xl border bg-card lg:block">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-5">Product</TableHead>
                    <TableHead>Seller</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead className="pr-5 text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {load.data.items.map((product) => (
                    <TableRow key={product.id}>
                      <TableCell className="py-3 pl-5">
                        <div className="flex items-center gap-3">
                          <Thumb product={product} />
                          <Link href={`${PRODUCTS_BASE}/${product.id}`} className="max-w-60 truncate font-medium hover:underline">
                            {product.name}
                          </Link>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-40 truncate text-muted-foreground">{product.seller.name}</TableCell>
                      <TableCell className="max-w-40 truncate text-muted-foreground">{product.category.name}</TableCell>
                      <TableCell className="text-right">
                        <Price product={product} />
                      </TableCell>
                      <TableCell>
                        <ProductStatusBadge status={product.status} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground" title={`Last updated ${formatDateTime(product.updatedAt)}`}>
                        {formatDate(product.createdAt)}
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        <RowMenu product={product} onAction={act} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Phone and tablet: cards */}
            <ul className="space-y-3 lg:hidden">
              {load.data.items.map((product) => (
                <li key={product.id} className="rounded-2xl border bg-card p-4">
                  <div className="flex items-start gap-3">
                    <Thumb product={product} large />
                    <div className="min-w-0 flex-1">
                      <Link href={`${PRODUCTS_BASE}/${product.id}`} className="line-clamp-2 font-medium hover:underline">
                        {product.name}
                      </Link>
                      <p className="truncate text-sm text-muted-foreground">
                        {product.seller.name} · {product.category.name}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <ProductStatusBadge status={product.status} />
                        <Price product={product} />
                        <span className="text-muted-foreground">{formatDate(product.createdAt)}</span>
                      </div>
                    </div>
                    <RowMenu product={product} onAction={act} />
                  </div>
                </li>
              ))}
            </ul>

            <Pager meta={load.meta} hrefFor={(page) => hrefFor({ ...query, page })} />
          </>
        ))}

      <ProductActionDialog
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

function Thumb({ product, large }: { product: Pick<AdminProduct, "thumbnail">; large?: boolean }) {
  return (
    <span className={`relative shrink-0 overflow-hidden rounded-lg border bg-muted ${large ? "h-14 w-[4.5rem]" : "h-10 w-[3.25rem]"}`}>
      <Image src={product.thumbnail} alt="" fill sizes="72px" className="object-cover" />
    </span>
  );
}

function Price({ product }: { product: Pick<AdminProduct, "price" | "discountPrice"> }) {
  if (!product.discountPrice) return <span className="font-medium tabular-nums">{formatPrice(product.price)}</span>;
  return (
    <span className="tabular-nums">
      <span className="font-medium">{formatPrice(product.discountPrice)}</span>{" "}
      <s className="text-xs text-muted-foreground">{formatPrice(product.price)}</s>
    </span>
  );
}

function RowMenu({ product, onAction }: { product: AdminProduct; onAction: (kind: ProductAction, product: AdminProduct) => void }) {
  const actions = actionsFor(product);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8 shrink-0" aria-label={`Actions for ${product.name}`}>
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem asChild>
          <Link href={`${PRODUCTS_BASE}/${product.id}`}>
            <Eye aria-hidden /> View details
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {actions.map((kind) => {
          const { label, icon: Icon, destructive } = ACTION_META[kind];
          return (
            <DropdownMenuItem key={kind} variant={destructive ? "destructive" : "default"} onSelect={() => onAction(kind, product)}>
              <Icon aria-hidden /> {label}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
