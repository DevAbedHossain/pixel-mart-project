import { Router } from "express";
import faqController from "./faq.controller.ts";

/** Mounted at /api/v1/faq. */
export const faqRouter = Router();

// Public: anyone can read the FAQ (optionally searched with ?q= or filtered with ?topic=).
// The AI assistant uses the same questions to answer "how does PixelMart work" questions.
faqRouter.get("/", faqController.listFaqs);
