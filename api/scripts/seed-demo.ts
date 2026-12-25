/**
 * Seeds demo data so the marketplace is not empty: an admin, sellers, buyers,
 * products across every category and status, orders, and reviews from the
 * buyers who paid for those products.
 *
 *   npm run seed:demo        (runs seed:categories first)
 *
 * Safe to run again: demo accounts (emails ending in @pixelmart.test) are reused;
 * their products, orders and reviews are deleted and created fresh. Nothing else is touched.
 *
 * Accounts are created through Better Auth, so they can sign in normally.
 * Sales counts and ratings are calculated from the seeded orders and reviews,
 * never hardcoded.
 */
import { randomBytes } from "node:crypto";
import { ObjectId } from "mongodb";
import { client, db } from "../src/config/db.ts";
import { auth } from "../src/modules/identity/auth.ts";
import { categoryCollection } from "../src/modules/category/category.model.ts";
import { toSlug } from "../src/modules/category/category.service.ts";
import { createProductIndexes, productCollection, type FileType, type Product, type ProductStatus } from "../src/modules/catalog/catalog.model.ts";
import { createOrderIndexes, createPaymentIndexes, orderCollection, paymentCollection, type Order, type OrderStatus, type Payment } from "../src/modules/payment/payment.model.ts";
import { COMMISSION_RATE } from "../src/modules/payment/payment.service.ts";
import { createReviewIndexes, reviewCollection, type Review } from "../src/modules/review/review.model.ts";
import { env } from "../src/config/env.ts";

const DEMO_FILE_URL = new URL("/demo-downloads/pixelmart-demo-file.zip", env.client_origin).toString();

/* ---------- Accounts ---------- */

type Role = "admin" | "seller" | "buyer";

interface DemoUser {
    key: string;
    name: string;
    email: string;
    password: string;
    role: Role;
    image: string;
    bio?: string;
    phone?: string;
    /** Embedded seller application (approved for sellers; pending/rejected demo buyers). */
    application?: { storeName: string; storeDescription: string; categories: string[]; status: "pending" | "approved" | "rejected"; reason?: string; daysAgo: number };
    /** Sign-up date; before the account's application and first order. Spread out for the registration chart. */
    joinedDaysAgo: number;
}

const avatar = (n: number) => `https://i.pravatar.cc/300?img=${n}`;

const USERS: DemoUser[] = [
    { key: "admin", name: "PixelMart Admin", email: "admin@pixelmart.test", password: "Admin123", role: "admin", image: avatar(12), joinedDaysAgo: 365 },

    { key: "nusrat", name: "Nusrat Designs", email: "nusrat@pixelmart.test", password: "Seller123", role: "seller", image: avatar(47), joinedDaysAgo: 300,
      bio: "Product designer making clean UI kits and website templates for startups.", phone: "+8801711000001",
      application: { storeName: "Nusrat Designs", storeDescription: "Clean, modern UI kits and website templates for startups and SaaS teams.", categories: ["ui-kits", "website-templates"], status: "approved", daysAgo: 260 } },
    { key: "codecraft", name: "CodeCraft BD", email: "codecraft@pixelmart.test", password: "Seller123", role: "seller", image: avatar(53), joinedDaysAgo: 290,
      bio: "Full-stack developers shipping production-ready starters and source code.", phone: "+8801711000002",
      application: { storeName: "CodeCraft BD", storeDescription: "Production-ready MERN, Next.js and Express starters with clear documentation.", categories: ["source-code", "website-templates"], status: "approved", daysAgo: 255 } },
    { key: "pulse", name: "Pixel Pulse Studio", email: "pulse@pixelmart.test", password: "Seller123", role: "seller", image: avatar(32), joinedDaysAgo: 280,
      bio: "Illustrators and graphic designers. Icons, mockups and illustration packs.", phone: "+8801711000003",
      application: { storeName: "Pixel Pulse Studio", storeDescription: "Icon sets, device mockups and illustration packs made by a small design studio.", categories: ["graphics", "illustrations"], status: "approved", daysAgo: 250 } },
    { key: "inkwell", name: "Inkwell Press", email: "inkwell@pixelmart.test", password: "Seller123", role: "seller", image: avatar(25), joinedDaysAgo: 270,
      bio: "Practical e-books and presentation templates for makers and founders.", phone: "+8801711000004",
      application: { storeName: "Inkwell Press", storeDescription: "Practical e-books and pitch-ready presentation templates for founders and freelancers.", categories: ["e-books", "presentation-templates"], status: "approved", daysAgo: 245 } },

    { key: "rahim", name: "Rahim Uddin", email: "rahim@pixelmart.test", password: "Buyer123", role: "buyer", image: avatar(15), joinedDaysAgo: 190 },
    { key: "fatima", name: "Fatima Akter", email: "fatima@pixelmart.test", password: "Buyer123", role: "buyer", image: avatar(44), joinedDaysAgo: 180, phone: "+8801811000006",
      application: { storeName: "Fatima Fonts", storeDescription: "Hand-lettered display fonts and matching social media templates.", categories: ["graphics"], status: "pending", daysAgo: 2 } },
    { key: "tanvir", name: "Tanvir Hasan", email: "tanvir@pixelmart.test", password: "Buyer123", role: "buyer", image: avatar(59), joinedDaysAgo: 160, phone: "+8801811000007",
      application: { storeName: "Tanvir Templates", storeDescription: "WordPress themes for small businesses and personal blogs.", categories: ["website-templates"], status: "rejected",
        reason: "Please add a portfolio link so we can review samples of your work.", daysAgo: 6 } },
    { key: "sadia", name: "Sadia Islam", email: "sadia@pixelmart.test", password: "Buyer123", role: "buyer", image: avatar(36), joinedDaysAgo: 20 },
    { key: "arif", name: "Arif Chowdhury", email: "arif@pixelmart.test", password: "Buyer123", role: "buyer", image: avatar(68), joinedDaysAgo: 120 },
    { key: "nabil", name: "Nabil Ahmed", email: "nabil@pixelmart.test", password: "Buyer123", role: "buyer", image: avatar(11), joinedDaysAgo: 230 },
    { key: "mitu", name: "Mitu Das", email: "mitu@pixelmart.test", password: "Buyer123", role: "buyer", image: avatar(45), joinedDaysAgo: 215 },
    { key: "karim", name: "Karim Hossain", email: "karim@pixelmart.test", password: "Buyer123", role: "buyer", image: avatar(52), joinedDaysAgo: 200 },
];

