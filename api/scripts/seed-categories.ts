/**
 * Seeds the starting categories named in the brief's project overview.
 * Safe to run more than once: existing categories (matched by slug) are left unchanged.
 *
 *   npm run seed:categories
 */
import { ObjectId } from "mongodb";
import { client } from "../src/config/db.ts";
import { categoryCollection, createCategoryIndexes } from "../src/modules/category/category.model.ts";
import { toSlug } from "../src/modules/category/category.service.ts";

const CATEGORIES: { name: string; description: string }[] = [
    { name: "Website Templates", description: "Ready-made website and landing page templates." },
    { name: "UI Kits", description: "Component libraries and design systems for apps and websites." },
    { name: "Source Code", description: "Scripts, plugins, starter kits and full application source." },
    { name: "Graphics", description: "Icons, mockups, backgrounds and other graphic assets." },
    { name: "Illustrations", description: "Illustration packs and hand-drawn artwork." },
    { name: "E-books", description: "Guides, handbooks and digital books." },
    { name: "Presentation Templates", description: "Slide decks for PowerPoint, Keynote and Google Slides." },
];

await client.connect();
await createCategoryIndexes();

let inserted = 0;
for (const category of CATEGORIES) {
    const now = new Date();
    const result = await categoryCollection.updateOne(
        { slug: toSlug(category.name) },
        {
            $setOnInsert: {
                _id: new ObjectId(),
                name: category.name,
                slug: toSlug(category.name),
                description: category.description,
                isActive: true,
                createdAt: now,
                updatedAt: now,
            },
        },
        { upsert: true }
    );
    inserted += result.upsertedCount;
}

console.log(`Categories seeded: ${inserted} new, ${CATEGORIES.length - inserted} already present.`);
await client.close();
