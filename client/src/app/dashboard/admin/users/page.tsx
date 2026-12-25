import type { Metadata } from "next";
import { UsersView } from "@/components/admin/users-view";
import { USER_ROLES, type UsersQuery } from "@/lib/admin-api";

export const metadata: Metadata = { title: "User Management" };

/** ?search=&role=&status=&page= — cleaned so a bad link still shows something sensible. */
function parse(raw: Record<string, string | string[] | undefined>): UsersQuery {
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const search = one(raw.search)?.trim().slice(0, 100) || undefined;
  const role = USER_ROLES.find((r) => r === one(raw.role));
  const status = one(raw.status) === "blocked" ? "blocked" : one(raw.status) === "active" ? "active" : undefined;
  const page = Number(one(raw.page));
  return { search, role, status, page: Number.isInteger(page) && page > 0 && page <= 10_000 ? page : 1 };
}

export default async function AdminUsersPage({ searchParams }: PageProps<"/dashboard/admin/users">) {
  const query = parse(await searchParams);
  return <UsersView key={JSON.stringify(query)} query={query} />;
}