/* ---------- Products ---------- */

interface DemoProduct {
    seller: string;
    name: string;
    category: string;
    short: string;
    description: string;
    fileType: FileType;
    sizeMb: number;
    /** US dollars. */
    price: number;
    discount?: number;
    tags: string[];
    status?: ProductStatus;
    rejectionReason?: string;
    daysAgo: number;
}

const PRODUCTS: DemoProduct[] = [
    // Nusrat Designs: UI kits and website templates
    { seller: "nusrat", name: "Nova Dashboard UI Kit", category: "ui-kits", fileType: "FIG", sizeMb: 48, price: 49, discount: 39, daysAgo: 220,
      short: "120+ components and 40 screens for admin dashboards.",
      description: "Nova is a complete Figma UI kit for admin dashboards and SaaS apps. It includes 120+ auto-layout components, 40 ready screens, light and dark themes, and a documented design token system.",
      tags: ["dashboard", "figma", "saas", "admin"] },
    { seller: "nusrat", name: "Bloom Mobile App UI Kit", category: "ui-kits", fileType: "FIG", sizeMb: 36, price: 35, daysAgo: 180,
      short: "60 mobile screens for e-commerce and lifestyle apps.",
      description: "Bloom gives you 60 polished iOS and Android screens: onboarding, product lists, cart, checkout and profile. Every screen uses variants and auto layout so it adapts to your brand in minutes.",
      tags: ["mobile", "figma", "ecommerce", "ios"] },
    { seller: "nusrat", name: "Launchpad SaaS Landing Page", category: "website-templates", fileType: "ZIP", sizeMb: 12, price: 29, discount: 24, daysAgo: 150,
      short: "Responsive Next.js and Tailwind landing page for SaaS.",
      description: "A conversion-focused landing page template built with Next.js and Tailwind CSS. Includes hero, features, pricing, testimonials, FAQ and blog sections, with clean, commented code.",
      tags: ["landing", "nextjs", "tailwind", "saas"] },
    { seller: "nusrat", name: "Folio Portfolio Template", category: "website-templates", fileType: "ZIP", sizeMb: 8, price: 19, daysAgo: 120,
      short: "Minimal personal portfolio for designers and developers.",
      description: "Folio is a fast, minimal portfolio template with project case studies, an about page and a contact form. Built with HTML, Tailwind and a little JavaScript. Easy to host anywhere.",
      tags: ["portfolio", "html", "tailwind", "personal"] },
    { seller: "nusrat", name: "Crypto Wallet UI Kit", category: "ui-kits", fileType: "FIG", sizeMb: 30, price: 45, daysAgo: 3, status: "pending",
      short: "Wallet, exchange and portfolio screens for crypto apps.",
      description: "A Figma kit for crypto wallet and exchange apps with charts, transaction history, swap flows and portfolio views. Includes components for both mobile and desktop layouts.",
      tags: ["crypto", "fintech", "figma", "wallet"] },

    // CodeCraft BD: source code and templates
    { seller: "codecraft", name: "MERN E-commerce Starter", category: "source-code", fileType: "ZIP", sizeMb: 22, price: 79, discount: 59, daysAgo: 215,
      short: "Full-stack shop with cart, payments and admin panel.",
      description: "A production-ready MERN e-commerce starter: product catalog, cart, checkout with payment gateway integration, order tracking and an admin panel. Includes setup docs and a seed script.",
      tags: ["mern", "react", "nodejs", "ecommerce"] },
    { seller: "codecraft", name: "Next.js Blog Engine", category: "source-code", fileType: "ZIP", sizeMb: 9, price: 39, daysAgo: 170,
      short: "MDX blog with search, tags and SEO out of the box.",
      description: "A fast blog engine built with Next.js and MDX. Comes with full-text search, tags, RSS, sitemap, Open Graph images and a lighthouse score of 100. Deploy to Vercel in one click.",
      tags: ["nextjs", "blog", "mdx", "seo"] },
    { seller: "codecraft", name: "React Admin Dashboard Source", category: "source-code", fileType: "ZIP", sizeMb: 15, price: 59, discount: 45, daysAgo: 140,
      short: "React + TypeScript admin with charts, tables and auth.",
      description: "A React and TypeScript admin dashboard with authentication, role-based routes, data tables, charts and form validation. Clean folder structure and fully typed API layer.",
      tags: ["react", "typescript", "dashboard", "admin"] },
    { seller: "codecraft", name: "Express REST API Boilerplate", category: "source-code", fileType: "ZIP", sizeMb: 4, price: 24, daysAgo: 110,
      short: "Express + MongoDB API with auth, validation and tests.",
      description: "Kick-start your backend with an Express and MongoDB boilerplate: JWT auth, request validation, error handling, logging, rate limiting and a Jest test suite.",
      tags: ["express", "mongodb", "api", "nodejs"] },
    { seller: "codecraft", name: "Restaurant Website Template", category: "website-templates", fileType: "ZIP", sizeMb: 14, price: 22, daysAgo: 60,
      short: "Menu, reservations and gallery for restaurants and cafés.",
      description: "A modern restaurant website with an online menu, table reservation form, gallery and location map. Built with React and Tailwind, fully responsive.",
      tags: ["restaurant", "react", "tailwind", "business"] },
    { seller: "codecraft", name: "Chat App Source Code", category: "source-code", fileType: "ZIP", sizeMb: 18, price: 49, daysAgo: 5, status: "rejected",
      rejectionReason: "Preview images do not show the actual app. Please add real screenshots.",
      short: "Real-time chat with Socket.io, rooms and file sharing.",
      description: "A real-time chat application built with Socket.io, React and Node.js. Supports private and group rooms, typing indicators, read receipts and file sharing.",
      tags: ["socketio", "chat", "react", "realtime"] },

    // Pixel Pulse Studio: graphics and illustrations
    { seller: "pulse", name: "Line Icons Mega Pack", category: "graphics", fileType: "SVG", sizeMb: 6, price: 15, daysAgo: 210,
      short: "2,000 pixel-perfect line icons in 24 categories.",
      description: "2,000 hand-crafted line icons on a 24px grid, in SVG, with editable strokes. Covers business, e-commerce, media, devices, weather and more. Includes a Figma library.",
      tags: ["icons", "svg", "line", "ui"] },
    { seller: "pulse", name: "Device Mockups Bundle", category: "graphics", fileType: "PSD", sizeMb: 420, price: 32, discount: 26, daysAgo: 175,
      short: "40 photorealistic iPhone, MacBook and iPad mockups.",
      description: "Show off your designs with 40 high-resolution device mockups. Smart-object layers let you drop in a screenshot and export in seconds. Includes changeable backgrounds and shadows.",
      tags: ["mockup", "psd", "devices", "presentation"] },
    { seller: "pulse", name: "Abstract Gradient Backgrounds", category: "graphics", fileType: "PNG", sizeMb: 250, price: 9, daysAgo: 160,
      short: "50 high-resolution gradient backgrounds in 6K.",
      description: "50 abstract gradient backgrounds in 6K resolution, perfect for websites, presentations and social media. Delivered as PNG with matching colour palettes.",
      tags: ["backgrounds", "gradient", "abstract", "wallpaper"] },
    { seller: "pulse", name: "Remote Work Illustrations", category: "illustrations", fileType: "AI", sizeMb: 35, price: 29, daysAgo: 130,
      short: "30 vector illustrations about remote teams.",
      description: "30 colourful vector illustrations of remote work, meetings and collaboration. Editable in Illustrator and Figma, with an easy colour-swap palette.",
      tags: ["illustration", "vector", "remote", "people"] },
    { seller: "pulse", name: "Hand-drawn Doodle Pack", category: "illustrations", fileType: "SVG", sizeMb: 10, price: 12, discount: 9, daysAgo: 100,
      short: "300 hand-drawn doodles, arrows and shapes.",
      description: "Add a personal touch with 300 hand-drawn doodles: arrows, underlines, shapes and icons. Vector SVG files that scale to any size.",
      tags: ["doodle", "hand-drawn", "svg", "creative"] },
    { seller: "pulse", name: "3D Character Illustration Set", category: "illustrations", fileType: "PNG", sizeMb: 180, price: 39, daysAgo: 45,
      short: "24 3D characters in different poses, 4K PNG.",
      description: "24 friendly 3D characters rendered in 4K with transparent backgrounds. Great for landing pages, onboarding screens and presentations.",
      tags: ["3d", "characters", "illustration", "png"] },
    { seller: "pulse", name: "Retro Poster Templates", category: "graphics", fileType: "PSD", sizeMb: 95, price: 16, daysAgo: 200, status: "archived",
      short: "12 retro-style event poster templates.",
      description: "12 retro poster templates for concerts and events. Fully layered PSD files with editable text and colours.",
      tags: ["poster", "retro", "psd", "print"] },

    // Inkwell Press: e-books and presentations
    { seller: "inkwell", name: "Freelancing Success Guide", category: "e-books", fileType: "PDF", sizeMb: 5, price: 9, daysAgo: 205,
      short: "From first client to a full-time freelance career.",
      description: "A 140-page practical guide to freelancing: building a portfolio, pricing your work, finding clients on marketplaces, writing proposals and managing projects.",
      tags: ["freelancing", "career", "ebook", "business"] },
    { seller: "inkwell", name: "JavaScript Interview Handbook", category: "e-books", fileType: "PDF", sizeMb: 7, price: 12, discount: 10, daysAgo: 165,
      short: "200 JavaScript interview questions with clear answers.",
      description: "Prepare for frontend interviews with 200 JavaScript questions, from closures and the event loop to async patterns and performance. Each answer includes code examples.",
      tags: ["javascript", "interview", "ebook", "career"] },
    { seller: "inkwell", name: "UX Writing Essentials", category: "e-books", fileType: "EPUB", sizeMb: 3, price: 8, daysAgo: 125,
      short: "Write clear microcopy for apps and websites.",
      description: "A short, practical e-book on UX writing: buttons, error messages, empty states and onboarding. Includes before-and-after examples from real products.",
      tags: ["ux", "writing", "ebook", "design"] },
    { seller: "inkwell", name: "Startup Pitch Deck Template", category: "presentation-templates", fileType: "PPTX", sizeMb: 28, price: 19, discount: 15, daysAgo: 145,
      short: "25 investor-ready slides for your startup pitch.",
      description: "A 25-slide pitch deck built on the structure investors expect: problem, solution, market, traction, business model, team and ask. Fully editable in PowerPoint and Google Slides.",
      tags: ["pitch", "startup", "powerpoint", "investor"] },
    { seller: "inkwell", name: "Minimal Business Keynote", category: "presentation-templates", fileType: "KEY", sizeMb: 40, price: 18, daysAgo: 40,
      short: "60 clean slides for business presentations.",
      description: "A minimal Keynote template with 60 slides, charts, timelines and device mockups. Light and dark versions included.",
      tags: ["keynote", "business", "minimal", "slides"] },
    { seller: "inkwell", name: "Product Launch Slides", category: "presentation-templates", fileType: "PPTX", sizeMb: 22, price: 14, daysAgo: 2, status: "pending",
      short: "Present your next product launch with 30 bold slides.",
      description: "30 bold slides for product launches and demo days: roadmap, feature highlights, pricing and comparison tables. Editable in PowerPoint and Google Slides.",
      tags: ["launch", "product", "powerpoint", "marketing"] },
];

