"use client";

import Link from "next/link";
import { useState } from "react";
import { BadgeCheck, CalendarDays, Mail, ShieldCheck, UserRound } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminActivityStats, AdminRecentAndTeam, WaitingCard, useAdminRecord, type AdminRecordState } from "@/components/profile/admin-record";
import { PasswordCard } from "@/components/profile/password-card";
import { ProfileForm, valuesOf, type ProfileValues } from "@/components/profile/profile-form";
import { SellerListings, SellerPreview, useSellerPublic } from "@/components/profile/seller-public";
import { authClient, type SessionUser } from "@/lib/auth-client";
import { formatDate, initials } from "@/lib/format";
import { isHttpUrl } from "@/lib/validation";

const ROLE_LABEL = { buyer: "Buyer", seller: "Seller", admin: "Admin" } as const;

/** My Profile for every role: /dashboard/buyer/profile, /dashboard/seller/profile and /dashboard/admin/profile. */
export function ProfileView() {
  const { data: session } = authClient.useSession();
  const user = session?.user as SessionUser | undefined;

  if (!user) return <ProfileSkeleton />;
  if (user.role === "admin") return <AdminProfile key={user.id} user={user} />;
  return <ProfileLayout key={user.id} user={user} />;
}

/** Admins get their moderation record around the same form. */
function AdminProfile({ user }: { user: SessionUser }) {
  const { load, retry } = useAdminRecord();
  return (
    <div className="space-y-8">
      <AdminActivityStats load={load} retry={retry} />
      <ProfileLayout user={user} admin={load} />
      <AdminRecentAndTeam load={load} />
    </div>
  );
}

function ProfileLayout({ user, admin }: { user: SessionUser; admin?: AdminRecordState }) {
  // Lives here so the account card and public preview show unsaved changes.
  const [values, setValues] = useState<ProfileValues>(() => valuesOf(user));
  const role = user.role ?? "buyer";

  const main = (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
      <div className="space-y-6">
        <section aria-labelledby="details-heading" className="rounded-2xl border bg-card p-5 sm:p-6">
          <h2 id="details-heading" className="flex items-center gap-2 font-sans text-lg font-semibold tracking-normal">
            <UserRound className="size-5 text-primary" aria-hidden /> Profile details
          </h2>
          <p className="mt-1 mb-5 text-sm text-muted-foreground">
            {role === "seller"
              ? "Shown on your public seller page and product listings. Your phone stays private to PixelMart."
              : role === "admin"
                ? "Seen by the PixelMart team. Your phone stays private."
                : "Shown next to your reviews."}
          </p>
          <ProfileForm user={user} values={values} onChange={setValues} />
        </section>
        <PasswordCard />
      </div>

      <div className="order-first space-y-6 lg:sticky lg:top-24 lg:order-none">
        <AccountCard user={user} values={values} compact={role === "seller"} />
        {role === "buyer" && <SellCard />}
        {admin && <WaitingCard load={admin} />}
      </div>
    </div>
  );

  return role === "seller" ? <SellerLayout sellerId={user.id} values={values} main={main} /> : main;
}

function SellerLayout({ sellerId, values, main }: { sellerId: string; values: ProfileValues; main: React.ReactNode }) {
  const data = useSellerPublic(sellerId);
  return (
    <div className="space-y-8">
      <SellerPreview sellerId={sellerId} values={values} data={data} />
      {main}
      <SellerListings data={data} />
    </div>
  );
}

/* ---------- Side cards ---------- */

/** `compact` drops the photo, name and bio when the seller's public preview already shows them. */
function AccountCard({ user, values, compact = false }: { user: SessionUser; values: ProfileValues; compact?: boolean }) {
  const role = user.role ?? "buyer";
  const active = user.status !== "blocked";
  const photo = isHttpUrl(values.image.trim()) ? values.image.trim() : undefined;
  const name = values.name.trim() || user.name;

  return (
    <section aria-labelledby="account-heading" className="rounded-2xl border bg-card p-5 sm:p-6">
      <h2
        id="account-heading"
        className={compact ? "flex items-center gap-2 font-sans text-lg font-semibold tracking-normal" : "sr-only"}
      >
        {compact && <ShieldCheck className="size-5 text-primary" aria-hidden />} Account
      </h2>
      <div className={compact ? "hidden" : "flex flex-col items-center text-center"}>
        <Avatar className="size-20 ring-4 ring-accent">
          <AvatarImage src={photo} alt="" className="object-cover" />
          <AvatarFallback className="text-lg">{initials(name)}</AvatarFallback>
        </Avatar>
        <p className="mt-3 font-heading text-xl font-semibold">{name}</p>
        {values.bio.trim() && <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{values.bio.trim()}</p>}
      </div>

      <dl className={compact ? "mt-4 space-y-3 text-sm" : "mt-5 space-y-3 border-t pt-5 text-sm"}>
        <Info icon={Mail} label="Email" value={user.email} />
        <Info icon={BadgeCheck} label="Role" value={ROLE_LABEL[role]} />
        <div className="flex items-center gap-3">
          <ShieldCheck className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <dt className="text-muted-foreground">Status</dt>
          <dd className="ml-auto">
            <span
              className={
                active
                  ? "rounded-full bg-success/12 px-2.5 py-0.5 text-xs font-medium text-success"
                  : "rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-medium text-destructive"
              }
            >
              {active ? "Active" : "Blocked"}
            </span>
          </dd>
        </div>
        {user.createdAt && <Info icon={CalendarDays} label="Member since" value={formatDate(String(user.createdAt))} />}
      </dl>
      <p className="mt-4 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
        Your role and account status are managed by PixelMart and can&apos;t be changed here.
      </p>
    </section>
  );
}

function Info({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3">
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="ml-auto min-w-0 truncate font-medium" title={value}>
        {value}
      </dd>
    </div>
  );
}

function SellCard() {
  return (
    <section aria-labelledby="sell-heading" className="rounded-2xl border bg-accent/40 p-5 sm:p-6">
      <h2 id="sell-heading" className="font-sans text-lg font-semibold tracking-normal">
        Want to sell your work?
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">Apply to become a seller and keep 90% of every sale.</p>
      <Button asChild className="mt-4">
        <Link href="/become-seller">Become a seller</Link>
      </Button>
    </section>
  );
}

function ProfileSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]" aria-busy="true" aria-label="Loading profile">
      <Skeleton className="h-[36rem] rounded-2xl" />
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  );
}
