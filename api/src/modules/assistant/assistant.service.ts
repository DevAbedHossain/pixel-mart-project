import type { Filter } from "mongodb";
import { env } from "../../config/env.ts";
import type { AuthUser } from "../identity/auth.guard.ts";
import { productCollection, type CatalogItem, type Product } from "../catalog/catalog.model.ts";
import { faqsFor, searchFaqs, STRONG_MATCH } from "../faq/faq.service.ts";
import type { Faq, FaqMatch } from "../faq/faq.model.ts";
import type { ChatMessage, ChatReply, FieldIssue, ModelAnswer, ServiceResult } from "./assistant.model.ts";

/* ---------- Rules ---------- */

const MAX_MESSAGES = 10;
const USER_MESSAGE_MAX = 500;
const ASSISTANT_MESSAGE_MAX = 2000;
const CANDIDATES = 15;
const MIN_MATCHES = 6;
const MAX_PICKS = 4;
/** Per model attempt; with the backup model the user waits at most about 25 seconds. */
const TIMEOUT_MS = 12_000;
/** Per user: at most 15 questions in 5 minutes, so one account can't use up the Gemini quota. */
const RATE_LIMIT = { count: 15, windowMs: 5 * 60_000 };

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models";
const VISIBLE: Filter<Product> = { status: "approved", deletedAt: null };

const STOP_WORDS = new Set(
    "the and for with that this you your are can any have need want looking something some show find give suggest recommend best good great please about what which from into like just more most need under below than less cheap price".split(" ")
);

const fail = (status: number, code: string, message: string, details?: FieldIssue[]): ServiceResult<never> => ({
    ok: false,
    status,
    code,
    message,
    ...(details?.length ? { details } : {}),
});

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/* ---------- Validation ---------- */

function readMessages(body: unknown): { messages: ChatMessage[]; issues: FieldIssue[] } {
    const issues: FieldIssue[] = [];
    const record = typeof body === "object" && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
    if (record === null) return { messages: [], issues: [{ field: "", code: "INVALID_BODY", message: "Body must be a JSON object." }] };
    for (const key of Object.keys(record)) {
        if (key !== "messages") issues.push({ field: key, code: "UNKNOWN_FIELD", message: "Unknown field." });
    }

    const list = record.messages;
    if (!Array.isArray(list) || list.length === 0 || list.length > MAX_MESSAGES) {
        issues.push({ field: "messages", code: "INVALID_FIELD", message: `messages must be a list of 1–${MAX_MESSAGES} messages.` });
        return { messages: [], issues };
    }

    const messages: ChatMessage[] = [];
    list.forEach((item, index) => {
        const role = (item as Record<string, unknown> | null)?.role;
        const raw = (item as Record<string, unknown> | null)?.content;
        const content = typeof raw === "string" ? raw.trim() : "";
        if (role !== "user" && role !== "assistant") {
            issues.push({ field: `messages[${index}].role`, code: "INVALID_FIELD", message: "role must be user or assistant." });
        } else if (!content || (role === "user" && content.length > USER_MESSAGE_MAX)) {
            issues.push({ field: `messages[${index}].content`, code: "INVALID_FIELD", message: `A message must be 1–${USER_MESSAGE_MAX} characters.` });
        } else {
            messages.push({ role, content: content.slice(0, ASSISTANT_MESSAGE_MAX) });
        }
    });
    if (issues.length === 0 && messages.at(-1)?.role !== "user") {
        issues.push({ field: "messages", code: "INVALID_FIELD", message: "The last message must be from the user." });
    }
    return { messages, issues };
}

/* ---------- Rate limit (in memory, per API process) ---------- */

const recent = new Map<string, number[]>();

function allow(userId: string): boolean {
    const now = Date.now();
    const times = (recent.get(userId) ?? []).filter((at) => now - at < RATE_LIMIT.windowMs);
    if (times.length >= RATE_LIMIT.count) {
        recent.set(userId, times);
        return false;
    }
    times.push(now);
    recent.set(userId, times);
    return true;
}