/* ---------- Seeding ---------- */

/* ---------- Orders and reviews ---------- */

interface DemoOrder {
    buyer: string;
    daysAgo: number;
    status: OrderStatus;
    /** Product names; must be approved products created before the order. */
    items: string[];
    /** Download history per product name: how often, and when last (days ago). Paid orders only. */
    downloads?: Record<string, { count: number; daysAgo: number }>;
}

interface DemoReview {
    buyer: string;
    product: string;
    rating: number;
    comment: string;
    daysAgo: number;
}

// Sadia has no orders (a buyer who hasn't purchased anything yet).
// Some paid items have no review, so a demo buyer can still try writing one.
const ORDERS: DemoOrder[] = [
    // Older history (1–7 months ago) so seller and admin charts have several months of real orders.
    { buyer: "nabil", daysAgo: 205, status: "paid", items: ["Nova Dashboard UI Kit"] },
    { buyer: "mitu", daysAgo: 195, status: "paid", items: ["Line Icons Mega Pack", "Freelancing Success Guide"] },
    { buyer: "karim", daysAgo: 185, status: "paid", items: ["Line Icons Mega Pack"] },
    { buyer: "rahim", daysAgo: 175, status: "paid", items: ["Bloom Mobile App UI Kit"] },
    { buyer: "fatima", daysAgo: 165, status: "paid", items: ["Next.js Blog Engine"] },
    { buyer: "nabil", daysAgo: 160, status: "paid", items: ["MERN E-commerce Starter"] },
    { buyer: "mitu", daysAgo: 150, status: "paid", items: ["Device Mockups Bundle"] },
    { buyer: "tanvir", daysAgo: 148, status: "paid", items: ["Launchpad SaaS Landing Page"] },
    { buyer: "karim", daysAgo: 135, status: "paid", items: ["React Admin Dashboard Source"] },
    { buyer: "rahim", daysAgo: 126, status: "paid", items: ["Remote Work Illustrations"] },
    { buyer: "fatima", daysAgo: 122, status: "paid", items: ["Nova Dashboard UI Kit"] },
    { buyer: "mitu", daysAgo: 118, status: "paid", items: ["Folio Portfolio Template"] },
    { buyer: "karim", daysAgo: 105, status: "paid", items: ["Express REST API Boilerplate"] },
    { buyer: "arif", daysAgo: 96, status: "paid", items: ["Hand-drawn Doodle Pack"] },
    { buyer: "nabil", daysAgo: 95, status: "paid", items: ["Bloom Mobile App UI Kit"] },
    { buyer: "nabil", daysAgo: 90, status: "cancelled", items: ["Folio Portfolio Template"] },
    { buyer: "arif", daysAgo: 88, status: "paid", items: ["JavaScript Interview Handbook"] },
    { buyer: "karim", daysAgo: 75, status: "paid", items: ["Startup Pitch Deck Template"] },
    { buyer: "mitu", daysAgo: 70, status: "paid", items: ["UX Writing Essentials"] },
    { buyer: "nabil", daysAgo: 58, status: "paid", items: ["Restaurant Website Template"] },
    { buyer: "mitu", daysAgo: 57, status: "failed", items: ["Restaurant Website Template"] },
    { buyer: "karim", daysAgo: 52, status: "paid", items: ["Launchpad SaaS Landing Page"] },

    { buyer: "rahim", daysAgo: 45, status: "paid", items: ["Nova Dashboard UI Kit", "Line Icons Mega Pack"],
      downloads: { "Nova Dashboard UI Kit": { count: 3, daysAgo: 4 }, "Line Icons Mega Pack": { count: 1, daysAgo: 44 } } },
    { buyer: "rahim", daysAgo: 20, status: "paid", items: ["MERN E-commerce Starter"], downloads: { "MERN E-commerce Starter": { count: 2, daysAgo: 1 } } },
    { buyer: "rahim", daysAgo: 6, status: "paid", items: ["JavaScript Interview Handbook"] },
    { buyer: "fatima", daysAgo: 42, status: "paid", items: ["Device Mockups Bundle", "Abstract Gradient Backgrounds"],
      downloads: { "Device Mockups Bundle": { count: 2, daysAgo: 9 } } },
    { buyer: "fatima", daysAgo: 25, status: "paid", items: ["Remote Work Illustrations"] },
    { buyer: "fatima", daysAgo: 10, status: "paid", items: ["Hand-drawn Doodle Pack"], downloads: { "Hand-drawn Doodle Pack": { count: 1, daysAgo: 10 } } },
    { buyer: "tanvir", daysAgo: 48, status: "paid", items: ["Next.js Blog Engine"] },
    { buyer: "tanvir", daysAgo: 15, status: "paid", items: ["Express REST API Boilerplate", "Folio Portfolio Template"],
      downloads: { "Express REST API Boilerplate": { count: 4, daysAgo: 2 } } },
    { buyer: "tanvir", daysAgo: 8, status: "failed", items: ["React Admin Dashboard Source"] },
    { buyer: "arif", daysAgo: 35, status: "paid", items: ["Startup Pitch Deck Template", "Freelancing Success Guide"] },
    { buyer: "arif", daysAgo: 30, status: "paid", items: ["React Admin Dashboard Source", "Nova Dashboard UI Kit"],
      downloads: { "React Admin Dashboard Source": { count: 1, daysAgo: 29 } } },
    { buyer: "arif", daysAgo: 12, status: "paid", items: ["Launchpad SaaS Landing Page"] },
    { buyer: "arif", daysAgo: 3, status: "cancelled", items: ["Bloom Mobile App UI Kit"] },
];

