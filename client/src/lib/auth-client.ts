import { createAuthClient } from "better-auth/react";
import { API_URL } from "./api";

/** Better Auth client. Sessions live on the Express API; cookies are sent with every request. */
export const authClient = createAuthClient({
  baseURL: API_URL,
  fetchOptions: { credentials: "include" },
});

export type Role = "buyer" | "seller" | "admin";

/** The user fields the backend adds on top of Better Auth's defaults. */
export interface SessionUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  role?: Role;
}

export const dashboardPath = (role: Role | undefined) => `/dashboard/${role ?? "buyer"}`;
