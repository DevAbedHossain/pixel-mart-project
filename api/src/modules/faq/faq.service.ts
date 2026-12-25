import type { AuthUser } from "../identity/auth.guard.ts";
import { FAQS, type Faq, type FaqAudience, type FaqMatch, type FaqTopic, type FaqView, type FieldIssue, type ServiceResult } from "./faq.model.ts";

/* ---------- Rules ---------- */

const QUERY_MAX = 100;
const TOPICS: readonly FaqTopic[] = ["general", "buying", "downloads", "reviews", "selling", "account", "admin"];
/** A match at least this strong is a confident answer (used when the AI is unavailable). */
export const STRONG_MATCH = 4;

/** Public visitors and each role see these audiences. Admins see everything, to help others. */
const AUDIENCES: Record<AuthUser["role"] | "public", readonly FaqAudience[]> = {
    public: ["everyone", "buyer", "seller"],
    buyer: ["everyone", "buyer"],
    seller: ["everyone", "seller"],
    admin: ["everyone", "buyer", "seller", "admin"],
};

const STOP_WORDS = new Set(
    "a an the and or but to of in on at for with from by is are was were be been am i me my mine you your we our it its this that these those do does did can could would should will how what why when where which who whom there here please any some get got just still not dont doesnt isnt cant also really very much".split(" ")
);

const fail = (status: number, code: string, message: string, details?: FieldIssue[]): ServiceResult<never> => ({
    ok: false,
    status,
    code,
    message,
    ...(details?.length ? { details } : {}),
});

/* ---------- Matching ---------- */

/** "Downloads", "downloading", "downloaded" → "download". Good enough for short FAQ text. */
function stem(word: string): string {
    if (word.length > 5 && word.endsWith("ing")) return word.slice(0, -3);
    if (word.length > 4 && word.endsWith("ed")) return word.slice(0, -2);
    if (word.length > 4 && word.endsWith("es")) return word.slice(0, -2);
    if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
    return word;
}

const normalize = (text: string) => text.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();

function tokens(text: string): string[] {
    return normalize(text)
        .split(" ")
        .filter((word) => word.length >= 2 && !STOP_WORDS.has(word))
        .map(stem);
}

/** Words are indexed once at start-up. */
const INDEX = FAQS.map((faq) => ({
    faq,
    keywordWords: new Set(faq.keywords.flatMap(tokens)),
    phrases: faq.keywords.filter((keyword) => keyword.includes(" ")).map(normalize),
    questionWords: new Set(tokens(faq.question)),
    answerWords: new Set(tokens(faq.answer)),
}));

/**
 * Scores every FAQ the audience may see against free text.
 * A word in the keywords counts 3, in the question 2, in the answer 0.5; a whole keyword phrase adds 3.
 */
function rank(text: string, audiences: readonly FaqAudience[]): FaqMatch[] {
    const words = [...new Set(tokens(text))];
    const phraseText = ` ${normalize(text)} `;
    if (words.length === 0) return [];

    return INDEX.filter((entry) => audiences.includes(entry.faq.audience))
        .map((entry) => {
            let score = 0;
            for (const word of words) {
                if (entry.keywordWords.has(word)) score += 3;
                else if (entry.questionWords.has(word)) score += 2;
                else if (entry.answerWords.has(word)) score += 0.5;
            }
            for (const phrase of entry.phrases) if (phraseText.includes(` ${phrase} `)) score += 3;
            return { faq: entry.faq, score };
        })
        .filter((match) => match.score > 0)
        .sort((a, b) => b.score - a.score);
}

/** For the AI assistant: the FAQs this role may see, and the best matches for the conversation. */
export function faqsFor(role: AuthUser["role"]): Faq[] {
    return FAQS.filter((faq) => AUDIENCES[role].includes(faq.audience));
}

/** Answers written for the user's own role win a close call (an admin asking "approve a product"). */
export function searchFaqs(text: string, role: AuthUser["role"], limit = 3): FaqMatch[] {
    // The bonus only changes the order; the score stays the plain match strength.
    const ordered = (match: FaqMatch) => match.score + (match.faq.audience === role ? 1 : 0);
    return rank(text, AUDIENCES[role])
        .sort((a, b) => ordered(b) - ordered(a))
        .slice(0, limit);
}

const toView = ({ keywords: _keywords, ...view }: Faq): FaqView => view;

/* ---------- Public list ---------- */

/**
 * GET /api/v1/faq?q=&topic= — the public FAQ (admin-only answers are not included).
 * With q, the best matches come first and weak ones (under half the best score) are left out.
 */
function listFaqs(query: Record<string, unknown>): ServiceResult<FaqView[]> {
    const issues: FieldIssue[] = [];
    for (const key of Object.keys(query)) {
        if (key !== "q" && key !== "topic") issues.push({ field: key, code: "UNKNOWN_FIELD", message: "Unknown query parameter." });
    }
    const q = query.q;
    const topic = query.topic;
    if (q !== undefined && (typeof q !== "string" || q.trim().length > QUERY_MAX)) {
        issues.push({ field: "q", code: "INVALID_FIELD", message: `q must be text of up to ${QUERY_MAX} characters.` });
    }
    if (topic !== undefined && (typeof topic !== "string" || !TOPICS.includes(topic as FaqTopic))) {
        issues.push({ field: "topic", code: "INVALID_FIELD", message: `topic must be one of: ${TOPICS.join(", ")}.` });
    }
    if (issues.length > 0) return fail(400, "VALIDATION_ERROR", "Some query values are invalid.", issues);

    const audiences = AUDIENCES.public;
    const inTopic = (faq: Faq) => topic === undefined || faq.topic === topic;
    const text = typeof q === "string" ? q.trim() : "";

    let list: Faq[];
    if (text) {
        // Keep real matches only: at least half as strong as the best one.
        const matches = rank(text, audiences).filter((match) => inTopic(match.faq));
        const floor = Math.max(2, (matches[0]?.score ?? 0) / 2);
        list = matches.filter((match) => match.score >= floor).map((match) => match.faq);
    } else {
        list = FAQS.filter((faq) => audiences.includes(faq.audience) && inTopic(faq));
    }
    return { ok: true, data: list.map(toView) };
}

export default { listFaqs };