const REVIEWS: DemoReview[] = [
    { buyer: "rahim", product: "Nova Dashboard UI Kit", rating: 5, daysAgo: 40,
      comment: "The components are well organised and the auto-layout actually works. I rebuilt our admin panel screens in two days." },
    { buyer: "rahim", product: "Line Icons Mega Pack", rating: 4, daysAgo: 38,
      comment: "Consistent stroke width across every icon. A few e-commerce icons are missing, but for the price it's great." },
    { buyer: "rahim", product: "JavaScript Interview Handbook", rating: 5, daysAgo: 4,
      comment: "Clear explanations of closures, the event loop and promises. Helped me prepare for two interviews last week." },
    { buyer: "fatima", product: "Device Mockups Bundle", rating: 5, daysAgo: 38,
      comment: "Smart objects are easy to replace and the shadows look realistic. My client presentations look far more professional now." },
    { buyer: "fatima", product: "Abstract Gradient Backgrounds", rating: 4, daysAgo: 37,
      comment: "Beautiful colours and high resolution. I'd love a few darker variations in the next update." },
    { buyer: "fatima", product: "Remote Work Illustrations", rating: 4, daysAgo: 20,
      comment: "Friendly style that fits our onboarding pages. The SVGs are clean and easy to recolour." },
    { buyer: "tanvir", product: "Next.js Blog Engine", rating: 4, daysAgo: 44,
      comment: "Solid starting point with MDX and SEO already set up. The setup guide could explain deployment in more detail." },
    { buyer: "tanvir", product: "Express REST API Boilerplate", rating: 5, daysAgo: 12,
      comment: "Clean folder structure, validation and error handling done right. Saved me a lot of setup time on a client project." },
    { buyer: "tanvir", product: "Folio Portfolio Template", rating: 3, daysAgo: 11,
      comment: "Looks nice, but I had to fix a few spacing issues on small screens. Decent value overall." },
    { buyer: "arif", product: "Startup Pitch Deck Template", rating: 5, daysAgo: 33,
      comment: "The slide structure follows what investors expect. I only changed the colours and added our numbers." },
    { buyer: "arif", product: "Freelancing Success Guide", rating: 4, daysAgo: 31,
      comment: "Practical advice on pricing and finding first clients. Short, but every chapter is useful." },
    { buyer: "arif", product: "React Admin Dashboard Source", rating: 4, daysAgo: 27,
      comment: "Charts, tables and auth pages are all there and the code is readable. Dependencies needed a small update." },
    { buyer: "arif", product: "Nova Dashboard UI Kit", rating: 5, daysAgo: 26,
      comment: "Best dashboard kit I've used. Dark mode is properly designed, not just inverted colours." },
    { buyer: "arif", product: "Launchpad SaaS Landing Page", rating: 5, daysAgo: 9,
      comment: "Fast, responsive and easy to customise. Our landing page was live the same afternoon." },
];

