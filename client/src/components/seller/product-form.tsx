"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, FileLock2, Info, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/auth/form-field";
import { PreviewImagesField, ThumbnailField } from "@/components/seller/image-inputs";
import { getCategories, type Category } from "@/lib/api";
import { FILE_TYPES } from "@/lib/explore";
import { formatPrice } from "@/lib/format";
import { createProduct, updateProduct, type ManagedProduct, type ProductInput } from "@/lib/seller-api";
import { isHttpUrl } from "@/lib/validation";
import { cn } from "@/lib/utils";

/* ---------- Rules (same as api/src/modules/catalog/catalog.service.ts) ---------- */

const PRICE_MIN = 1;
const PRICE_MAX = 10_000;
const FILE_SIZE_MAX = 5 * 1024 ** 3;
const TAGS_MAX = 10;
const PREVIEW_MAX = 6;
const MB = 1024 ** 2;
const GB = 1024 ** 3;

/** Changing any of these sends an approved product back to admin review. */
const IMPORTANT: Field[] = [
  "name",
  "categoryId",
  "shortDescription",
  "description",
  "thumbnail",
  "previewImages",
  "fileUrl",
  "fileType",
];

/** File extensions we recognise in a link, by file type. */
const EXTENSION: Record<string, string> = {
  ZIP: "zip",
  RAR: "rar",
  PDF: "pdf",
  EPUB: "epub",
  FIG: "fig",
  PSD: "psd",
  AI: "ai",
  SKETCH: "sketch",
  XD: "xd",
  SVG: "svg",
  PNG: "png",
  PPTX: "pptx",
  KEY: "key",
  MP4: "mp4",
};

type Field = keyof ProductInput;
type Errors = Partial<Record<Field, string>>;

interface FormState {
  name: string;
  categoryId: string;
  shortDescription: string;
  description: string;
  thumbnail: string;
  previewImages: string[];
  fileUrl: string;
  fileType: string;
  fileSizeValue: string;
  fileSizeUnit: "MB" | "GB";
  price: string;
  discountPrice: string;
  tags: string[];
}

const ORDER: Field[] = [
  "name",
  "categoryId",
  "shortDescription",
  "description",
  "tags",
  "thumbnail",
  "previewImages",
  "fileUrl",
  "fileType",
  "fileSize",
  "price",
  "discountPrice",
];

const FIELD_ID: Record<Field, string> = {
  name: "product-name",
  categoryId: "product-category",
  shortDescription: "product-short",
  description: "product-description",
  tags: "product-tags",
  thumbnail: "product-thumbnail",
  previewImages: "product-previews",
  fileUrl: "product-file",
  fileType: "product-file-type",
  fileSize: "product-file-size",
  price: "product-price",
  discountPrice: "product-discount",
};

function initialState(product?: ManagedProduct): FormState {
  if (!product) {
    return {
      name: "",
      categoryId: "",
      shortDescription: "",
      description: "",
      thumbnail: "",
      previewImages: [],
      fileUrl: "",
      fileType: "",
      fileSizeValue: "",
      fileSizeUnit: "MB",
      price: "",
      discountPrice: "",
      tags: [],
    };
  }
  const inGb = product.fileSize >= GB;
  const size = product.fileSize / (inGb ? GB : MB);
  return {
    name: product.name,
    categoryId: product.category.id,
    shortDescription: product.shortDescription,
    description: product.description,
    thumbnail: product.thumbnail,
    previewImages: product.previewImages,
    fileUrl: product.fileUrl,
    fileType: product.fileType,
    fileSizeValue: String(Math.round(size * 100) / 100),
    fileSizeUnit: inGb ? "GB" : "MB",
    price: String(product.price.amount / 100),
    discountPrice: product.discountPrice ? String(product.discountPrice.amount / 100) : "",
    tags: product.tags,
  };
}

const dollars = (text: string) => (text.trim() === "" ? NaN : Number(text));
const hasTwoDecimals = (value: number) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;

function linkExtension(url: string): string | null {
  try {
    const last = new URL(url).pathname.split("/").pop() ?? "";
    const dot = last.lastIndexOf(".");
    return dot > 0 ? last.slice(dot + 1).toLowerCase() : null;
  } catch {
    return null;
  }
}

