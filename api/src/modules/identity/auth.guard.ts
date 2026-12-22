import type { NextFunction, Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "./auth.ts";

/**
 * Role-based middleware (brief: Challenge 4).
 *
 * How the Express API verifies Better Auth:
 * 1. The client sends the Better Auth session cookie (or `Authorization: Bearer <token>`).
 * 2. `verifyToken` calls `auth.api.getSession()`, which checks the token's
 *    signature, looks the session up in MongoDB and rejects expired sessions.
 * 3. The user's id, role and status are read from the stored user document —
 *    never from the request body, query or headers.
 * 4. `verifyAdmin` / `verifySeller` / `verifyBuyer` then check the stored role.
 *
 * Status codes: 401 missing / invalid / expired token · 403 blocked account or wrong role.
 */

export type Role = "buyer" | "seller" | "admin";

export type AuthUser = {
    userId: string;
    name: string;
    email: string;
    image: string | null;
    role: Role;
    status: "active" | "blocked";
};

const ROLES: readonly Role[] = ["buyer", "seller", "admin"];

function requestIdOf(res: Response): string {
    return typeof res.locals?.requestId === "string" ? res.locals.requestId : "req_unknown";
}

function deny(res: Response, status: number, code: string, message: string): void {
    res.status(status).send({ success: false, error: { code, message, requestId: requestIdOf(res) } });
}

/** True when the request carries any Better Auth credential at all. */
function hasCredential(req: Request): boolean {
    const cookie = req.headers.cookie ?? "";
    const authorization = req.headers.authorization ?? "";
    return cookie.includes("better-auth.session_token") || authorization.startsWith("Bearer ");
}

/** Returns the verified session user, or null if there is no valid session. */
export async function currentSession(req: Request): Promise<AuthUser | null> {
    try {
        const result = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
        const user = result?.user as (Record<string, unknown> & { id: string }) | undefined;
        if (!user || typeof user.id !== "string") return null;

        const role = ROLES.includes(user.role as Role) ? (user.role as Role) : null;
        if (role === null) return null;

        return {
            userId: user.id,
            name: typeof user.name === "string" ? user.name : "",
            email: typeof user.email === "string" ? user.email : "",
            image: typeof user.image === "string" ? user.image : null,
            role,
            status: user.status === "blocked" ? "blocked" : "active",
        };
    } catch {
        return null;
    }
}

/** Verifies the session token and attaches the user to `res.locals.authUser`. */
export async function verifyToken(req: Request, res: Response, next: NextFunction): Promise<void> {
    if (!hasCredential(req)) {
        deny(res, 401, "UNAUTHENTICATED", "Please sign in to continue.");
        return;
    }

    const user = await currentSession(req);
    if (user === null) {
        deny(res, 401, "UNAUTHENTICATED", "Your session is invalid or has expired. Please sign in again.");
        return;
    }

    if (user.status === "blocked") {
        deny(res, 403, "ACCOUNT_BLOCKED", "Your account is blocked. Contact support.");
        return;
    }

    res.locals.authUser = user;
    next();
}

/** Allows only the given roles. Use after `verifyToken`. */
export function verifyRole(...allowed: Role[]) {
    return (req: Request, res: Response, next: NextFunction): void => {
        const user = res.locals.authUser as AuthUser | undefined;
        if (!user) {
            deny(res, 401, "UNAUTHENTICATED", "Please sign in to continue.");
            return;
        }
        if (!allowed.includes(user.role)) {
            deny(res, 403, "FORBIDDEN", "Your account does not have access to this action.");
            return;
        }
        next();
    };
}

export const verifyAdmin = verifyRole("admin");
export const verifySeller = verifyRole("seller");
export const verifyBuyer = verifyRole("buyer");
