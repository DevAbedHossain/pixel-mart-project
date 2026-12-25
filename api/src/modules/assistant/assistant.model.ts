import type { CatalogItem } from "../catalog/catalog.model.ts";

/*
 * No collection of its own: the assistant reads approved products and the FAQ
 * (modules/faq) and asks Gemini to answer from them. Conversations are not stored.
 */

/* ---------- Service result ---------- */

export interface FieldIssue {
    field: string;
    code: string;
    message: string;
}

export interface ServiceError {
    status: number;
    code: string;
    message: string;
    details?: FieldIssue[];
}

export type ServiceResult<T> = { ok: true; data: T } | ({ ok: false } & ServiceError);

/* ---------- Requests ---------- */

/** One turn of the conversation, as the browser keeps it. */
export interface ChatMessage {
    role: "user" | "assistant";
    content: string;
}

/* ---------- Responses ---------- */

/** POST /api/v1/assistant/chat */
export interface ChatReply {
    /** Plain text answer. */
    reply: string;
    /** Recommended products: only real, approved products the server sent to the model. */
    products: CatalogItem[];
    /** Short follow-up questions the user can tap. */
    followUps: string[];
    /** FAQ entries the answer is based on, shown as "From the FAQ". */
    faqs: { id: string; question: string }[];
}

/** What Gemini must return (enforced with a JSON response schema). */
export interface ModelAnswer {
    reply: string;
    productIds: string[];
    faqIds: string[];
    followUps: string[];
}
