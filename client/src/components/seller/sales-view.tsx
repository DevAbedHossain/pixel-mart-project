"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ReceiptText } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyCard, ErrorCard, Pager, orderNumber } from "@/components/purchases/purchases-view";
import type { PageMeta } from "@/lib/client-api";
import { formatDate, formatPrice } from "@/lib/format";
import { getSales, type SaleRow, type SalesData } from "@/lib/seller-api";

export interface SalesQuery {
  productId?: string;
  page: number;
}

type Load = { state: "loading" } | { state: "ready"; data: SalesData; meta: PageMeta } | { state: "error"; message: string };

const BASE = "/dashboard/seller/sales";
const ALL = "all";

function hrefFor(query: SalesQuery): string {
  const params = new URLSearchParams();
  if (query.productId) params.set("productId", query.productId);
  if (query.page > 1) params.set("page", String(query.page));
  const text = params.toString();
  return text ? `${BASE}?${text}` : BASE;
}

/** Sales (brief): order items of the seller's own products from paid orders, with commission and net. */
export function SalesView({ query }: { query: SalesQuery }) {
  const router = useRouter();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stopped = false;
    void getSales(query.page, query.productId).then((result) => {
      if (stopped) return;
      if (result.ok)
        setLoad({ state: "ready", data: result.data, meta: result.meta ?? { total: 0, page: 1, totalPages: 0, pageSize: 10 } });
      else setLoad({ state: "error", message: result.message });
    });
    return () => {
      stopped = true;
    };
  }, [query.page, query.productId, round]);

  if (load.state === "loading") return <SalesSkeleton />;
  if (load.state === "error") return <ErrorCard message={load.message} onRetry={() => setRound((n) => n + 1)} />;

  const { data, meta } = load;
  const filtered = Boolean(query.productId);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
          <Total label="Items sold" value={String(data.totals.count)} />
          <Total label="Gross sales" value={formatPrice(data.totals.gross)} />
          <Total label="Commission (10%)" value={formatPrice(data.totals.commission)} />
          <Total label="Net earnings" value={formatPrice(data.totals.net)} strong />
        </dl>
        {data.products.length > 0 && (
          <div className="w-full md:w-72">
            <label htmlFor="sales-product" className="mb-1.5 block text-sm font-medium">
              Product
            </label>
            <Select
              value={query.productId ?? ALL}
              onValueChange={(value) => router.push(hrefFor({ productId: value === ALL ? undefined : value, page: 1 }))}
            >
              <SelectTrigger id="sales-product" className="w-full rounded-lg bg-card data-[size=default]:h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All products</SelectItem>
                {data.products.map((product) => (
                  <SelectItem key={product.id} value={product.id}>
                    {product.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {data.items.length === 0 ? (
        <EmptyCard
          icon={ReceiptText}
          title={filtered ? "No sales for this product" : "No sales yet"}
          text={
            filtered
              ? "Choose another product or show all."
              : "When a buyer pays for one of your products, the sale shows up here."
          }
        />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-2xl border bg-card md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5">Order ID</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Purchase date</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Gross sale</TableHead>
                  <TableHead className="text-right">Commission</TableHead>
                  <TableHead className="pr-5 text-right">Net earnings</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((sale) => (
                  <TableRow key={`${sale.orderId}:${sale.productId}`}>
                    <TableCell className="pl-5 font-mono text-xs">{orderNumber(sale.orderId)}</TableCell>
                    <TableCell className="max-w-72 whitespace-normal">
                      <ProductCell sale={sale} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(sale.purchasedAt)}</TableCell>
                    <TableCell className="text-right tabular-nums">{sale.quantity}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatPrice(sale.gross)}</TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums">
                      − {formatPrice(sale.commission)}
                    </TableCell>
                    <TableCell className="pr-5 text-right font-medium tabular-nums">{formatPrice(sale.net)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
              {meta.totalPages > 1 && (
                <TableFooter>
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={4} className="pl-5 text-muted-foreground">
                      Totals for {filtered ? "this product" : "all sales"} ({data.totals.count})
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatPrice(data.totals.gross)}</TableCell>
                    <TableCell className="text-right tabular-nums">− {formatPrice(data.totals.commission)}</TableCell>
                    <TableCell className="pr-5 text-right tabular-nums">{formatPrice(data.totals.net)}</TableCell>
                  </TableRow>
                </TableFooter>
              )}
            </Table>
          </div>

          <ul className="space-y-3 md:hidden">
            {data.items.map((sale) => (
              <li key={`${sale.orderId}:${sale.productId}`} className="rounded-2xl border bg-card p-4">
                <ProductCell sale={sale} />
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t pt-3 text-sm">
                  <dt className="text-muted-foreground">Order</dt>
                  <dd className="text-right font-mono text-xs leading-5">{orderNumber(sale.orderId)}</dd>
                  <dt className="text-muted-foreground">Date · Qty</dt>
                  <dd className="text-right">
                    {formatDate(sale.purchasedAt)} · {sale.quantity}
                  </dd>
                  <dt className="text-muted-foreground">Gross</dt>
                  <dd className="text-right tabular-nums">{formatPrice(sale.gross)}</dd>
                  <dt className="text-muted-foreground">Commission</dt>
                  <dd className="text-right text-muted-foreground tabular-nums">− {formatPrice(sale.commission)}</dd>
                  <dt className="font-medium">Net</dt>
                  <dd className="text-right font-semibold tabular-nums">{formatPrice(sale.net)}</dd>
                </dl>
              </li>
            ))}
          </ul>

          <Pager meta={meta} hrefFor={(page) => hrefFor({ productId: query.productId, page })} />
        </>
      )}
    </div>
  );
}

function ProductCell({ sale }: { sale: SaleRow }) {
  return (
    <div className="flex items-center gap-3">
      <span className="relative aspect-[4/3] w-12 shrink-0 overflow-hidden rounded-md bg-muted">
        {sale.thumbnail && <Image src={sale.thumbnail} alt="" fill sizes="48px" className="object-cover" />}
      </span>
      {sale.productSlug ? (
        <Link href={`/products/${sale.productSlug}`} className="line-clamp-2 font-medium hover:underline">
          {sale.productName}
        </Link>
      ) : (
        <span className="line-clamp-2 font-medium">{sale.productName}</span>
      )}
    </div>
  );
}

function Total({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd
        className={
          strong
            ? "font-heading text-xl font-semibold text-primary tabular-nums"
            : "font-heading text-xl font-semibold tabular-nums"
        }
      >
        {value}
      </dd>
    </div>
  );
}

function SalesSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading sales">
      <Skeleton className="h-14 w-full max-w-xl rounded-xl" />
      <div className="space-y-2 rounded-2xl border bg-card p-4">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    </div>
  );
}