const DAY = 24 * 60 * 60 * 1000;
const image = (seed: string, n: number) => `https://picsum.photos/seed/${seed}-${n}/1200/800`;
const users = db.collection("user");

/** Creates the account through Better Auth if it is missing, then sets the demo role and profile. */
async function ensureUser(user: DemoUser): Promise<string> {
    let doc = await users.findOne({ email: user.email });
    if (doc === null) {
        await auth.api.signUpEmail({ body: { name: user.name, email: user.email, password: user.password, image: user.image } });
        doc = await users.findOne({ email: user.email });
        if (doc === null) throw new Error(`Could not create ${user.email}`);
    }
    const app = user.application;
    const submittedAt = app ? new Date(Date.now() - app.daysAgo * DAY) : null;
    const sellerApplication = app
        ? {
              storeName: app.storeName,
              storeDescription: app.storeDescription,
              phone: user.phone ?? "+8801700000000",
              portfolioUrl: null,
              categories: app.categories,
              status: app.status,
              rejectionReason: app.reason ?? null,
              submittedAt,
              reviewedAt: app.status === "pending" ? null : new Date(submittedAt!.getTime() + DAY),
              reviewedBy: app.status === "pending" ? null : "seed",
          }
        : null;
    await users.updateOne(
        { _id: doc._id },
        {
            $set: {
                role: user.role,
                status: "active",
                name: user.name,
                image: user.image,
                bio: user.bio ?? null,
                phone: user.phone ?? null,
                sellerApplication,
                // A believable join date: before the account's application, products and orders.
                createdAt: new Date(Date.now() - user.joinedDaysAgo * DAY),
                // Products are recreated with new ids on every run, so old cart lines would be dead.
                cart: [],
            },
        }
    );
    return String(doc._id);
}

