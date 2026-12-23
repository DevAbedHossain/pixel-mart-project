"use client";

import { useRef, useState } from "react";
import { Loader2, Lock, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, authInputClass } from "@/components/auth/form-field";
import { PhotoField } from "@/components/auth/photo-field";
import { authClient, type SessionUser } from "@/lib/auth-client";
import { validateName, validatePhotoUrl } from "@/lib/validation";
import { cn } from "@/lib/utils";

const BIO_MAX = 500;
/** Same rule as the API (identity/auth.ts). */
const PHONE = /^\+?[0-9\s-]{6,20}$/;

export interface ProfileValues {
  name: string;
  image: string;
  phone: string;
  bio: string;
}

type Field = keyof ProfileValues;
type Errors = Partial<Record<Field, string | null>>;

const FIELD_ORDER: Field[] = ["image", "name", "phone", "bio"];
const FIELD_ID: Record<Field, string> = { name: "profile-name", image: "profile-photo", phone: "profile-phone", bio: "profile-bio" };

export const valuesOf = (user: SessionUser): ProfileValues => ({
  name: user.name ?? "",
  image: user.image ?? "",
  phone: user.phone ?? "",
  bio: user.bio ?? "",
});

function validate(values: ProfileValues): Errors {
  const errors: Errors = {};
  errors.name = validateName(values.name);
  errors.image = validatePhotoUrl(values.image);
  const phone = values.phone.trim();
  if (phone && !PHONE.test(phone)) errors.phone = "Enter a valid phone number, e.g. +8801712345678.";
  if (values.bio.trim().length > BIO_MAX) errors.bio = `Keep your bio under ${BIO_MAX} characters.`;
  return Object.fromEntries(Object.entries(errors).filter(([, value]) => value)) as Errors;
}

/**
 * Name, photo, phone and bio. Email, role and account status are shown
 * elsewhere and can't be changed here (the API refuses them too).
 */
export function ProfileForm({
  user,
  values,
  onChange,
}: {
  user: SessionUser;
  values: ProfileValues;
  onChange: (values: ProfileValues) => void;
}) {
  const [saved, setSaved] = useState<ProfileValues>(() => valuesOf(user));
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const trimmed = (v: ProfileValues): ProfileValues => ({ name: v.name.trim(), image: v.image.trim(), phone: v.phone.trim(), bio: v.bio.trim() });
  const dirty = JSON.stringify(trimmed(values)) !== JSON.stringify(trimmed(saved));

  const set = (field: Field) => (value: string) => {
    onChange({ ...values, [field]: value });
    if (errors[field]) setErrors((current) => ({ ...current, [field]: null }));
  };

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const found = validate(values);
    setErrors(found);
    const first = FIELD_ORDER.find((field) => found[field]);
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`#${FIELD_ID[first]}`)?.focus();
      return;
    }

    setSaving(true);
    const next = trimmed(values);
    const { error } = await authClient.updateUser({ name: next.name, image: next.image, phone: next.phone, bio: next.bio });
    setSaving(false);

    if (error) {
      toast.error(error.message ?? "Couldn't save your profile. Please try again.");
      return;
    }
    setSaved(next);
    onChange(next);
    toast.success("Profile saved.");
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5">
      <div id={FIELD_ID.image} tabIndex={-1} className="outline-none">
        <PhotoField value={values.image} onChange={set("image")} error={errors.image} onUploadingChange={setUploading} />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id={FIELD_ID.name} label="Full name" error={errors.name}>
          {(props) => (
            <Input
              {...props}
              value={values.name}
              onChange={(e) => set("name")(e.target.value)}
              maxLength={80}
              autoComplete="name"
              className={authInputClass}
            />
          )}
        </FormField>

        <FormField id="profile-email" label="Email" hint="Your login email can't be changed.">
          {(props) => (
            <div className="relative">
              <Input {...props} value={user.email} readOnly className={cn(authInputClass, "bg-muted pr-10 text-muted-foreground")} />
              <Lock className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            </div>
          )}
        </FormField>

        <FormField id={FIELD_ID.phone} label="Phone (optional)" error={errors.phone}>
          {(props) => (
            <Input
              {...props}
              type="tel"
              inputMode="tel"
              value={values.phone}
              onChange={(e) => set("phone")(e.target.value)}
              maxLength={20}
              autoComplete="tel"
              placeholder="+8801712345678"
              className={authInputClass}
            />
          )}
        </FormField>
      </div>

      <FormField
        id={FIELD_ID.bio}
        label="Bio (optional)"
        error={errors.bio}
        hint={
          <span className="flex justify-between gap-4">
            <span>A line or two about you.</span>
            <span className="tabular-nums">
              {values.bio.trim().length}/{BIO_MAX}
            </span>
          </span>
        }
      >
        {(props) => (
          <Textarea
            {...props}
            value={values.bio}
            onChange={(e) => set("bio")(e.target.value)}
            maxLength={BIO_MAX}
            rows={4}
            placeholder="e.g. Frontend developer who loves clean UI kits."
            className="min-h-28 rounded-lg px-3.5 py-3 text-base md:text-sm"
          />
        )}
      </FormField>

      <div className="flex flex-wrap items-center gap-2 border-t pt-5">
        <Button type="submit" className="h-10 px-5" disabled={!dirty || saving || uploading}>
          {saving && <Loader2 className="animate-spin" aria-hidden />} Save changes
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="h-10"
          disabled={!dirty || saving}
          onClick={() => {
            onChange(saved);
            setErrors({});
          }}
        >
          <RotateCcw aria-hidden /> Discard
        </Button>
        {!dirty && <span className="text-sm text-muted-foreground">All changes saved</span>}
      </div>
    </form>
  );
}
