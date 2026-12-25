import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { toNodeHandler } from "better-auth/node";
import { bearer } from "better-auth/plugins";
import { ObjectId } from "mongodb";
import { client, db } from "../../config/db.ts";
import { env } from "../../config/env.ts";
import { productCollection } from "../catalog/catalog.model.ts";
import { reviewCollection } from "../review/review.model.ts";

/**
 * Better Auth instance (brief: Authentication System, RBAC).
 *
 * - Email/password + Google sign-in; the session lives in an httpOnly cookie.
 *   The `bearer` plugin also accepts `Authorization: Bearer <session token>`
 *   for server-to-server calls (e.g. Next.js server components).
 * - `role` and `status` are server-owned (`input: false`): a client can never
 *   set them through sign-up, profile update or a crafted request. Every new
 *   account — email or Google — starts as an active `buyer`.
 * - Better Auth keeps its own `session`, `account` and `verification`
 *   collections; `user` is PixelMart's users collection (six-collection design).
 */

/** At least one uppercase, one lowercase, minimum 6 characters (brief). */
const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z]).{6,128}$/;
const PASSWORD_MESSAGE =
    "Password must be at least 6 characters and include an uppercase and a lowercase letter.";

const HTTP_URL = /^https?:\/\/\S+$/i;
const PHONE = /^\+?[0-9\s-]{6,20}$/;

function badRequest(message: string): never {
    throw new APIError("BAD_REQUEST", { message });
}

/** Optional text field: absent is fine; present must be a string within limits. */
function checkOptionalText(value: unknown, field: string, max: number): void {
    if (value === undefined || value === null || value === "") return;
    if (typeof value !== "string" || value.length > max) badRequest(`${field} must be at most ${max} characters.`);
}

const googleConfigured = Boolean(env.google_client_id && env.google_client_secret);

export const auth = betterAuth({
    appName: "PixelMart",
    secret: env.better_auth_secret,
    baseURL: env.better_auth_url,
    trustedOrigins: [env.client_origin],
    database: mongodbAdapter(db, { client }),

    emailAndPassword: {
        enabled: true,
        minPasswordLength: 6,
        maxPasswordLength: 128,
        // No email verification or password reset (brief: inconveniences the examiner).
        requireEmailVerification: false,
    },

    socialProviders: googleConfigured
        ? { google: { clientId: env.google_client_id, clientSecret: env.google_client_secret } }
        : {},

    user: {
        additionalFields: {
            role: { type: "string", required: true, defaultValue: "buyer", input: false },
            status: { type: "string", required: true, defaultValue: "active", input: false },
            phone: { type: "string", required: false, input: true },
            bio: { type: "string", required: false, input: true },
        },
    },

    session: {
        expiresIn: 60 * 60 * 24 * 7, // 7 days
        updateAge: 60 * 60 * 24, // refreshed once a day while in use
    },

    // Field validation before Better Auth handles the request.
    hooks: {
        before: createAuthMiddleware(async (ctx) => {
            const body = (ctx.body ?? {}) as Record<string, unknown>;

            if (ctx.path === "/sign-up/email") {
                if (typeof body.name !== "string" || body.name.trim().length < 2 || body.name.length > 80) {
                    badRequest("Name must be 2–80 characters.");
                }
                if (typeof body.image !== "string" || !HTTP_URL.test(body.image)) {
                    badRequest("Profile photo must be a valid image URL.");
                }
                if (typeof body.password !== "string" || !PASSWORD_RULE.test(body.password)) {
                    badRequest(PASSWORD_MESSAGE);
                }
            }

            if (ctx.path === "/change-password") {
                if (typeof body.newPassword !== "string" || !PASSWORD_RULE.test(body.newPassword)) {
                    badRequest(PASSWORD_MESSAGE);
                }
            }

            if (ctx.path === "/update-user") {
                if (body.name !== undefined && (typeof body.name !== "string" || body.name.trim().length < 2 || body.name.length > 80)) {
                    badRequest("Name must be 2–80 characters.");
                }
                if (body.image !== undefined && body.image !== null && (typeof body.image !== "string" || !HTTP_URL.test(body.image))) {
                    badRequest("Profile photo must be a valid image URL.");
                }
                if (body.phone !== undefined && body.phone !== null && body.phone !== "" && (typeof body.phone !== "string" || !PHONE.test(body.phone))) {
                    badRequest("Phone must be 6–20 digits.");
                }
                checkOptionalText(body.bio, "Bio", 500);
            }
        }),
    },

    databaseHooks: {
        user: {
            create: {
                // Every new account (email or Google) starts as an active buyer.
                before: async (user) => ({ data: { ...user, role: "buyer", status: "active" } }),
            },
            update: {
                // Reviews and products keep a copy of the name and photo for fast
                // listings; refresh those copies when the profile changes.
                after: async (user) => {
                    const id = String(user.id);
                    await Promise.all([
                        reviewCollection.updateMany(
                            { buyerId: id },
                            { $set: { buyerName: user.name, buyerImage: user.image ?? null } }
                        ),
                        productCollection.updateMany({ sellerId: id }, { $set: { sellerName: user.name } }),
                    ]);
                },
            },
        },
        session: {
            create: {
                // Blocked users cannot sign in (brief: User Management).
                before: async (session) => {
                    const id = ObjectId.isValid(session.userId) ? new ObjectId(session.userId) : session.userId;
                    const user = await db.collection("user").findOne({ _id: id as ObjectId }, { projection: { status: 1 } });
                    if (user?.status === "blocked") {
                        throw new APIError("FORBIDDEN", { message: "Your account is blocked. Contact support." });
                    }
                },
            },
        },
    },

    advanced: {
        // HTTPS-only cookies in production.
        useSecureCookies: env.is_production,
        // In production the client and the API are on different sites (two *.vercel.app addresses),
        // so the session cookie must be SameSite=None to be sent with the client's requests.
        ...(env.is_production ? { defaultCookieAttributes: { sameSite: "none" as const, secure: true } } : {}),
        // On Vercel the visitor's IP is in headers Vercel sets itself; without this, everyone would
        // share one sign-in rate-limit bucket (10 tries per 15 minutes for the whole site).
        ...(process.env.VERCEL ? { ipAddress: { ipAddressHeaders: ["x-real-ip", "x-forwarded-for"] } } : {}),
    },

    // Built-in rate limiter, stricter on sign-in/sign-up.
    rateLimit: {
        enabled: true,
        window: 15 * 60,
        max: 300,
        customRules: {
            "/sign-in/email": { window: 15 * 60, max: 10 },
            "/sign-up/email": { window: 15 * 60, max: 10 },
        },
    },

    plugins: [bearer()],
});

/** Express handler for the delegated `/api/auth/*` endpoints. */
export const authHandler = toNodeHandler(auth);
