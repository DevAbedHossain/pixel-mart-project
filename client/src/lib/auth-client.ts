import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";
import { API_URL } from "./api";

/** Better Auth client. Sessions live on the Express API; cookies are sent with every request. */
export const authClient = createAuthClient({
  baseURL: API_URL,
  fetchOptions: { credentials: "include" },
  // Mirrors the API's user.additionalFields. role/status are read-only (input: false).
  plugins: [
    inferAdditionalFields({
      user: {
        role: { type: "string", required: true, input: false },
        status: { type: "string", required: true, input: false },
        phone: { type: "string", required: false, input: true },
        bio: { type: "string", required: false, input: true },
      },
    }),
  ],
});

export type Role = "buyer" | "seller" | "admin";

/** The user fields the backend adds on top of Better Auth's defaults. */
export interface SessionUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  role?: Role;
  status?: "active" | "blocked";
  phone?: string | null;
  bio?: string | null;
  createdAt?: string | Date;
}

export const dashboardPath = (role: Role | undefined) => `/dashboard/${role ?? "buyer"}`;
