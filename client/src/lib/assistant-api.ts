/** AI product assistant. Gemini is called by the Express API only; no AI key is ever in the browser. */
import type { ProductCard } from "@/lib/api";
import { apiFetch } from "@/lib/client-api";

export interface AssistantTurn {
  role: "user" | "assistant";
  content: string;
}

export interface AssistantReply {
  reply: string;
  /** Real, approved products only: the API drops anything the model invents. */
  products: ProductCard[];
  followUps: string[];
  /** FAQ entries the answer came from. */
  faqs: { id: string; question: string }[];
}

/** The API accepts the last 10 turns; user messages are at most 500 characters. */
export const ASSISTANT_HISTORY = 10;
export const ASSISTANT_MESSAGE_MAX = 500;

export const askAssistant = (messages: AssistantTurn[]) =>
  apiFetch<AssistantReply>("/assistant/chat", { method: "POST", body: JSON.stringify({ messages: messages.slice(-ASSISTANT_HISTORY) }) });
