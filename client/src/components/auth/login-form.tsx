"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authInputClass, FormField } from "@/components/auth/form-field";
import { GoogleButton, googleEnabled } from "@/components/auth/google-button";
import { PasswordField } from "@/components/auth/password-field";
import { authClient, dashboardPath, type Role, type SessionUser } from "@/lib/auth-client";
import { validateEmail } from "@/lib/validation";

/** Demo accounts from `npm run seed:demo`. Hidden when NEXT_PUBLIC_SHOW_DEMO_LOGINS=false. */
const showDemoLogins = process.env.NEXT_PUBLIC_SHOW_DEMO_LOGINS !== "false";
const DEMO_LOGINS: { role: Role; email: string; password: string }[] = [
  { role: "admin", email: "admin@pixelmart.test", password: "Admin123" },
  { role: "seller", email: "nusrat@pixelmart.test", password: "Seller123" },
  { role: "buyer", email: "rahim@pixelmart.test", password: "Buyer123" },
];

type Errors = { email?: string | null; password?: string | null };

/**
 * Email/password login with Better Auth (`authClient.signIn.email`).
 * Goes to `next` when the user came from a protected page, otherwise to their role's dashboard.
 */
export function LoginForm({ next, error: initialError }: { next: string | null; error: string | null }) {
  const router = useRouter();
  const { data: session } = authClient.useSession();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(
    initialError === "google" ? "Google sign-in didn't finish. Please try again or use your email." : null
  );
  const [submitting, setSubmitting] = useState(false);
  const finished = useRef(false);

  const destination = (role: Role | undefined) => next ?? dashboardPath(role);

  // Already signed in (e.g. reloaded /login): send them on.
  useEffect(() => {
    if (session && !finished.current) router.replace(destination((session.user as SessionUser).role));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  function validate(): Errors {
    return {
      email: validateEmail(email),
      password: password ? null : "Enter your password.",
    };
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const found = validate();
    setErrors(found);
    if (found.email || found.password) {
      document.getElementById(found.email ? "email" : "password")?.focus();
      toast.error("Please fix the highlighted fields.");
      return;
    }

    setSubmitting(true);
    const { data, error } = await authClient.signIn.email({ email: email.trim().toLowerCase(), password, rememberMe });

    if (error) {
      setSubmitting(false);
      const message =
        error.status === 401
          ? "Email or password is incorrect."
          : error.status === 403
            ? error.message || "Your account is blocked. Contact support."
            : error.status === 429
              ? "Too many attempts. Please wait a few minutes and try again."
              : error.message || "We couldn't log you in. Please try again.";
      setFormError(message);
      toast.error(message);
      document.getElementById("password")?.focus();
      return;
    }

    finished.current = true;
    const user = data?.user as SessionUser | undefined;
    toast.success(`Welcome back${user?.name ? `, ${user.name.split(" ")[0]}` : ""}!`);
    router.replace(destination(user?.role));
    router.refresh();
  }

  function fillDemo(demo: (typeof DEMO_LOGINS)[number]) {
    setEmail(demo.email);
    setPassword(demo.password);
    setErrors({});
    setFormError(null);
    document.getElementById("password")?.focus();
  }

  const registerHref = next ? `/register?next=${encodeURIComponent(next)}` : "/register";

  return (
    <div className="space-y-6">
      {googleEnabled && (
        <>
          <GoogleButton next={next ?? "/dashboard/buyer"} />
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or with email
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      )}

      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {formError}
        </div>
      )}

      <form noValidate onSubmit={onSubmit} className="space-y-5" aria-label="Log in">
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
              className={authInputClass}
            />
          )}
        </FormField>

        <PasswordField
          id="password"
          value={password}
          onChange={setPassword}
          error={errors.password}
          autoComplete="current-password"
        />

        <label className="flex w-fit cursor-pointer items-center gap-2.5 text-sm">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(event) => setRememberMe(event.target.checked)}
            className="size-4 rounded border-input accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          />
          Keep me signed in
        </label>

        <Button type="submit" size="lg" className="h-11 w-full text-sm" disabled={submitting}>
          {submitting && <Loader2 className="animate-spin" aria-hidden />}
          {submitting ? "Logging in…" : "Log in"}
        </Button>
      </form>

      {showDemoLogins && (
        <div className="rounded-xl border border-dashed p-4">
          <p className="text-sm font-medium">Try a demo account</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Fills in the email and password for you.</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {DEMO_LOGINS.map((demo) => (
              <Button
                key={demo.role}
                type="button"
                variant="outline"
                size="lg"
                className="h-10 capitalize"
                onClick={() => fillDemo(demo)}
              >
                {demo.role}
              </Button>
            ))}
          </div>
        </div>
      )}

      <p className="border-t pt-6 text-sm text-muted-foreground">
        New to PixelMart?{" "}
        <Link href={registerHref} className="font-medium text-primary underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
