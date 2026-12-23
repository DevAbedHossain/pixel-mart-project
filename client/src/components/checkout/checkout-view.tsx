"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CreditCard,
  Download,
  Landmark,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { FormField, authInputClass } from "@/components/auth/form-field";
import { authClient, type SessionUser } from "@/lib/auth-client";
import {
  getCheckoutPreview,
  removeFromCart,
  startCheckout,
  type BillingInput,
  type CheckoutItem,
  type CheckoutPreview,
} from "@/lib/client-api";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

type Field = keyof BillingInput;
type Errors = Partial<Record<Field, string>>;

const FIELD_ORDER: Field[] = ["name", "phone", "country", "city", "address", "postcode"];
const fieldId = (field: Field) => `billing-${field}`;

/** Same rules as the API (payment.service.ts parseBilling). */
function validate(values: BillingInput): Errors {
  const errors: Errors = {};
  const name = values.name.trim();
  if (!name) errors.name = "Enter your full name.";
  else if (name.length < 2 || name.length > 80) errors.name = "Name must be 2–80 characters.";

  const phone = values.phone.trim();
  const digits = phone.replace(/\D/g, "");
  if (!phone) errors.phone = "Enter a phone number.";
  else if (!/^\+?[\d\s-]+$/.test(phone) || digits.length < 7 || digits.length > 15)
    errors.phone = "Enter a valid phone number, e.g. +8801712345678.";

  if (values.country.trim().length < 2) errors.country = "Enter your country.";
  if (values.city.trim().length < 2) errors.city = "Enter your city.";
  if (values.address.trim().length > 120) errors.address = "Keep the address under 120 characters.";
  if (values.postcode.trim().length > 12) errors.postcode = "Postcode is too long.";
  return errors;
}

/**
 * Checkout: items, billing details, SSLCommerz payment and the order summary.
 * Prices and totals come from the API; the browser only sends product ids.
 */
