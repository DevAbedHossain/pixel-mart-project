"use client";

import { useState } from "react";
import { Check, Circle, Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { authInputClass, FormField } from "@/components/auth/form-field";
import { PASSWORD_CHECKS } from "@/lib/validation";
import { cn } from "@/lib/utils";

/** Password input with show/hide and, when `showChecklist`, the live strength checklist. */
export function PasswordField({
  id,
  label = "Password",
  value,
  onChange,
  onBlur,
  error,
  autoComplete,
  showChecklist = false,
}: {
  id: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string | null;
  autoComplete: "new-password" | "current-password";
  showChecklist?: boolean;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <FormField id={id} label={label} error={error}>
      {(field) => (
        <>
          <div className="relative">
            <Input
              {...field}
              type={visible ? "text" : "password"}
              value={value}
              onChange={(event) => onChange(event.target.value)}
              onBlur={onBlur}
              autoComplete={autoComplete}
              maxLength={128}
              className={cn(authInputClass, "pr-11")}
            />
            <button
              type="button"
              onClick={() => setVisible((v) => !v)}
              aria-label={visible ? "Hide password" : "Show password"}
              aria-pressed={visible}
              className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          </div>

          {showChecklist && (
            <ul aria-label="Password requirements" className="grid gap-1.5 pt-1 sm:grid-cols-3">
              {PASSWORD_CHECKS.map((check) => {
                const met = check.test(value);
                return (
                  <li
                    key={check.id}
                    className={cn("flex items-center gap-1.5 text-xs", met ? "text-success" : "text-muted-foreground")}
                  >
                    {met ? <Check className="size-3.5" aria-hidden /> : <Circle className="size-3" aria-hidden />}
                    {check.label}
                    <span className="sr-only">{met ? "(done)" : "(not yet)"}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </FormField>
  );
}
