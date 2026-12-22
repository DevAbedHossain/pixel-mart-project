/** Form rules. They match the backend (api/src/modules/identity/auth.ts) so errors show before a request is sent. */

export const PASSWORD_CHECKS = [
  { id: "length", label: "At least 6 characters", test: (value: string) => value.length >= 6 },
  { id: "upper", label: "One uppercase letter", test: (value: string) => /[A-Z]/.test(value) },
  { id: "lower", label: "One lowercase letter", test: (value: string) => /[a-z]/.test(value) },
] as const;

export function validatePassword(value: string): string | null {
  if (!value) return "Enter a password.";
  if (value.length > 128) return "Password must be at most 128 characters.";
  return PASSWORD_CHECKS.every((check) => check.test(value))
    ? null
    : "Password needs at least 6 characters, one uppercase and one lowercase letter.";
}

export function validateName(value: string): string | null {
  const name = value.trim();
  if (!name) return "Enter your name.";
  if (name.length < 2 || name.length > 80) return "Name must be 2–80 characters.";
  return null;
}

export function validateEmail(value: string): string | null {
  const email = value.trim();
  if (!email) return "Enter your email address.";
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? null : "Enter a valid email address, like name@example.com.";
}

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function validatePhotoUrl(value: string): string | null {
  if (!value.trim()) return "Add a profile photo: upload one or paste an image link.";
  return isHttpUrl(value.trim()) ? null : "The photo link must start with http:// or https://.";
}

/** Only same-site paths are allowed as a redirect target after sign-in (no open redirects). */
export function safeNext(next: string | null | undefined, fallback = "/"): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}
