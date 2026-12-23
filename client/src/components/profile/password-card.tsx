"use client";

import { useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/auth/password-field";
import { authClient } from "@/lib/auth-client";
import { validatePassword } from "@/lib/validation";

type Errors = { current?: string | null; next?: string | null; confirm?: string | null };

/** Change password. Other devices are signed out afterwards. */
export function PasswordCard() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const found: Errors = {};
    if (!current) found.current = "Enter your current password.";
    found.next = validatePassword(next);
    if (!found.next && next === current) found.next = "Choose a password different from your current one.";
    if (!confirm) found.confirm = "Type the new password again.";
    else if (confirm !== next) found.confirm = "The passwords don't match.";
    setErrors(found);
    const first = (["current", "next", "confirm"] as const).find((key) => found[key]);
    if (first) {
      document.getElementById(`password-${first}`)?.focus();
      return;
    }

    setSaving(true);
    const { error } = await authClient.changePassword({ currentPassword: current, newPassword: next, revokeOtherSessions: true });
    setSaving(false);

    if (error) {
      const wrong = /invalid password|incorrect/i.test(error.message ?? "");
      if (wrong) {
        setErrors({ current: "That isn't your current password." });
        document.getElementById("password-current")?.focus();
      }
      toast.error(
        wrong
          ? "Current password is wrong."
          : /credential account not found/i.test(error.message ?? "")
            ? "Your account uses Google sign-in, so it has no password to change."
            : (error.message ?? "Couldn't change your password.")
      );
      return;
    }

    setCurrent("");
    setNext("");
    setConfirm("");
    toast.success("Password changed. Other devices were signed out.");
  }

  return (
    <section aria-labelledby="password-heading" className="rounded-2xl border bg-card p-5 sm:p-6">
      <h2 id="password-heading" className="flex items-center gap-2 font-sans text-lg font-semibold tracking-normal">
        <KeyRound className="size-5 text-primary" aria-hidden /> Change password
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">You&apos;ll stay signed in here; other devices are signed out.</p>

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
        <PasswordField
          id="password-current"
          label="Current password"
          value={current}
          onChange={(value) => {
            setCurrent(value);
            if (errors.current) setErrors((e) => ({ ...e, current: null }));
          }}
          error={errors.current}
          autoComplete="current-password"
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <PasswordField
            id="password-next"
            label="New password"
            value={next}
            onChange={(value) => {
              setNext(value);
              if (errors.next) setErrors((e) => ({ ...e, next: null }));
            }}
            error={errors.next}
            autoComplete="new-password"
          />
          <PasswordField
            id="password-confirm"
            label="Confirm new password"
            value={confirm}
            onChange={(value) => {
              setConfirm(value);
              if (errors.confirm) setErrors((e) => ({ ...e, confirm: null }));
            }}
            error={errors.confirm}
            autoComplete="new-password"
          />
        </div>
        <p className="text-xs text-muted-foreground">At least 6 characters, with one uppercase and one lowercase letter.</p>
        <Button type="submit" variant="outline" className="h-10 px-5" disabled={saving}>
          {saving && <Loader2 className="animate-spin" aria-hidden />} Update password
        </Button>
      </form>
    </section>
  );
}