export function CheckoutView({ productIds }: { productIds: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { data: session, isPending } = authClient.useSession();
  const user = session?.user as SessionUser | undefined;
  const isBuyer = user?.role === "buyer";

  const [preview, setPreview] = useState<CheckoutPreview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Guests log in first and come straight back here.
  useEffect(() => {
    if (isPending || user) return;
    const query = searchParams.toString();
    router.replace(`/login?next=${encodeURIComponent(query ? `${pathname}?${query}` : pathname)}`);
  }, [isPending, user, pathname, searchParams, router]);

  useEffect(() => {
    if (!isBuyer) return;
    void getCheckoutPreview(productIds.length ? productIds : undefined).then((result) => {
      if (result.ok) {
        setPreview(result.data);
        setLoadError(null);
      } else {
        setLoadError(result.message);
      }
    });
  }, [isBuyer, productIds, reloadKey]);

  const reload = () => setReloadKey((key) => key + 1);

  if (isPending || !user) return <CheckoutSkeleton />;

  if (!isBuyer) {
    return (
      <PageFrame>
        <StateCard icon={ShieldCheck} title="Checkout is for buyer accounts">
          You&apos;re signed in as {user.role === "admin" ? "an admin" : "a seller"}. Use a buyer account to purchase products.
        </StateCard>
      </PageFrame>
    );
  }

  if (loadError && !preview) {
    return (
      <PageFrame>
        <StateCard icon={AlertTriangle} title="We couldn't load your order" action={<Button onClick={reload}><RefreshCw aria-hidden /> Try again</Button>}>
          {loadError}
        </StateCard>
      </PageFrame>
    );
  }

  if (!preview) return <CheckoutSkeleton />;

  if (preview.items.length === 0) {
    return (
      <PageFrame>
        <StateCard
          icon={ShoppingCart}
          title="Your cart is empty"
          action={
            <Button asChild>
              <Link href="/explore">Explore products</Link>
            </Button>
          }
        >
          Add a product to your cart, or use Buy now on any product page.
        </StateCard>
      </PageFrame>
    );
  }

  return (
    <PageFrame>
      <CheckoutForm preview={preview} user={user} onItemsChanged={reload} />
    </PageFrame>
  );
}

/* ---------- Form ---------- */

function CheckoutForm({
  preview,
  user,
  onItemsChanged,
}: {
  preview: CheckoutPreview;
  user: SessionUser;
  onItemsChanged: () => void;
}) {
  const [values, setValues] = useState<BillingInput>({
    name: user.name ?? "",
    phone: "",
    country: "Bangladesh",
    city: "",
    address: "",
    postcode: "",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [paying, setPaying] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const payable = preview.items.filter((item) => item.available);
  const blocked = preview.items.filter((item) => !item.available);
  const { summary, gateway } = preview;
  const canPay = payable.length > 0 && gateway.available && !paying;

  const set = (field: Field) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const focusFirst = (found: Errors) => {
    const first = FIELD_ORDER.find((field) => found[field]);
    if (first) formRef.current?.querySelector<HTMLElement>(`#${fieldId(first)}`)?.focus();
  };

  async function handleRemove(item: CheckoutItem) {
    setRemoving(item.productId);
    const result = await removeFromCart(item.productId);
    setRemoving(null);
    if (result.ok) {
      toast.success(`Removed ${item.name} from your cart.`);
      onItemsChanged();
    } else {
      toast.error(result.message);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!canPay) return;

    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirst(found);
      return;
    }

    setPaying(true);
    const billing = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim()])) as BillingInput;
    const result = await startCheckout(
      payable.map((item) => item.productId),
      billing,
      crypto.randomUUID()
    );

    if (result.ok) {
      // Leave PixelMart for the SSLCommerz hosted payment page.
      window.location.assign(result.data.payment.redirectUrl);
      return;
    }

    setPaying(false);
    const serverErrors: Errors = {};
    for (const issue of result.details) {
      const field = issue.field.replace(/^billing\./, "") as Field;
      if (FIELD_ORDER.includes(field)) serverErrors[field] = issue.message;
    }
    if (Object.keys(serverErrors).length > 0) {
      setErrors(serverErrors);
      focusFirst(serverErrors);
    }
    toast.error(result.message);
    // Something changed since the page loaded (bought elsewhere, product removed): refresh the list.
    if (result.code === "ALREADY_OWNED" || result.code === "ITEM_UNAVAILABLE") onItemsChanged();
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_24rem] lg:items-start lg:gap-10">
      <form id="checkout-form" ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-6">
        {/* 1. Items */}
        <Section step={1} title={preview.source === "cart" ? "Items in your cart" : preview.items.length === 1 ? "Your item" : "Your items"}>
          <ul className="divide-y">
            {preview.items.map((item) => (
              <ItemRow
                key={item.productId}
                item={item}
                onRemove={preview.source === "cart" ? () => void handleRemove(item) : undefined}
                removing={removing === item.productId}
                disabled={paying}
              />
            ))}
          </ul>
          {blocked.length > 0 && (
            <p className="mt-4 flex gap-2 rounded-lg bg-warning/10 px-3 py-2.5 text-sm">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
              {payable.length === 0
                ? "There's nothing left to pay for in this order."
                : `${blocked.length === 1 ? "1 item can't be bought and is" : `${blocked.length} items can't be bought and are`} left out of this order.`}
            </p>
          )}
        </Section>

        {/* 2. Billing */}
        <Section step={2} title="Billing details" description="SSLCommerz needs these to process the payment. We don't save them.">
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField id={fieldId("name")} label="Full name" error={errors.name}>
              {(props) => (
                <Input {...props} value={values.name} onChange={set("name")} maxLength={80} autoComplete="name" className={authInputClass} />
              )}
            </FormField>
            <FormField id="billing-email" label="Email" hint="Your receipt goes to your account email.">
              {(props) => <Input {...props} value={user.email} readOnly className={cn(authInputClass, "bg-muted text-muted-foreground")} />}
            </FormField>
            <FormField id={fieldId("phone")} label="Phone number" error={errors.phone}>
              {(props) => (
                <Input
                  {...props}
                  type="tel"
                  value={values.phone}
                  onChange={set("phone")}
                  maxLength={20}
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="+8801712345678"
                  className={authInputClass}
                />
              )}
            </FormField>
            <FormField id={fieldId("country")} label="Country" error={errors.country}>
              {(props) => (
                <Input {...props} value={values.country} onChange={set("country")} maxLength={56} autoComplete="country-name" className={authInputClass} />
              )}
            </FormField>
            <FormField id={fieldId("city")} label="City" error={errors.city}>
              {(props) => (
                <Input
                  {...props}
                  value={values.city}
                  onChange={set("city")}
                  maxLength={56}
                  autoComplete="address-level2"
                  placeholder="Dhaka"
                  className={authInputClass}
                />
              )}
            </FormField>
            <FormField id={fieldId("postcode")} label="Postcode (optional)" error={errors.postcode}>
              {(props) => (
                <Input
                  {...props}
                  value={values.postcode}
                  onChange={set("postcode")}
                  maxLength={12}
                  autoComplete="postal-code"
                  className={authInputClass}
                />
              )}
            </FormField>
            <FormField id={fieldId("address")} label="Address (optional)" error={errors.address} className="sm:col-span-2">
              {(props) => (
                <Input
                  {...props}
                  value={values.address}
                  onChange={set("address")}
                  maxLength={120}
                  autoComplete="street-address"
                  className={authInputClass}
                />
              )}
            </FormField>
          </div>
        </Section>

        {/* 3. Payment */}
        <Section step={3} title="Payment method">
          <div className="rounded-xl border-2 border-primary bg-accent/40 p-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                <Check className="size-3.5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">SSLCommerz secure payment</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  You&apos;ll go to the SSLCommerz payment page to pay, then come straight back here.
                </p>
                <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-3" aria-label="Accepted payment methods">
                  <MethodGroup icon={CreditCard} label="Cards" methods="Visa, Mastercard, Amex" />
                  <MethodGroup icon={Smartphone} label="Mobile banking" methods="bKash, Nagad, Rocket" />
                  <MethodGroup icon={Landmark} label="Internet banking" methods="Major local banks" />
                </ul>
              </div>
            </div>
          </div>

          {!gateway.available ? (
            <p role="alert" className="mt-4 flex gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              Online payments are switched off right now. Please try again later.
            </p>
          ) : (
            gateway.sandbox && (
              <p className="mt-4 flex gap-2 rounded-lg bg-warning/10 px-3 py-2.5 text-sm">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                <span>
                  <strong className="font-semibold">Test mode.</strong> Payments run in the SSLCommerz sandbox, so no real money is taken.
                  Use the test card or mobile banking details shown on the payment page.
                </span>
              </p>
            )
          )}
        </Section>
      </form>

      {/* Summary */}
      <aside aria-labelledby="summary-heading" className="lg:sticky lg:top-24">
        <div className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
          <h2 id="summary-heading" className="font-heading text-xl font-semibold">
            Order summary
          </h2>
          <dl className="mt-5 space-y-3 text-sm">
            <SummaryRow label={`Subtotal (${summary.itemCount} ${summary.itemCount === 1 ? "item" : "items"})`} value={formatPrice(summary.subtotal)} />
            <SummaryRow
              label="Discount"
              value={summary.discount.amount > 0 ? `−${formatPrice(summary.discount)}` : formatPrice(summary.discount)}
              valueClass={summary.discount.amount > 0 ? "text-success" : undefined}
            />
            <div className="flex items-baseline justify-between gap-4 border-t pt-4">
              <dt className="font-semibold">Total</dt>
              <dd className="font-heading text-3xl font-semibold tabular-nums">{formatPrice(summary.total)}</dd>
            </div>
          </dl>
          <p className="mt-1 text-right text-xs text-muted-foreground">Charged in US dollars. Your bank may convert it.</p>

          <Button type="submit" form="checkout-form" size="lg" className="mt-5 h-12 w-full text-base" disabled={!canPay}>
            {paying ? (
              <>
                <Loader2 className="animate-spin" aria-hidden /> Going to SSLCommerz…
              </>
            ) : (
              <>
                <Lock aria-hidden /> Pay {formatPrice(summary.total)}
              </>
            )}
          </Button>

          <ul className="mt-5 space-y-2.5 text-sm text-muted-foreground">
            <Assurance icon={ShieldCheck}>Every payment is verified with SSLCommerz before your order is confirmed.</Assurance>
            <Assurance icon={Download}>Download your files right after payment.</Assurance>
            <Assurance icon={Lock}>Card and wallet details are entered on SSLCommerz. PixelMart never sees them.</Assurance>
          </ul>
        </div>
      </aside>
    </div>
  );
}

