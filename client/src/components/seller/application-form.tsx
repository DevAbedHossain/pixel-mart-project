"use client";

import { useRef, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, authInputClass } from "@/components/auth/form-field";
import type { Category } from "@/lib/api";
import { submitApplication, type MyApplication, type SellerApplication } from "@/lib/client-api";
import { isHttpUrl } from "@/lib/validation";
import { cn } from "@/lib/utils";

type Field = "storeName" | "storeDescription" | "phone" | "portfolioUrl" | "categories";
type Errors = Partial<Record<Field, string>>;

const DESCRIPTION_MIN = 30;
const DESCRIPTION_MAX = 1000;
const PHONE = /^\+?[0-9\s-]{6,20}$/;
const FIELD_ORDER: Field[] = ["storeName", "storeDescription", "phone", "portfolioUrl", "categories"];
const FIELD_ID: Record<Field, string> = {
  storeName: "store-name",
  storeDescription: "store-description",
  phone: "store-phone",
  portfolioUrl: "portfolio-url",
  categories: "store-categories",
};

/** Same rules as the API (seller.service.ts), so most mistakes are caught before sending. */
function validate(values: { storeName: string; storeDescription: string; phone: string; portfolioUrl: string }): Errors {
  const errors: Errors = {};
  const name = values.storeName.trim();
  if (!name) errors.storeName = "Enter a store name.";
  else if (name.length < 3 || name.length > 60) errors.storeName = "Store name must be 3–60 characters.";

  const description = values.storeDescription.trim();
  if (!description) errors.storeDescription = "Tell buyers what your store offers.";
  else if (description.length < DESCRIPTION_MIN)
    errors.storeDescription = `Write at least ${DESCRIPTION_MIN} characters (${DESCRIPTION_MIN - description.length} more).`;
  else if (description.length > DESCRIPTION_MAX) errors.storeDescription = `Keep it under ${DESCRIPTION_MAX} characters.`;

  if (!values.phone.trim()) errors.phone = "Enter a contact number.";
  else if (!PHONE.test(values.phone.trim())) errors.phone = "Enter a valid phone number, e.g. +8801712345678.";

  if (values.portfolioUrl.trim() && !isHttpUrl(values.portfolioUrl.trim()))
    errors.portfolioUrl = "Enter a full link starting with https://";
  return errors;
}

export function ApplicationForm({
  categories,
  previous,
  onSubmitted,
}: {
  categories: Category[];
  /** A rejected application, used to prefill a new one. */
  previous?: SellerApplication | null;
  onSubmitted: (result: MyApplication) => void;
}) {
  const [values, setValues] = useState({
    storeName: previous?.storeName ?? "",
    storeDescription: previous?.storeDescription ?? "",
    phone: previous?.phone ?? "",
    portfolioUrl: previous?.portfolioUrl ?? "",
  });
  const [picked, setPicked] = useState<string[]>(previous?.categories ?? []);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const set = (field: keyof typeof values) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const focusFirst = (found: Errors) => {
    const first = FIELD_ORDER.find((field) => found[field]);
    if (first) formRef.current?.querySelector<HTMLElement>(`#${FIELD_ID[first]}`)?.focus();
  };

  const toggleCategory = (slug: string) =>
    setPicked((current) => (current.includes(slug) ? current.filter((s) => s !== slug) : [...current, slug]));

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirst(found);
      return;
    }

    setSubmitting(true);
    const result = await submitApplication({
      storeName: values.storeName.trim(),
      storeDescription: values.storeDescription.trim(),
      phone: values.phone.trim(),
      portfolioUrl: values.portfolioUrl.trim() || null,
      categories: picked,
    });
    setSubmitting(false);

    if (result.ok) {
      toast.success("Application submitted. We'll review it soon.");
      onSubmitted(result.data);
      return;
    }

    // Show the API's field errors next to their fields.
    const serverErrors: Errors = {};
    for (const issue of result.details) {
      if ((FIELD_ORDER as string[]).includes(issue.field)) serverErrors[issue.field as Field] = issue.message;
    }
    if (Object.keys(serverErrors).length > 0) {
      setErrors(serverErrors);
      focusFirst(serverErrors);
    }
    toast.error(result.message);
  }

  const descriptionLength = values.storeDescription.trim().length;

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5">
      <FormField id={FIELD_ID.storeName} label="Store name" error={errors.storeName} hint="This is how buyers will see you.">
        {(props) => (
          <Input
            {...props}
            value={values.storeName}
            onChange={set("storeName")}
            maxLength={60}
            autoComplete="organization"
            placeholder="e.g. Pixel Forge Studio"
            className={authInputClass}
          />
        )}
      </FormField>

      <FormField
        id={FIELD_ID.storeDescription}
        label="Store description"
        error={errors.storeDescription}
        hint={
          <span className="flex justify-between gap-4">
            <span>What do you make, and who is it for?</span>
            <span className={cn("tabular-nums", descriptionLength > 0 && descriptionLength < DESCRIPTION_MIN && "text-warning")}>
              {descriptionLength}/{DESCRIPTION_MAX}
            </span>
          </span>
        }
      >
        {(props) => (
          <Textarea
            {...props}
            value={values.storeDescription}
            onChange={set("storeDescription")}
            maxLength={DESCRIPTION_MAX}
            rows={5}
            placeholder="I design clean, accessible UI kits and dashboard templates for SaaS teams…"
            className="min-h-32 rounded-lg px-3.5 py-3 text-base md:text-sm"
          />
        )}
      </FormField>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id={FIELD_ID.phone} label="Contact phone" error={errors.phone}>
          {(props) => (
            <Input
              {...props}
              type="tel"
              value={values.phone}
              onChange={set("phone")}
              autoComplete="tel"
              placeholder="+8801712345678"
              className={authInputClass}
            />
          )}
        </FormField>

        <FormField id={FIELD_ID.portfolioUrl} label="Portfolio link (optional)" error={errors.portfolioUrl}>
          {(props) => (
            <Input
              {...props}
              type="url"
              value={values.portfolioUrl}
              onChange={set("portfolioUrl")}
              autoComplete="url"
              placeholder="https://dribbble.com/you"
              className={authInputClass}
            />
          )}
        </FormField>
      </div>

      {categories.length > 0 && (
        <fieldset className="space-y-2.5">
          <legend className="text-sm font-medium">What will you sell? (optional)</legend>
          <div id={FIELD_ID.categories} className="flex flex-wrap gap-2">
            {categories.map((category) => {
              const on = picked.includes(category.slug);
              return (
                <button
                  key={category.slug}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleCategory(category.slug)}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/50 hover:bg-accent"
                  )}
                >
                  {on && <Check className="size-3.5" aria-hidden />}
                  {category.name}
                </button>
              );
            })}
          </div>
          {errors.categories && <p className="text-sm text-destructive">{errors.categories}</p>}
        </fieldset>
      )}

      <Button type="submit" size="lg" disabled={submitting} className="h-11 w-full text-base">
        {submitting ? (
          <>
            <Loader2 className="animate-spin" aria-hidden /> Submitting…
          </>
        ) : previous ? (
          "Submit new application"
        ) : (
          "Submit application"
        )}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        An admin reviews every application. You can keep buying while you wait.
      </p>
    </form>
  );
}