/** Form values as the API body, without checking them (prices in dollars, size in bytes). */
function toInput(state: FormState): ProductInput {
  const discount = state.discountPrice.trim() === "" ? null : dollars(state.discountPrice);
  return {
    name: state.name.trim(),
    categoryId: state.categoryId,
    shortDescription: state.shortDescription.trim(),
    description: state.description.trim(),
    thumbnail: state.thumbnail,
    previewImages: state.previewImages,
    fileUrl: state.fileUrl.trim(),
    fileType: state.fileType,
    fileSize: Math.round(Number(state.fileSizeValue) * (state.fileSizeUnit === "GB" ? GB : MB)),
    price: dollars(state.price),
    discountPrice: discount,
    tags: state.tags,
  };
}

/**
 * Client checks mirror the API so mistakes show before sending; the API checks everything again.
 * `original` (when editing): the link/type match is only checked when the seller changes the file.
 */
function validate(state: FormState, original?: ManagedProduct): { errors: Errors; input: ProductInput | null } {
  const errors: Errors = {};
  const name = state.name.trim();
  const short = state.shortDescription.trim();
  const description = state.description.trim();

  if (name.length < 3 || name.length > 100) errors.name = "Name must be 3–100 characters.";
  if (!state.categoryId) errors.categoryId = "Choose a category.";
  if (short.length < 10 || short.length > 200) errors.shortDescription = "Short description must be 10–200 characters.";
  if (description.length < 30 || description.length > 5000) errors.description = "Full description must be 30–5000 characters.";
  if (state.tags.length < 1) errors.tags = "Add at least one tag.";
  if (!isHttpUrl(state.thumbnail)) errors.thumbnail = "Add a thumbnail image.";
  if (state.previewImages.length < 1) errors.previewImages = "Add at least one preview image.";

  if (!isHttpUrl(state.fileUrl.trim())) errors.fileUrl = "Paste the link to your product file (http:// or https://).";
  if (!(FILE_TYPES as readonly string[]).includes(state.fileType)) errors.fileType = "Choose the file type.";
  else {
    const fileChanged = !original || original.fileUrl !== state.fileUrl.trim() || original.fileType !== state.fileType;
    const ext = fileChanged ? linkExtension(state.fileUrl.trim()) : null;
    const known = Object.values(EXTENSION);
    if (ext && known.includes(ext) && ext !== EXTENSION[state.fileType]) {
      errors.fileType = `The link points to a .${ext} file, but the file type is ${state.fileType}.`;
    }
  }

  const sizeNumber = Number(state.fileSizeValue);
  const bytes = Math.round(sizeNumber * (state.fileSizeUnit === "GB" ? GB : MB));
  if (state.fileSizeValue.trim() === "" || !Number.isFinite(sizeNumber) || bytes < 1) errors.fileSize = "Enter the file size.";
  else if (bytes > FILE_SIZE_MAX) errors.fileSize = "Files can be up to 5 GB.";

  const price = dollars(state.price);
  if (!Number.isFinite(price) || price < PRICE_MIN || price > PRICE_MAX || !hasTwoDecimals(price)) {
    errors.price = `Enter a price from $${PRICE_MIN} to $${PRICE_MAX.toLocaleString("en-US")}, up to 2 decimals.`;
  }
  const discount = state.discountPrice.trim() === "" ? null : dollars(state.discountPrice);
  if (discount !== null) {
    if (!Number.isFinite(discount) || discount < PRICE_MIN || !hasTwoDecimals(discount)) {
      errors.discountPrice = `Enter a discount price of at least $${PRICE_MIN}, up to 2 decimals.`;
    } else if (Number.isFinite(price) && discount >= price)
      errors.discountPrice = "The discount price must be lower than the regular price.";
  }

  if (Object.keys(errors).length > 0) return { errors, input: null };
  return { errors, input: toInput(state) };
}

/** Only the fields that changed, so an edit doesn't resend (or re-review) untouched data. */
function changedFields(next: ProductInput, product: ManagedProduct): Partial<ProductInput> {
  const before = toInput(initialState(product));
  const diff: Partial<ProductInput> = {};
  for (const key of Object.keys(next) as Field[]) {
    if (JSON.stringify(next[key]) !== JSON.stringify(before[key])) (diff as Record<string, unknown>)[key] = next[key];
  }
  return diff;
}

/* ---------- Form ---------- */

