import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { toNodeHandler } from "better-auth/node";
import { client, db } from "../../config/db.ts";
import { env } from "../../config/env.ts";

/**
 * Better Auth instance (M1 Auth, FR-01, FR-P01).
 *
 * - Email/password sign-up and sign-in; session in an httpOnly cookie (ADR-03).
 * - `role` is server-owned: `input: false` rejects a client-supplied role
 *   (S-12) and every self-registration starts as `buyer` (AUTHENTICATION_FLOW.md).
 *   A buyer becomes `seller` only through onboarding (BR-03, D-03).
 * - Better Auth stores its data in 4 collections: user, session, account,
 *   verification. They count toward the six-collection limit (C-03, D-09).
 */
export const auth = betterAuth({
    appName: "PixelMart",
    secret: env.better_auth_secret,
    baseURL: env.better_auth_url,
    trustedOrigins: [env.client_origin],
    database: mongodbAdapter(db, { client }),
    emailAndPassword: {
        enabled: true,
        minPasswordLength: 8,
        maxPasswordLength: 72,
    },
    user: {
        additionalFields: {
            role: {
                type: "string",
                required: true,
                defaultValue: "buyer",
                input: false,
                returned: true,
            },
        },
    },
    advanced: {
        // Secure (HTTPS-only) cookies in production (ADR-03).
        useSecureCookies: process.env.NODE_ENV === "production",
    },
    // Built-in rate limiter; stricter on sign-in/sign-up (S-08).
    rateLimit: {
        enabled: true,
        window: 15 * 60,
        max: 100,
        customRules: {
            "/sign-in/email": { window: 15 * 60, max: 10 },
            "/sign-up/email": { window: 15 * 60, max: 10 },
        },
    },
});

/** Express handler for the delegated `/api/auth/*` endpoints. */
export const authHandler = toNodeHandler(auth);