/* ---------- Retrieval: real products for the model to choose from ---------- */

type CandidateRow = Pick<
    Product,
    "_id" | "slug" | "name" | "category" | "thumbnail" | "price" | "discountPrice" | "rating" | "totalSales" | "sellerId" | "sellerName" | "shortDescription" | "tags"
> & { file: { fileType: string } };

/** Never reads `file.storageKey` (the private download link). */
const CANDIDATE_PROJECTION = {
    slug: 1,
    name: 1,
    category: 1,
    thumbnail: 1,
    price: 1,
    discountPrice: 1,
    rating: 1,
    totalSales: 1,
    sellerId: 1,
    sellerName: 1,
    shortDescription: 1,
    tags: 1,
    "file.fileType": 1,
} as const;

const finalCents = (row: Pick<Product, "price" | "discountPrice">) => (row.discountPrice ?? row.price).amount;

/** "under $20", "below 15 dollars", "less than $9.99" → a price cap in cents. */
function priceCap(text: string): number | null {
    const match = /(?:under|below|less than|cheaper than|up to|max(?:imum)?|within)\s*\$?\s*(\d+(?:\.\d{1,2})?)/i.exec(text);
    return match ? Math.round(Number(match[1]) * 100) : null;
}

function keywords(text: string): string[] {
    const words = text.toLowerCase().match(/[a-z0-9+#.]{3,}/g) ?? [];
    return [...new Set(words.map((word) => word.replace(/\.+$/, "")).filter((word) => word.length >= 3 && !STOP_WORDS.has(word) && !/^\d+$/.test(word)))].slice(0, 8);
}

/**
 * Finds products that match the latest question (and the one before, for follow-ups like "cheaper ones?"),
 * then fills up with best sellers so the model always has real options.
 */
async function findCandidates(messages: ChatMessage[]): Promise<CandidateRow[]> {
    const userTexts = messages.filter((message) => message.role === "user").map((message) => message.content);
    const latest = userTexts.at(-1) ?? "";
    const words = keywords([latest, userTexts.at(-2) ?? ""].join(" "));
    const cap = priceCap(latest);
    const priceFilter: Filter<Product> = cap ? { $expr: { $lte: [{ $ifNull: ["$discountPrice.amount", "$price.amount"] }, cap] } } : {};

    let matched: CandidateRow[] = [];
    if (words.length) {
        const patterns = words.map((word) => new RegExp(escapeRegex(word), "i"));
        const rows = (await productCollection
            .find(
                {
                    ...VISIBLE,
                    ...priceFilter,
                    $or: patterns.flatMap((pattern) => [{ name: pattern }, { shortDescription: pattern }, { tags: pattern }, { "category.name": pattern }]),
                },
                { projection: CANDIDATE_PROJECTION }
            )
            .limit(60)
            .toArray()) as CandidateRow[];

        // Score: how many of the words each product mentions, then rating and sales.
        const score = (row: CandidateRow) => {
            const haystack = [row.name, row.shortDescription, row.category.name, ...row.tags].join(" ").toLowerCase();
            return patterns.reduce((sum, pattern) => sum + (pattern.test(haystack) ? 1 : 0), 0);
        };
        matched = rows
            .map((row) => ({ row, score: score(row) }))
            .sort((a, b) => b.score - a.score || b.row.rating.average - a.row.rating.average || b.row.totalSales - a.row.totalSales)
            .slice(0, CANDIDATES)
            .map(({ row }) => row);
    }

    if (matched.length >= MIN_MATCHES) return matched;
    const fill = (await productCollection
        .find({ ...VISIBLE, ...priceFilter, _id: { $nin: matched.map((row) => row._id) } }, { projection: CANDIDATE_PROJECTION })
        .sort({ totalSales: -1, "rating.average": -1 })
        .limit(CANDIDATES - matched.length)
        .toArray()) as CandidateRow[];
    return [...matched, ...fill];
}

const dollars = (cents: number) => `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;

/** Compact product lines for the prompt. */
function describe(rows: CandidateRow[]): string {
    return rows
        .map((row) =>
            JSON.stringify({
                id: String(row._id),
                name: row.name,
                category: row.category.name,
                price: dollars(finalCents(row)),
                ...(row.discountPrice ? { regularPrice: dollars(row.price.amount) } : {}),
                rating: row.rating.count ? `${row.rating.average}/5 from ${row.rating.count} reviews` : "no reviews yet",
                sales: row.totalSales,
                fileType: row.file.fileType,
                seller: row.sellerName,
                tags: row.tags,
                about: row.shortDescription,
            })
        )
        .join("\n");
}

function toCard(row: CandidateRow): CatalogItem {
    return {
        id: String(row._id),
        slug: row.slug,
        name: row.name,
        category: { name: row.category.name, slug: row.category.slug },
        thumbnail: row.thumbnail,
        price: row.price,
        discountPrice: row.discountPrice,
        rating: row.rating,
        totalSales: row.totalSales,
        seller: { id: row.sellerId, name: row.sellerName },
    };
}

/** FAQ lines for the prompt. */
function describeFaqs(faqs: Faq[]): string {
    return faqs.map((faq) => JSON.stringify({ id: faq.id, question: faq.question, answer: faq.answer })).join("\n");
}

/* ---------- Prompt ---------- */

const ROLE_HELP: Record<AuthUser["role"], string> = {
    buyer:
        "Buyer dashboard: Overview, My Purchases (download bought files; links last 5 minutes), My Reviews (review bought products), Profile, Become a Seller (apply; an admin approves).",
    seller:
        "Seller dashboard: Overview, My Products (add a product; it waits for admin approval; editing important details sends it back for review), Sales, Earnings (sellers keep 90%, PixelMart takes 10% commission), Reviews, Profile.",
    admin:
        "Admin dashboard: Overview, Users (change role, block/unblock), Seller Applications, Products (approve, reject with reason, archive, delete), Orders, Payments (SSLCommerz validation details), Reviews (remove with reason), Profile.",
};

function systemPrompt(user: AuthUser, candidates: string, faqs: string, likely: FaqMatch[]): string {
    return [
        "You are PixelMart Assistant, the shopping helper inside PixelMart, a marketplace for digital products (UI kits, website templates, source code, graphics, illustrations, e-books, presentation templates).",
        `You are talking to ${user.name}, who is signed in as a ${user.role}. ${ROLE_HELP[user.role]}`,
        "Facts: prices are in US dollars; buyers pay through SSLCommerz; files unlock only after the payment is verified; only buyers can purchase and review.",
        "",
        "Rules:",
        `- Recommend only products from the PRODUCTS list below, by their exact id, at most ${MAX_PICKS}. Never invent products, prices, features or discounts.`,
        "- If nothing in the list fits, say so honestly and suggest a broader search; return an empty productIds list.",
        "- Mention each recommended product by name with one short reason tied to the user's request (price, rating, file type, category).",
        "- For questions about how PixelMart works (accounts, payments, refunds, downloads, reviews, selling, earnings, admin tasks), answer ONLY from the FAQ below. Keep its facts exactly (numbers, limits, page names); you may shorten it. Put the ids of the FAQ entries you used in faqIds.",
        "- If the FAQ does not cover the question, say you don't have that information and suggest the Contact page. Never guess a policy.",
        "- For a pure FAQ question, return an empty productIds list unless the user also asks for products.",
        "- Politely decline anything unrelated to PixelMart.",
        "- Write plain text, no markdown, at most 90 words. Be friendly and direct.",
        "- followUps: 2 or 3 short questions (under 7 words) the user might ask next, about products or using PixelMart.",
        "",
        "PRODUCTS (JSON lines):",
        candidates || "(no approved products yet)",
        "",
        `FAQ (JSON lines)${likely.length ? `. Most likely relevant to the latest question: ${likely.map((match) => match.faq.id).join(", ")}` : ""}:`,
        faqs,
    ].join("\n");
}

const RESPONSE_SCHEMA = {
    type: "OBJECT",
    properties: {
        reply: { type: "STRING" },
        productIds: { type: "ARRAY", items: { type: "STRING" } },
        faqIds: { type: "ARRAY", items: { type: "STRING" } },
        followUps: { type: "ARRAY", items: { type: "STRING" } },
    },
    required: ["reply", "productIds", "faqIds", "followUps"],
};

/* ---------- Gemini ---------- */

type GeminiResult = { ok: true; answer: ModelAnswer } | { ok: false; status: number; code: string; message: string; retry: boolean };

const BUSY = { ok: false, status: 503, code: "AI_BUSY", message: "The assistant is busy right now. Please try again in a minute.", retry: true } as const;

/**
 * Asks the main model, and once more with the backup model (GEMINI_FALLBACK_MODEL) when the main one
 * is overloaded (503), out of quota (429), failing (5xx) or too slow. Gemini's free models are often busy.
 */
async function askGemini(system: string, messages: ChatMessage[]): Promise<GeminiResult> {
    const first = await askModel(env.gemini_model, system, messages);
    const backup = env.gemini_fallback_model;
    if (first.ok || !first.retry || !backup || backup === env.gemini_model) return first;
    console.warn(`Gemini ${env.gemini_model} failed (${first.code}); trying ${backup}.`);
    return askModel(backup, system, messages);
}

async function askModel(model: string, system: string, messages: ChatMessage[]): Promise<GeminiResult> {
    let res: Response;
    try {
        res = await fetch(`${GEMINI_URL}/${encodeURIComponent(model)}:generateContent`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": env.gemini_api_key },
            body: JSON.stringify({
                systemInstruction: { parts: [{ text: system }] },
                contents: messages.map((message) => ({ role: message.role === "assistant" ? "model" : "user", parts: [{ text: message.content }] })),
                generationConfig: { responseMimeType: "application/json", responseSchema: RESPONSE_SCHEMA, temperature: 0.4 },
            }),
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
    } catch (err) {
        const timedOut = err instanceof Error && err.name === "TimeoutError";
        console.error(`Gemini ${model} request failed:`, timedOut ? "timeout" : err);
        return { ok: false, status: 504, code: "AI_TIMEOUT", message: "The assistant took too long to answer. Please try again.", retry: true };
    }

    if (!res.ok) {
        // Log Gemini's reason for whoever runs the server; the user gets a short, safe message.
        console.error(`Gemini ${model} error ${res.status}:`, (await res.text().catch(() => "")).slice(0, 300));
        if (res.status === 429 || res.status === 503) return BUSY;
        return { ok: false, status: 502, code: "AI_ERROR", message: "The assistant couldn't answer just now. Please try again.", retry: res.status >= 500 };
    }

    const json = (await res.json().catch(() => null)) as {
        candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
        promptFeedback?: { blockReason?: string };
    } | null;
    const candidate = json?.candidates?.[0];
    if (json?.promptFeedback?.blockReason || candidate?.finishReason === "SAFETY") {
        return { ok: true, answer: { reply: "I can only help with finding products and using PixelMart. What are you looking for?", productIds: [], faqIds: [], followUps: [] } };
    }

    const text = (candidate?.content?.parts ?? []).filter((part) => !part.thought).map((part) => part.text ?? "").join("");
    try {
        const parsed = JSON.parse(text) as Partial<ModelAnswer>;
        if (typeof parsed.reply !== "string" || !parsed.reply.trim()) throw new Error("empty reply");
        return {
            ok: true,
            answer: {
                reply: parsed.reply.trim(),
                productIds: Array.isArray(parsed.productIds) ? parsed.productIds.filter((id): id is string => typeof id === "string") : [],
                faqIds: Array.isArray(parsed.faqIds) ? parsed.faqIds.filter((id): id is string => typeof id === "string") : [],
                followUps: Array.isArray(parsed.followUps) ? parsed.followUps.filter((q): q is string => typeof q === "string") : [],
            },
        };
    } catch {
        console.error(`Gemini ${model} returned an unreadable answer:`, text.slice(0, 300));
        return { ok: false, status: 502, code: "AI_ERROR", message: "The assistant couldn't answer just now. Please try again.", retry: true };
    }
}

/* ---------- Chat ---------- */

const sourceOf = (faq: Faq) => ({ id: faq.id, question: faq.question });

/**
 * When Gemini can't be used (no key, busy, timeout, per-user limit), a clear FAQ match is still
 * answered word for word, so common questions always get a reply. Returns null if nothing fits.
 */
function faqFallback(matches: FaqMatch[]): ChatReply | null {
    const [best, ...rest] = matches;
    if (!best || best.score < STRONG_MATCH) return null;
    return {
        reply: best.faq.answer,
        products: [],
        followUps: rest.filter((match) => match.score >= STRONG_MATCH / 2).map((match) => match.faq.question).slice(0, 2),
        faqs: [sourceOf(best.faq)],
    };
}

/**
 * POST /api/v1/assistant/chat { messages } — AI product recommendations and FAQ answers (brief: AI Integration).
 * The server picks real candidate products from the catalog and the FAQ entries for the user's role;
 * Gemini answers from them, and only ids from those lists are returned as product cards and FAQ sources.
 */
async function chat(body: unknown, user: AuthUser): Promise<ServiceResult<ChatReply>> {
    const { messages, issues } = readMessages(body);
    if (issues.length > 0) return fail(400, "VALIDATION_ERROR", "Some fields are invalid.", issues);

    const latest = messages.at(-1)!.content;
    const faqMatches = searchFaqs(latest, user.role);
    const fallbackOr = (status: number, code: string, message: string): ServiceResult<ChatReply> => {
        const fallback = faqFallback(faqMatches);
        return fallback ? { ok: true, data: fallback } : fail(status, code, message);
    };

    if (!env.gemini_api_key) {
        console.warn("AI assistant: GEMINI_API_KEY is not set in api/.env.");
        return fallbackOr(503, "AI_NOT_CONFIGURED", "The AI assistant isn't available right now. Please try again later.");
    }
    if (!allow(user.userId)) return fallbackOr(429, "TOO_MANY_REQUESTS", "You've asked a lot in a short time. Please wait a few minutes.");

    const roleFaqs = faqsFor(user.role);
    const candidates = await findCandidates(messages);
    const result = await askGemini(systemPrompt(user, describe(candidates), describeFaqs(roleFaqs), faqMatches), messages);
    if (!result.ok) return fallbackOr(result.status, result.code, result.message);

    // Keep only ids we actually offered, in the model's order, without duplicates.
    const byId = new Map(candidates.map((row) => [String(row._id), row]));
    const picks = [...new Set(result.answer.productIds)].filter((id) => byId.has(id)).slice(0, MAX_PICKS);
    // Same for FAQ sources: only entries this role was shown.
    const faqById = new Map(roleFaqs.map((faq) => [faq.id, faq]));
    const sources = [...new Set(result.answer.faqIds)].filter((id) => faqById.has(id)).slice(0, 2);

    return {
        ok: true,
        data: {
            reply: result.answer.reply.slice(0, 1200),
            products: picks.map((id) => toCard(byId.get(id)!)),
            followUps: result.answer.followUps.map((q) => q.trim()).filter(Boolean).slice(0, 3),
            faqs: sources.map((id) => sourceOf(faqById.get(id)!)),
        },
    };
}

export default { chat };