await client.connect();
await Promise.all([createProductIndexes(), createOrderIndexes(), createPaymentIndexes(), createReviewIndexes()]);

const categories = new Map((await categoryCollection.find({ isActive: true }).toArray()).map((c) => [c.slug, c]));
if (categories.size === 0) throw new Error("No categories. Run `npm run seed:categories` first.");

const ids = new Map<string, string>();
for (const user of USERS) ids.set(user.key, await ensureUser(user));
// Applications were decided by the demo admin, whose id is only known once every account exists.
await users.updateMany({ "sellerApplication.reviewedBy": "seed" }, { $set: { "sellerApplication.reviewedBy": ids.get("admin")! } });

// Sign-up opens a session; demo accounts start signed out.
const demoUserIds = [...ids.values()];
await db.collection("session").deleteMany({ userId: { $in: [...demoUserIds, ...demoUserIds.map((id) => new ObjectId(id))] } });

const sellerIds = USERS.filter((u) => u.role === "seller").map((u) => ids.get(u.key)!);
const buyerIds = USERS.filter((u) => u.role === "buyer").map((u) => ids.get(u.key)!);

// Remove the old demo products together with every order and review that points at them,
// plus the demo buyers' own orders and reviews, so nothing is left orphaned.
const oldProductIds = (await productCollection.find({ sellerId: { $in: sellerIds } }, { projection: { _id: 1 } }).toArray()).map((p) => p._id);
const oldOrderIds = (
    await orderCollection.find({ $or: [{ buyerId: { $in: buyerIds } }, { "items.productId": { $in: oldProductIds } }] }, { projection: { _id: 1 } }).toArray()
).map((o) => o._id);
await paymentCollection.deleteMany({ $or: [{ orderId: { $in: oldOrderIds } }, { buyerId: { $in: buyerIds } }] });
await orderCollection.deleteMany({ _id: { $in: oldOrderIds } });
await reviewCollection.deleteMany({ $or: [{ buyerId: { $in: buyerIds } }, { productId: { $in: oldProductIds } }] });
const removed = await productCollection.deleteMany({ sellerId: { $in: sellerIds } });

