/*
 * PixelMart FAQ. No collection of its own: the questions live here, in code, and are served by
 * GET /api/v1/faq and used by the AI assistant (POST /api/v1/assistant/chat).
 *
 * Every answer describes what the code actually does. If a rule changes (link lifetime,
 * commission, cart size, approval flow), update the answer here too.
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

/* ---------- FAQ ---------- */

/** Who the answer is for. "everyone" is shown to all; admin answers only to admins. */
export type FaqAudience = "everyone" | "buyer" | "seller" | "admin";

export type FaqTopic = "general" | "buying" | "downloads" | "reviews" | "selling" | "account" | "admin";

export interface Faq {
    id: string;
    topic: FaqTopic;
    audience: FaqAudience;
    question: string;
    answer: string;
    /** Extra words people use for this question, to help matching ("refund" → "money back"). */
    keywords: string[];
}

/** GET /api/v1/faq — one item. */
export type FaqView = Omit<Faq, "keywords">;

/** A search hit; score is how well the question matched (higher is better). */
export interface FaqMatch {
    faq: Faq;
    score: number;
}

export const FAQS: Faq[] = [
    /* General */
    {
        id: "what-is-pixelmart",
        topic: "general",
        audience: "everyone",
        question: "What is PixelMart?",
        answer: "PixelMart is a marketplace for digital products made by independent creators: UI kits, website templates, source code, graphics, illustrations, e-books and presentation templates. You buy once and download the files from your dashboard.",
        keywords: ["about", "marketplace", "site", "platform", "what sell"],
    },
    {
        id: "need-account",
        topic: "general",
        audience: "everyone",
        question: "Do I need an account to buy?",
        answer: "You can browse and search products without an account. To buy, download, review or sell, create a free account with your name, email and password. New accounts start as buyers.",
        keywords: ["register", "sign up", "signup", "login", "guest", "create account"],
    },
    {
        id: "currency",
        topic: "general",
        audience: "everyone",
        question: "Which currency are prices in?",
        answer: "All prices on PixelMart are in US dollars (USD). A product on sale shows the discounted price with the regular price struck through.",
        keywords: ["usd", "dollar", "taka", "bdt", "price", "currency", "discount", "sale"],
    },
    {
        id: "contact-support",
        topic: "general",
        audience: "everyone",
        question: "How can I contact PixelMart?",
        answer: "Use the Contact page (from the footer) to send us a message. For payment problems, include your order number or transaction ID so we can find it quickly.",
        keywords: ["support", "help", "email", "phone", "contact", "problem", "issue", "complain"],
    },

    /* Buying */
    {
        id: "payment-methods",
        topic: "buying",
        audience: "everyone",
        question: "Which payment methods can I use?",
        answer: "Checkout runs through SSLCommerz, so you can pay with cards, mobile banking and internet banking. PixelMart never sees or stores your card or account details.",
        keywords: ["pay", "payment", "card", "visa", "mastercard", "bkash", "nagad", "mobile banking", "sslcommerz", "checkout", "secure"],
    },
    {
        id: "how-to-buy",
        topic: "buying",
        audience: "buyer",
        question: "How do I buy a product?",
        answer: "Open the product and click Buy now, or add several products to your cart and check out together. Enter your billing details, pay on the SSLCommerz page, and you're sent back to PixelMart. Your cart can hold up to 20 products.",
        keywords: ["buy", "purchase", "order", "cart", "checkout", "buy now", "add to cart"],
    },
    {
        id: "paid-order-missing",
        topic: "buying",
        audience: "buyer",
        question: "My payment went through but the order isn't showing.",
        answer: "An order is marked paid only after SSLCommerz confirms the payment to our server. This usually takes a few seconds. If it still isn't in My Purchases after a few minutes, contact us with your transaction ID.",
        keywords: ["paid", "missing", "not showing", "pending", "payment failed", "charged", "money deducted", "order status"],
    },
    {
        id: "buy-twice",
        topic: "buying",
        audience: "buyer",
        question: "Can I buy the same product twice?",
        answer: "No. Once you own a product it stays in My Purchases, and you can download it again any time, so PixelMart stops you from paying for it a second time.",
        keywords: ["again", "twice", "already own", "duplicate", "repeat", "second time"],
    },
    {
        id: "refunds",
        topic: "buying",
        audience: "buyer",
        question: "Can I get a refund or cancel an order?",
        answer: "A paid order can't be cancelled from the dashboard, because the files are digital and available right away. If a file is broken or not as described, contact us through the Contact page with your order number.",
        keywords: ["refund", "money back", "cancel", "return", "chargeback"],
    },

    /* Downloads */
    {
        id: "find-files",
        topic: "downloads",
        audience: "buyer",
        question: "Where do I find the files I bought?",
        answer: "Go to Dashboard, then My Purchases. Every paid product has a Download button. Files unlock as soon as your payment is verified.",
        keywords: ["download", "file", "files", "where", "library", "my purchases", "get file", "zip"],
    },
    {
        id: "link-expired",
        topic: "downloads",
        audience: "buyer",
        question: "Why did my download link stop working?",
        answer: "For safety, each download link works for 5 minutes and only for your account. If it has expired, click Download again in My Purchases to get a fresh link. You can download your purchases as many times as you need.",
        keywords: ["expired", "link", "not working", "broken", "download failed", "5 minutes", "share link"],
    },

    /* Reviews */
    {
        id: "who-can-review",
        topic: "reviews",
        audience: "buyer",
        question: "Who can review a product?",
        answer: "Only buyers who purchased the product can review it, one review per product, with a rating from 1 to 5 stars and an optional comment. You can write or edit it from the product page or from My Reviews.",
        keywords: ["review", "rating", "rate", "star", "stars", "comment", "feedback", "write", "write review", "write a review", "edit review"],
    },
    {
        id: "review-removed",
        topic: "reviews",
        audience: "everyone",
        question: "Why was a review removed?",
        answer: "Admins can remove reviews that break the rules, for example spam or abuse, and they record a reason. A removed review is hidden from the product and no longer counts toward its rating, and it can't be edited.",
        keywords: ["removed", "deleted", "hidden", "review missing", "moderation"],
    },

    /* Account */
    {
        id: "edit-profile",
        topic: "account",
        audience: "everyone",
        question: "How do I update my profile?",
        answer: "Open Profile in your dashboard to change your name, photo, phone number and bio. Your email, role and account status can't be changed there.",
        keywords: ["profile", "name", "photo", "avatar", "picture", "update", "change details", "phone", "bio"],
    },
    {
        id: "change-role",
        topic: "account",
        audience: "everyone",
        question: "Can I change my own role?",
        answer: "No. Nobody can give themselves seller or admin access. Buyers become sellers by applying on the Become a Seller page, and only an admin can change roles.",
        keywords: ["role", "admin", "become admin", "permission", "access", "upgrade"],
    },
    {
        id: "account-blocked",
        topic: "account",
        audience: "everyone",
        question: "Why can't I sign in? My account says it's blocked.",
        answer: "An admin can block an account that breaks the marketplace rules. A blocked account can't sign in, and it's signed out everywhere. Contact us through the Contact page if you think this is a mistake.",
        keywords: ["blocked", "banned", "suspended", "can't login", "cannot sign in", "locked", "login problem"],
    },
    {
        id: "forgot-password",
        topic: "account",
        audience: "everyone",
        question: "I forgot my password. What can I do?",
        answer: "PixelMart doesn't have a password reset by email yet. Contact us through the Contact page from the email address on your account and we'll help you get back in.",
        keywords: ["forgot", "password", "reset", "lost password", "change password"],
    },

    /* Selling */
    {
        id: "become-seller",
        topic: "selling",
        audience: "everyone",
        question: "How do I start selling?",
        answer: "Sign in as a buyer and open Become a Seller. Fill in your store name (3 to 60 characters), a store description (30 to 1000 characters), your phone number, the categories you'll sell in and, if you like, a portfolio link. An admin reviews it, and once it's approved your account becomes a seller account.",
        keywords: ["sell", "seller", "selling", "vendor", "creator", "apply", "open store", "store", "become", "become seller", "become a seller"],
    },
    {
        id: "application-status",
        topic: "selling",
        audience: "buyer",
        question: "What happens after I apply to become a seller?",
        answer: "Your application waits for an admin, and you can only have one open application at a time. You'll see the result on the Become a Seller page. If it's rejected, the admin gives a reason and you can apply again.",
        keywords: ["application", "pending", "rejected", "status", "waiting", "reapply", "apply again"],
    },
    {
        id: "add-product",
        topic: "selling",
        audience: "seller",
        question: "How do I add a product?",
        answer: "Go to My Products and click Add product. Add the name, category, descriptions, a thumbnail and preview images, the price (and an optional lower discount price), tags, and the link to your product file. New products wait for admin approval and appear in the marketplace once approved.",
        keywords: ["add product", "upload", "new product", "list product", "publish", "create product"],
    },
    {
        id: "product-approval",
        topic: "selling",
        audience: "seller",
        question: "Why isn't my product showing in the marketplace?",
        answer: "Only approved products are listed. A new product stays Pending until an admin approves it. If it's rejected, you'll see the reason in My Products; edit the product and it goes back for review automatically. Sellers can't approve their own products.",
        keywords: ["pending", "approval", "approve", "rejected", "not showing", "not visible", "hidden", "review product"],
    },
    {
        id: "edit-product",
        topic: "selling",
        audience: "seller",
        question: "What happens when I edit an approved product?",
        answer: "Changing the price, discount or tags keeps it live. Changing the name, category, descriptions, images or product file sends it back to Pending for an admin to check again. Archived products can't be edited.",
        keywords: ["edit", "update", "change", "price change", "modify", "archive", "archived"],
    },
    {
        id: "earnings",
        topic: "selling",
        audience: "seller",
        question: "How do my earnings work?",
        answer: "PixelMart keeps a 10% commission on each sale and you earn the other 90%. The Sales and Earnings pages show your gross sales, the commission and your net earnings, counted only from verified payments.",
        keywords: ["earn", "earnings", "commission", "fee", "cut", "percent", "income", "money", "payout", "withdraw", "net", "how much", "pixelmart take"],
    },
    {
        id: "file-safety",
        topic: "selling",
        audience: "seller",
        question: "Is my product file safe?",
        answer: "Yes. Your file link is kept private and never shown on the product page. Only buyers with a verified payment get a download link, and each link expires after 5 minutes.",
        keywords: ["safe", "private", "piracy", "file link", "protect", "security", "storage"],
    },

    /* Admin */
    {
        id: "admin-approve-product",
        topic: "admin",
        audience: "admin",
        question: "How do I approve or reject a product?",
        answer: "Open Products in the admin dashboard, filter by Pending and open a product. Approve it to list it, or reject it with a reason the seller will see. You can also archive or delete products there.",
        keywords: ["approve", "reject", "moderate", "approve product", "approve a product", "pending product", "archive", "delete product"],
    },
    {
        id: "admin-seller-applications",
        topic: "admin",
        audience: "admin",
        question: "How do I review seller applications?",
        answer: "Open Seller Applications, check the store details and approve or reject. Approving changes the account to a seller; rejecting needs a reason of 5 to 500 characters. Blocked accounts must be unblocked before you decide.",
        keywords: ["seller application", "approve seller", "reject seller", "applications", "vendor request"],
    },
    {
        id: "admin-users",
        topic: "admin",
        audience: "admin",
        question: "How do I change a user's role or block someone?",
        answer: "Open Users, find the person and change their role or block them. You can't change your own role or status, and the only active admin can't be demoted or blocked, so make someone else an admin first.",
        keywords: ["users", "block", "unblock", "ban", "role", "make admin", "demote", "last admin"],
    },
    {
        id: "admin-mark-paid",
        topic: "admin",
        audience: "admin",
        question: "Can I mark an order as paid?",
        answer: "No. An order becomes paid only when SSLCommerz verifies the payment, so admins can't mark it by hand. Orders and Payments show the gateway's validation details to help you check a case.",
        keywords: ["mark paid", "order", "payment", "verify", "manual", "unpaid", "transaction"],
    },
    {
        id: "admin-reviews",
        topic: "admin",
        audience: "admin",
        question: "How do I remove or restore a review?",
        answer: "Open Reviews in the admin dashboard, choose a review and remove it with a reason. The product's rating updates right away. Removed reviews can be restored later from the same page.",
        keywords: ["remove review", "restore review", "spam", "abuse", "moderate review"],
    },
];
