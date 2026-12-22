"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authInputClass, FormField } from "@/components/auth/form-field";
import { GoogleButton, googleEnabled } from "@/components/auth/google-button";
import { PasswordField } from "@/components/auth/password-field";
import { PhotoField } from "@/components/auth/photo-field";
import { authClient } from "@/lib/auth-client";
import { validateEmail, validateName, validatePassword, validatePhotoUrl } from "@/lib/validation";

type Field = "name" | "email" | "photo" | "password";
type Errors = Partial<Record<Field, string | null>>;

const FIELD_ORDER: Field[] = ["name", "email", "photo", "password"];
const FOCUS_TARGET: Record<Field, string> = { name: "name", email: "email", photo: "photo-url", password: "password" };

/**
 * Email/password registration with Better Auth (`authClient.signUp.email`).
 * The server gives every new account the buyer role and signs it in straight away.
 */
export function RegisterForm({ next }: { next: string }) {
  const router = useRouter();
  const { data: session } = authClient.useSession();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [photo, setPhoto] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const finished = useRef(false);

  // Already signed in (e.g. opened /register in a second tab): go where they were heading.
  useEffect(() => {
    if (session && !finished.current) router.replace(next);
  }, [session, next, router]);

  const validators: Record<Field, () => string | null> = {
    name: () => validateName(name),
    email: () => validateEmail(email),
    photo: () => validatePhotoUrl(photo),
    password: () => validatePassword(password),
  };

  /** After the first submit, errors update while typing. */
  function revalidate(field: Field, run = submitted) {
    if (run) setErrors((prev) => ({ ...prev, [field]: validators[field]() }));
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);

    const found: Errors = Object.fromEntries(FIELD_ORDER.map((field) => [field, validators[field]()]));
    setErrors(found);
    const firstInvalid = FIELD_ORDER.find((field) => found[field]);
    if (firstInvalid) {
      // The photo field shows either the link input or the file picker.
      (document.getElementById(FOCUS_TARGET[firstInvalid]) ?? document.getElementById("photo-file"))?.focus();
      toast.error("Please fix the highlighted fields.");
      return;
    }

    setSubmitting(true);
    const { error } = await authClient.signUp.email({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      image: photo.trim(),
    });
    setSubmitting(false);

    if (error) {
      const exists = error.status === 422 || /exist/i.test(error.code ?? "") || /exist/i.test(error.message ?? "");
      if (exists) {
        setErrors((prev) => ({ ...prev, email: "An account with this email already exists. Log in instead." }));
        document.getElementById("email")?.focus();
        toast.error("This email is already registered.");
      } else {
        toast.error(error.message || "We couldn't create your account. Please try again.");
      }
      return;
    }

    finished.current = true;
    toast.success(`Welcome to PixelMart, ${name.trim().split(" ")[0]}!`, {
      description: "Your account is ready and you're signed in.",
    });
    router.replace(next);
    router.refresh();
  }

  const loginHref = next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`;

  return (
    <div className="space-y-6">
      {googleEnabled && (
        <>
          <GoogleButton next={next} label="Sign up with Google" />
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or with email
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      )}

      <form noValidate onSubmit={onSubmit} className="space-y-5" aria-label="Create your account">
        <FormField id="name" label="Full name" error={errors.name}>
          {(field) => (
            <Input
              {...field}
              autoComplete="name"
              placeholder="Rahim Uddin"
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
              onBlur={() => revalidate("name")}
              className={authInputClass}
            />
          )}
        </FormField>

        <FormField id="email" label="Email" error={errors.email}>
          {(field) => (
            <Input
              {...field}
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              onBlur={() => revalidate("email")}
              className={authInputClass}
            />
          )}
        </FormField>

        <PhotoField
          value={photo}
          onChange={(url) => {
            setPhoto(url);
            if (submitted) setErrors((prev) => ({ ...prev, photo: validatePhotoUrl(url) }));
          }}
          error={errors.photo}
          onUploadingChange={setUploading}
        />

        <PasswordField
          id="password"
          value={password}
          onChange={(value) => {
            setPassword(value);
            if (submitted) setErrors((prev) => ({ ...prev, password: validatePassword(value) }));
          }}
          error={errors.password}
          autoComplete="new-password"
          showChecklist
        />

        <Button type="submit" size="lg" className="h-11 w-full text-sm" disabled={submitting || uploading}>
          {submitting && <Loader2 className="animate-spin" aria-hidden />}
          {submitting ? "Creating your account…" : "Create account"}
        </Button>

        <p className="text-xs leading-relaxed text-muted-foreground">
          By creating an account you agree to our{" "}
          <Link href="/terms" className="underline underline-offset-2 hover:text-foreground">
            Terms &amp; Conditions
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">
            Privacy Policy
          </Link>
          .
        </p>
      </form>

      <p className="border-t pt-6 text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href={loginHref} className="font-medium text-primary underline-offset-4 hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