/* ---------- Pieces ---------- */

function PageFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-12 lg:px-8">
      <Link href="/explore" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> Continue shopping
      </Link>
      <div className="mt-3 mb-8 flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">Checkout</h1>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Lock className="size-4 text-success" aria-hidden /> Secure checkout by SSLCommerz
        </p>
      </div>
      {children}
    </div>
  );
}

function Section({
  step,
  title,
  description,
  children,
}: {
  step: number;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  const id = `checkout-step-${step}`;
  return (
    <section aria-labelledby={id} className="rounded-2xl border bg-card p-5 sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground" aria-hidden>
          {step}
        </span>
        <div>
          <h2 id={id} className="font-heading text-xl font-semibold">
            {title}
          </h2>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function ItemRow({
  item,
  onRemove,
  removing,
  disabled,
}: {
  item: CheckoutItem;
  onRemove?: () => void;
  removing: boolean;
  disabled: boolean;
}) {
  const discounted = item.discountPrice !== null && item.price !== null;
  const title = item.slug ? (
    <Link href={`/products/${item.slug}`} className="hover:text-primary hover:underline">
      {item.name}
    </Link>
  ) : (
    item.name
  );

  return (
    <li className={cn("flex gap-4 py-4 first:pt-0 last:pb-0", !item.available && "opacity-80")}>
      <div className="relative aspect-[4/3] w-20 shrink-0 overflow-hidden rounded-lg bg-muted sm:w-24">
        {item.thumbnail && <Image src={item.thumbnail} alt="" fill sizes="96px" className={cn("object-cover", !item.available && "grayscale")} />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            <p className="font-medium leading-snug">{title}</p>
            {item.seller && (
              <p className="mt-0.5 text-sm text-muted-foreground">
                {item.category ? `${item.category} · ` : ""}by {item.seller.name}
              </p>
            )}
          </div>
          {item.available && item.finalPrice && (
            <p className="text-right tabular-nums">
              <span className="font-semibold">{formatPrice(item.finalPrice)}</span>
              {discounted && <span className="ml-2 text-sm text-muted-foreground line-through">{formatPrice(item.price!)}</span>}
            </p>
          )}
        </div>
        {!item.available && (
          <p className="mt-2 flex items-start gap-1.5 text-sm">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <span>
              {item.unavailableReason}
              {item.unavailableReason === "You already own this product." && (
                <>
                  {" "}
                  <Link href="/dashboard/buyer/purchases" className="font-medium text-primary hover:underline">
                    See My Purchases
                  </Link>
                </>
              )}
            </span>
          </p>
        )}
        {onRemove && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-ml-2 mt-1 h-8 text-muted-foreground hover:text-destructive"
            onClick={onRemove}
            disabled={removing || disabled}
            aria-label={`Remove ${item.name} from cart`}
          >
            {removing ? <Loader2 className="animate-spin" aria-hidden /> : <Trash2 aria-hidden />} Remove
          </Button>
        )}
      </div>
    </li>
  );
}

function MethodGroup({ icon: Icon, label, methods }: { icon: React.ElementType; label: string; methods: string }) {
  return (
    <li className="flex items-start gap-2 rounded-lg bg-card px-3 py-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
      <span>
        <span className="block font-medium">{label}</span>
        <span className="block text-xs text-muted-foreground">{methods}</span>
      </span>
    </li>
  );
}

function SummaryRow({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("font-medium tabular-nums", valueClass)}>{value}</dd>
    </div>
  );
}

function Assurance({ icon: Icon, children }: { icon: React.ElementType; children: React.ReactNode }) {
  return (
    <li className="flex gap-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
      <span>{children}</span>
    </li>
  );
}

function StateCard({
  icon: Icon,
  title,
  action,
  children,
}: {
  icon: React.ElementType;
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-lg rounded-2xl border bg-card p-8 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-accent text-primary">
        <Icon className="size-6" aria-hidden />
      </span>
      <h2 className="mt-4 font-heading text-2xl font-semibold">{title}</h2>
      <p className="mt-2 text-muted-foreground">{children}</p>
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  );
}

function CheckoutSkeleton() {
  return (
    <PageFrame>
      <div className="grid gap-8 lg:grid-cols-[1fr_24rem] lg:gap-10" aria-busy="true" aria-label="Loading checkout">
        <div className="space-y-6">
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    </PageFrame>
  );
}