const now = Date.now();
const products: Product[] = PRODUCTS.map((p) => {
    const category = categories.get(p.category);
    if (!category) throw new Error(`Unknown category ${p.category}`);
    const seller = USERS.find((u) => u.key === p.seller)!;
    const slug = `${toSlug(p.name)}-${randomBytes(3).toString("hex")}`;
    const created = new Date(now - p.daysAgo * DAY);

    return {
        _id: new ObjectId(),
        slug,
        name: p.name,
        sellerId: ids.get(p.seller)!,
        sellerName: seller.name,
        category: { id: category._id, name: category.name, slug: category.slug },
        shortDescription: p.short,
        description: p.description,
        thumbnail: image(slug, 0),
        previewImages: [1, 2, 3].map((n) => image(slug, n)),
        // Demo products share one small real file served by the client (client/public/demo-downloads),
        // so downloads work end to end. Real products use the seller's own file link.
        file: { storageKey: DEMO_FILE_URL, fileType: p.fileType, fileSize: p.sizeMb * 1024 * 1024 },
        price: { amount: Math.round(p.price * 100), currency: "USD" },
        discountPrice: p.discount ? { amount: Math.round(p.discount * 100), currency: "USD" } : null,
        tags: p.tags,
        status: p.status ?? "approved",
        rejectionReason: p.rejectionReason ?? null,
        // Every decided product was reviewed by the demo admin a day after it was listed.
        reviewedBy: (p.status ?? "approved") === "pending" ? null : ids.get("admin")!,
        reviewedAt: (p.status ?? "approved") === "pending" ? null : new Date(created.getTime() + DAY),
        totalSales: 0,
        rating: { average: 0, count: 0 },
        deletedAt: null,
        createdAt: created,
        updatedAt: created,
    };
});
await productCollection.insertMany(products);

/* ---------- Orders ---------- */

const productByName = new Map(products.map((p) => [p.name, p]));
const finalPriceOf = (p: Product) => p.discountPrice ?? p.price;

function boughtProduct(name: string, orderDate: Date): Product {
    const product = productByName.get(name);
    if (!product) throw new Error(`Unknown product in demo order: ${name}`);
    if (product.status !== "approved") throw new Error(`Demo order uses a product that isn't approved: ${name}`);
    if (product.createdAt > orderDate) throw new Error(`Demo order for ${name} is dated before the product existed`);
    return product;
}

function downloadsOf(o: DemoOrder, name: string, orderDate: Date): { downloadCount?: number; lastDownloadedAt?: Date } {
    const record = o.downloads?.[name];
    if (!record) return {};
    if (o.status !== "paid") throw new Error(`Demo downloads on an unpaid order: ${name}`);
    const daysBack = new Date(now - record.daysAgo * DAY);
    if (daysBack < orderDate) throw new Error(`Demo download for ${name} is dated before its purchase`);
    // A download on the day of purchase lands two hours after payment (paid one minute after the order).
    const last = new Date(Math.max(daysBack.getTime(), orderDate.getTime() + 2 * 60 * 60_000));
    return { downloadCount: record.count, lastDownloadedAt: last };
}

const orders: Order[] = ORDERS.map((o, index) => {
    const createdAt = new Date(now - o.daysAgo * DAY);
    const items = o.items.map((name) => boughtProduct(name, createdAt));
    const paid = o.status === "paid";
    const tranId = `SEED-${randomBytes(6).toString("hex").toUpperCase()}`;
    return {
        _id: new ObjectId(),
        buyerId: ids.get(o.buyer)!,
        items: items.map((p) => {
            const price = finalPriceOf(p);
            const commission = Math.round(price.amount * COMMISSION_RATE);
            return {
                productId: p._id,
                sellerId: p.sellerId,
                titleSnapshot: p.name,
                priceSnapshot: price,
                commission: { amount: commission, currency: price.currency },
                sellerEarning: { amount: price.amount - commission, currency: price.currency },
                ...downloadsOf(o, p.name, createdAt),
            };
        }),
        subtotal: { amount: items.reduce((sum, p) => sum + p.price.amount, 0), currency: "USD" },
        discount: { amount: items.reduce((sum, p) => sum + p.price.amount - finalPriceOf(p).amount, 0), currency: "USD" },
        total: { amount: items.reduce((sum, p) => sum + finalPriceOf(p).amount, 0), currency: "USD" },
        commissionRate: COMMISSION_RATE,
        status: o.status,
        idempotencyKey: `seed-${index + 1}`,
        payment: {
            provider: "sslcommerz",
            tranId,
            gatewayUrl: null,
            valId: paid ? `SEEDVAL${index + 1}` : null,
            verifiedAt: paid ? new Date(createdAt.getTime() + 60_000) : null,
        },
        paidAt: paid ? new Date(createdAt.getTime() + 60_000) : null,
        createdAt,
        updatedAt: createdAt,
    };
});
await orderCollection.insertMany(orders);

/* ---------- Payments (one SSLCommerz transaction per order) ---------- */

/** Demo exchange rate for the BDT settlement figures. */
const BDT_PER_USD = 122;
const CARDS = ["VISA-Dutch Bangla", "MASTER-BRAC Bank", "BKASH-BKash", "NAGAD-Nagad", "VISA-City Bank"];

