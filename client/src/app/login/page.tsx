import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { safeNext } from "@/lib/validation";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to PixelMart to buy, download and sell digital products.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, error } = await searchParams;
  const nextPath = typeof next === "string" ? safeNext(next, "") || null : null;

  return (
    <AuthShell
      title="Welcome back"
      description="Log in to see your purchases, downloads and dashboard."
      aside={{
        heading: "Pick up where you left off.",
        points: [
          "Your purchased files are waiting in your library",
          "Sellers can check sales and earnings in their dashboard",
          "Your cart is saved to your account",
        ],
      }}
    >
      <LoginForm next={nextPath} error={typeof error === "string" ? error : null} />
    </AuthShell>
  );
}
