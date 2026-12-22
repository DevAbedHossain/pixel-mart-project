import type { NextFunction, Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "./auth.ts";

/**
 * Server-side authorization (AUTHENTICATION_AND_AUTHORIZATION.md §2–3).
 *
 * The session comes from the Better Auth cookie and the role from the stored
 * account — never from anything the request supplies (ADR-02). Errors use the
 * standard envelope: 401 UNAUTHENTICATED, 403 FORBIDDEN (ERROR_HANDLING.md).
 */

export type Role = "buyer" | "seller" | "admin";

/** Authenticated identity taken from the server-owned session. */
export type AuthUser = {
    userId: string;
    name: string;
    email: string;
    role: Role;
};

const ROLES: readonly Role[] = ["buyer", "seller", "admin"];

/** Returns the session identity for the request, or null if not signed in. */
export async function currentSession(req: Request): Promise<AuthUser | null> {
    try {
        const result = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
        const user = result?.user;
        if (!user || typeof user.id !== "string") return null;

        const role = (ROLES as readonly string[]).includes(user.role) ? (user.role as Role) : null;
        if (role === null) return null;

        return { userId: user.id, name: user.name ?? "", email: user.email ?? "", role };
    } catch {
        return null;
    }
}

function deny(res: Response, status: number, code: string, message: string): void {
    const requestId = typeof res.locals?.requestId === "string" ? res.locals.requestId : "req_unknown";
    res.status(status).send({ success: false, error: { code, message, requestId } });
}

/** Requires a signed-in user of any role. Attaches `res.locals.authUser`. */
export function requireAuth() {
    return async (req: Request, res: Response, next: NextFunction) => {
        const session = await currentSession(req);
        if (session === null) {
            deny(res, 401, "UNAUTHENTICATED", "Please sign in to continue.");
            return;
        }
        res.locals.authUser = session;
        next();
    };
}

/** Requires a signed-in user whose stored role is one of `allowed`. */
export function requireRole(...allowed: Role[]) {
    return async (req: Request, res: Response, next: NextFunction) => {
        const session = await currentSession(req);
        if (session === null) {
            deny(res, 401, "UNAUTHENTICATED", "Please sign in to continue.");
            return;
        }
        if (!allowed.includes(session.role)) {
            deny(res, 403, "FORBIDDEN", "Your account does not have access to this action.");
            return;
        }
        res.locals.authUser = session;
        next();
    };
}