/** Add Product and Edit Product (brief: /dashboard/seller/products/add). New products are saved as pending. */
export function ProductForm({ product }: { product?: ManagedProduct }) {
  const router = useRouter();
  const editing = Boolean(product);
  const [state, setState] = useState<FormState>(() => initialState(product));
  const [errors, setErrors] = useState<Errors>({});
  const [categories, setCategories] = useState<Category[] | null | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [uploads, setUploads] = useState(0);
  const [tagText, setTagText] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    let stopped = false;
    void getCategories().then((list) => {
      if (!stopped) setCategories(list);
    });
    return () => {
      stopped = true;
    };
  }, []);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
    const field = (key === "fileSizeValue" || key === "fileSizeUnit" ? "fileSize" : key) as Field;
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };
  const onUploading = (busy: boolean) => setUploads((n) => n + (busy ? 1 : -1));

  function addTags(raw: string) {
    const words = raw
      .split(",")
      .map((tag) => tag.trim().toLowerCase())
      .filter(Boolean);
    if (words.length === 0) return;
    const bad = words.find((tag) => tag.length < 2 || tag.length > 30);
    if (bad) {
      setErrors((current) => ({ ...current, tags: "Each tag must be 2–30 characters." }));
      return;
    }
    const next = [...new Set([...state.tags, ...words])];
    if (next.length > TAGS_MAX) {
      setErrors((current) => ({ ...current, tags: `You can add up to ${TAGS_MAX} tags.` }));
      return;
    }
    set("tags", next);
    setTagText("");
  }

  // Shown while editing, so the seller knows before saving.
  const draft = validate(state, product).input;
  const pendingChanges = product && draft ? changedFields(draft, product) : null;
  const sendsBackToReview =
    product?.status === "rejected" ||
    (product?.status === "approved" && pendingChanges !== null && IMPORTANT.some((field) => field in pendingChanges));

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const { errors: found, input } = validate(state, product);
    setErrors(found);
    if (!input) {
      const first = ORDER.find((field) => found[field]);
      if (first) document.getElementById(FIELD_ID[first])?.focus();
      return;
    }

    const body = product ? changedFields(input, product) : input;
    if (product && Object.keys(body).length === 0) {
      toast.info("Nothing has changed.");
      return;
    }

    setSaving(true);
    const result = product ? await updateProduct(product.id, body) : await createProduct(input);
    setSaving(false);

    if (!result.ok) {
      const fromServer: Errors = {};
      for (const issue of result.details) {
        if (issue.field in FIELD_ID) fromServer[issue.field as Field] = issue.message;
      }
      setErrors(fromServer);
      toast.error(result.message);
      const first = ORDER.find((field) => fromServer[field]);
      if (first) document.getElementById(FIELD_ID[first])?.focus();
      return;
    }

    if (product) {
      toast.success(
        result.data.status === "pending" && product.status !== "pending" ? "Saved and sent for review." : "Product updated.",
      );
      router.push(`/dashboard/seller/products/${result.data.id}`);
    } else {
      toast.success("Product submitted. It will go live once an admin approves it.");
      router.push("/dashboard/seller/products?status=pending");
    }
    router.refresh();
  }

  const price = dollars(state.price);
  const discount = dollars(state.discountPrice);
  const finalPrice = Number.isFinite(discount) && discount < price ? discount : price;
  const priceOk = Number.isFinite(finalPrice) && finalPrice >= PRICE_MIN;
  const cents = priceOk ? Math.round(finalPrice * 100) : 0;

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="grid gap-6 xl:grid-cols-[1fr_20rem] xl:items-start">
      <div className="space-y-6">
        <Section title="Basic details" description="What buyers see first on cards and in search.">
          <FormField id={FIELD_ID.name} label="Product name" error={errors.name}>
            {(props) => (
              <Input
                {...props}
                value={state.name}
                onChange={(e) => set("name", e.target.value)}
                maxLength={100}
                placeholder="e.g. Nova Dashboard UI Kit"
                className="h-11 rounded-lg"
              />
            )}
          </FormField>

          <FormField
            id={FIELD_ID.categoryId}
            label="Category"
            error={errors.categoryId}
            hint={categories === null ? "Couldn't load categories. Reload the page to try again." : undefined}
          >
            {(props) => (
              <Select value={state.categoryId} onValueChange={(value) => set("categoryId", value)} disabled={!categories}>
                <SelectTrigger {...props} className="w-full rounded-lg data-[size=default]:h-11">
                  <SelectValue placeholder={categories === undefined ? "Loading categories…" : "Choose a category"} />
                </SelectTrigger>
                <SelectContent>
                  {categories?.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                  {/* Editing a product whose category was switched off: keep the current one visible. */}
                  {product && categories && !categories.some((c) => c.id === product.category.id) && (
                    <SelectItem value={product.category.id}>{product.category.name} (inactive)</SelectItem>
                  )}
                </SelectContent>
              </Select>
            )}
          </FormField>

          <FormField
            id={FIELD_ID.shortDescription}
            label="Short description"
            error={errors.shortDescription}
            hint={<Counter text={state.shortDescription} max={200} note="One sentence for product cards." />}
          >
            {(props) => (
              <Textarea
                {...props}
                value={state.shortDescription}
                onChange={(e) => set("shortDescription", e.target.value)}
                maxLength={200}
                rows={2}
                className="rounded-lg px-3.5 py-2.5 text-base md:text-sm"
              />
            )}
          </FormField>

          <FormField
            id={FIELD_ID.description}
            label="Full description"
            error={errors.description}
            hint={<Counter text={state.description} max={5000} note="What's included, requirements, how to use it." />}
          >
            {(props) => (
              <Textarea
                {...props}
                value={state.description}
                onChange={(e) => set("description", e.target.value)}
                maxLength={5000}
                rows={8}
                className="min-h-40 rounded-lg px-3.5 py-2.5 text-base md:text-sm"
              />
            )}
          </FormField>

          <FormField
            id={FIELD_ID.tags}
            label="Tags"
            error={errors.tags}
            hint={`Press Enter or comma to add. ${state.tags.length}/${TAGS_MAX}`}
          >
            {(props) => (
              <div
                className={cn(
                  "flex min-h-11 flex-wrap items-center gap-1.5 rounded-lg border bg-transparent px-2 py-1.5 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50",
                  errors.tags && "border-destructive",
                )}
              >
                {state.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-md bg-accent px-2 py-1 text-xs font-medium text-accent-foreground"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() =>
                        set(
                          "tags",
                          state.tags.filter((t) => t !== tag),
                        )
                      }
                      aria-label={`Remove tag ${tag}`}
                      className="rounded-sm hover:text-destructive"
                    >
                      <X className="size-3" aria-hidden />
                    </button>
                  </span>
                ))}
                <input
                  {...props}
                  value={tagText}
                  onChange={(e) => {
                    const text = e.target.value;
                    if (text.endsWith(",")) addTags(text);
                    else setTagText(text);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTags(tagText);
                    } else if (e.key === "Backspace" && !tagText && state.tags.length) {
                      set("tags", state.tags.slice(0, -1));
                    }
                  }}
                  onBlur={() => tagText.trim() && addTags(tagText)}
                  disabled={state.tags.length >= TAGS_MAX}
                  placeholder={state.tags.length ? "" : "e.g. dashboard, figma, admin"}
                  className="min-w-32 flex-1 bg-transparent px-1 py-1 text-base outline-none placeholder:text-muted-foreground md:text-sm"
                />
              </div>
            )}
          </FormField>
        </Section>

        <Section title="Images" description="Use your own screenshots. They are public.">
          <ThumbnailField
            id={FIELD_ID.thumbnail}
            value={state.thumbnail}
            onChange={(url) => set("thumbnail", url)}
            error={errors.thumbnail}
            onUploadingChange={onUploading}
          />
          <PreviewImagesField
            id={FIELD_ID.previewImages}
            value={state.previewImages}
            onChange={(urls) => set("previewImages", urls)}
            error={errors.previewImages}
            max={PREVIEW_MAX}
            onUploadingChange={onUploading}
          />
        </Section>

        <Section title="Digital product file" description="What buyers download after paying." icon={FileLock2}>
          <div className="flex gap-3 rounded-lg bg-muted/60 p-3 text-sm text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <p>
              The link is stored privately. Buyers never see it: after paying they get a download link that expires in 5 minutes.
              Use a direct link from Google Drive, Dropbox or similar.
            </p>
          </div>
          <FormField id={FIELD_ID.fileUrl} label="File link" error={errors.fileUrl}>
            {(props) => (
              <Input
                {...props}
                type="url"
                inputMode="url"
                value={state.fileUrl}
                onChange={(e) => set("fileUrl", e.target.value)}
                placeholder="https://drive.google.com/…"
                className="h-11 rounded-lg"
              />
            )}
          </FormField>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField id={FIELD_ID.fileType} label="File type" error={errors.fileType}>
              {(props) => (
                <Select value={state.fileType} onValueChange={(value) => set("fileType", value)}>
                  <SelectTrigger {...props} className="w-full rounded-lg data-[size=default]:h-11">
                    <SelectValue placeholder="Choose a file type" />
                  </SelectTrigger>
                  <SelectContent>
                    {FILE_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
            <FormField id={FIELD_ID.fileSize} label="File size" error={errors.fileSize} hint="Up to 5 GB.">
              {(props) => (
                <div className="flex gap-2">
                  <Input
                    {...props}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    value={state.fileSizeValue}
                    onChange={(e) => set("fileSizeValue", e.target.value)}
                    placeholder="48"
                    className="h-11 rounded-lg"
                  />
                  <Select value={state.fileSizeUnit} onValueChange={(value) => set("fileSizeUnit", value as "MB" | "GB")}>
                    <SelectTrigger aria-label="File size unit" className="w-24 rounded-lg data-[size=default]:h-11">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MB">MB</SelectItem>
                      <SelectItem value="GB">GB</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </FormField>
          </div>
        </Section>

        <Section title="Pricing" description="In US dollars. Buyers pay the discount price when you set one.">
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField id={FIELD_ID.price} label="Regular price" error={errors.price}>
              {(props) => <MoneyInput {...props} value={state.price} onChange={(v) => set("price", v)} placeholder="49" />}
            </FormField>
            <FormField id={FIELD_ID.discountPrice} label="Discount price (optional)" error={errors.discountPrice}>
              {(props) => (
                <MoneyInput {...props} value={state.discountPrice} onChange={(v) => set("discountPrice", v)} placeholder="39" />
              )}
            </FormField>
          </div>
        </Section>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-24">
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="font-sans text-base font-semibold tracking-normal">Your earnings per sale</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <Row label="Buyer pays" value={priceOk ? formatPrice({ amount: cents, currency: "USD" }) : "–"} />
            <Row
              label="Platform commission (10%)"
              value={priceOk ? `− ${formatPrice({ amount: Math.round(cents * 0.1), currency: "USD" })}` : "–"}
              muted
            />
            <div className="border-t pt-2">
              <Row
                label="You earn (90%)"
                value={priceOk ? formatPrice({ amount: cents - Math.round(cents * 0.1), currency: "USD" }) : "–"}
                strong
              />
            </div>
          </dl>
        </div>

        {product ? (
          sendsBackToReview && (
            <div role="status" className="flex gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
              <p>
                {product.status === "rejected"
                  ? "Saving resubmits this product for admin review."
                  : "These changes send the product back to admin review. It stays hidden from buyers until it's approved again."}
              </p>
            </div>
          )
        ) : (
          <div className="rounded-2xl border bg-card p-5 text-sm">
            <h2 className="font-sans text-base font-semibold tracking-normal">What happens next</h2>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-muted-foreground">
              <li>Your product is saved as Pending.</li>
              <li>An admin reviews it.</li>
              <li>Once approved, it goes live in the marketplace.</li>
            </ol>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <Button type="submit" size="lg" className="h-11 w-full" disabled={saving || uploads > 0}>
            {saving && <Loader2 className="animate-spin" aria-hidden />}
            {uploads > 0 ? "Waiting for uploads…" : editing ? "Save changes" : "Submit for review"}
          </Button>
          <Button type="button" variant="ghost" className="w-full" onClick={() => router.back()} disabled={saving}>
            Cancel
          </Button>
        </div>
      </aside>
    </form>
  );
}

/* ---------- Pieces ---------- */

function Section({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description?: string;
  icon?: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-5 rounded-2xl border bg-card p-5 sm:p-6">
      <div>
        <h2 className="flex items-center gap-2 font-sans text-lg font-semibold tracking-normal">
          {Icon && <Icon className="size-5 text-primary" aria-hidden />}
          {title}
        </h2>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function Counter({ text, max, note }: { text: string; max: number; note: string }) {
  return (
    <span className="flex justify-between gap-4">
      <span>{note}</span>
      <span className="tabular-nums">
        {text.trim().length}/{max}
      </span>
    </span>
  );
}

function MoneyInput({
  value,
  onChange,
  ...props
}: { value: string; onChange: (value: string) => void; placeholder?: string } & Omit<
  React.ComponentProps<"input">,
  "value" | "onChange"
>) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm text-muted-foreground">$</span>
      <Input
        {...props}
        type="number"
        inputMode="decimal"
        min={PRICE_MIN}
        max={PRICE_MAX}
        step="0.01"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 rounded-lg pl-7"
      />
    </div>
  );
}

function Row({ label, value, muted, strong }: { label: string; value: string; muted?: boolean; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className={cn(muted && "text-muted-foreground", strong && "font-medium")}>{label}</dt>
      <dd className={cn("tabular-nums", muted && "text-muted-foreground", strong && "font-heading text-lg font-semibold")}>
        {value}
      </dd>
    </div>
  );
}
