import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { safeNext } from "@/lib/validation";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Join PixelMart to buy UI kits, templates, source code, graphics and e-books from independent creators.",
};

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const { next } = await searchParams;

  return (
    <AuthShell
      title="Create your account"
      description="Join PixelMart to buy digital products from independent creators."
      aside={{
        heading: "Everything you buy stays in your library.",
        points: [
          "Pay securely in US dollars through SSLCommerz",
          "Download your files right after checkout",
          "Want to sell? Apply from your account once you've signed up",
        ],
      }}
    >
      <RegisterForm next={safeNext(typeof next === "string" ? next : undefined)} />
    </AuthShell>
  );
}