const payments: Payment[] = orders.map((order, index) => {
    const buyer = USERS.find((u) => ids.get(u.key) === order.buyerId)!;
    const opened = new Date(order.createdAt.getTime() + 2_000);
    const base = {
        _id: new ObjectId(),
        orderId: order._id,
        buyerId: order.buyerId,
        buyerName: buyer.name,
        buyerEmail: buyer.email,
        gateway: "SSLCommerz" as const,
        tranId: order.payment.tranId,
        amount: order.total,
        sessionKey: `SEEDSESSION${index + 1}`,
        createdAt: order.createdAt,
    };
    if (order.status === "paid") {
        const settled = Math.round(order.total.amount * BDT_PER_USD);
        return {
            ...base,
            status: "paid",
            validation: {
                valId: order.payment.valId!,
                gatewayStatus: "VALID",
                bankTranId: `SEEDBANK${index + 1}`,
                cardType: CARDS[index % CARDS.length]!,
                cardBrand: CARDS[index % CARDS.length]!.startsWith("MASTER") ? "MASTERCARD" : CARDS[index % CARDS.length]!.includes("VISA") ? "VISA" : "MOBILEBANKING",
                cardIssuer: null,
                cardIssuerCountry: "Bangladesh",
                chargedAmount: order.total,
                settledAmount: { amount: settled, currency: "BDT" },
                storeAmount: { amount: Math.round(settled * 0.975), currency: "BDT" },
                currencyRate: BDT_PER_USD,
                riskLevel: "0",
                riskTitle: "Safe",
                gatewayTranDate: null,
                validatedAt: order.paidAt!,
            },
            failureReason: null,
            events: [
                { type: "session_opened", at: opened, note: null },
                { type: "success", at: order.paidAt!, note: null },
            ],
            updatedAt: order.paidAt!,
        };
    }
    const failed = order.status === "failed";
    const reason = failed ? "Card declined by the issuing bank." : "Cancelled by the buyer.";
    const closedAt = new Date(order.createdAt.getTime() + 90_000);
    return {
        ...base,
        status: failed ? "failed" : "cancelled",
        validation: null,
        failureReason: reason,
        events: [
            { type: "session_opened", at: opened, note: null },
            { type: failed ? "fail" : "cancel", at: closedAt, note: reason },
        ],
        updatedAt: closedAt,
    };
});
await paymentCollection.insertMany(payments);

/* ---------- Reviews (only for products the buyer paid for) ---------- */

const reviews: Review[] = REVIEWS.map((r) => {
    const product = productByName.get(r.product);
    if (!product) throw new Error(`Unknown product in demo review: ${r.product}`);
    const buyer = USERS.find((u) => u.key === r.buyer)!;
    const buyerId = ids.get(r.buyer)!;
    const order = orders.find((o) => o.buyerId === buyerId && o.status === "paid" && o.items.some((i) => i.productId.equals(product._id)));
    if (!order) throw new Error(`${buyer.name} reviews ${r.product} without a paid order`);
    const createdAt = new Date(now - r.daysAgo * DAY);
    if (createdAt < order.createdAt) throw new Error(`Review of ${r.product} by ${buyer.name} is dated before the purchase`);
    return {
        _id: new ObjectId(),
        productId: product._id,
        buyerId,
        buyerName: buyer.name,
        buyerImage: buyer.image,
        rating: r.rating,
        comment: r.comment,
        createdAt,
        updatedAt: createdAt,
    };
});
await reviewCollection.insertMany(reviews);

/* ---------- Sales counts and ratings, calculated from the data above ---------- */

const sales = await orderCollection
    .aggregate<{ _id: ObjectId; count: number }>([
        { $match: { status: "paid", "items.productId": { $in: products.map((p) => p._id) } } },
        { $unwind: "$items" },
        { $group: { _id: "$items.productId", count: { $sum: 1 } } },
    ])
    .toArray();
const ratings = await reviewCollection
    .aggregate<{ _id: ObjectId; average: number; count: number }>([
        { $match: { productId: { $in: products.map((p) => p._id) } } },
        { $group: { _id: "$productId", average: { $avg: "$rating" }, count: { $sum: 1 } } },
    ])
    .toArray();
await productCollection.bulkWrite([
    ...sales.map((s) => ({ updateOne: { filter: { _id: s._id }, update: { $set: { totalSales: s.count } } } })),
    ...ratings.map((r) => ({
        updateOne: { filter: { _id: r._id }, update: { $set: { rating: { average: Math.round(r.average * 10) / 10, count: r.count } } } },
    })),
]);

const byStatus = products.reduce<Record<string, number>>((acc, p) => ({ ...acc, [p.status]: (acc[p.status] ?? 0) + 1 }), {});
console.log(`Users: ${USERS.length} demo accounts ready.`);
console.log(`Products: ${products.length} created (${removed.deletedCount} old demo products replaced).`, byStatus);
const byOrderStatus = orders.reduce<Record<string, number>>((acc, o) => ({ ...acc, [o.status]: (acc[o.status] ?? 0) + 1 }), {});
console.log(`Orders: ${orders.length} created.`, byOrderStatus);
console.log(`Payments: ${payments.length} SSLCommerz records (one per order).`);
console.log(`Reviews: ${reviews.length} created on ${ratings.length} products.`);
console.log("\nDemo logins:");
for (const role of ["admin", "seller", "buyer"] as const) {
    const first = USERS.find((u) => u.role === role)!;
    console.log(`  ${role.padEnd(6)} ${first.email}  /  ${first.password}`);
}

await client.close();
