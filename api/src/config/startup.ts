import { connectToMongoDB } from './db.ts';
import { createOrderIndexes, createPaymentIndexes } from '../modules/payment/payment.model.ts';
import { expireStalePayments } from '../modules/payment/payment.service.ts';
import { createReviewIndexes } from '../modules/review/review.model.ts';
import { createCategoryIndexes } from '../modules/category/category.model.ts';
import { createProductIndexes } from '../modules/catalog/catalog.model.ts';
import { createSellerApplicationIndexes } from '../modules/seller/seller.model.ts';

/** Closes checkouts abandoned on the payment page. */
export const sweepStalePayments = () =>
    expireStalePayments()
        .then((count) => count > 0 && console.log(`Closed ${count} abandoned checkout(s).`))
        .catch((err) => console.error('Stale payment sweep failed:', err instanceof Error ? err.message : err));

let ready: Promise<void> | null = null;

/**
 * One-time start-up work: connect to MongoDB and create indexes (brief: Challenge 3).
 * Runs once per process: at boot locally (server.ts), and on the first request on Vercel,
 * where the exported app is run without server.ts. A failed attempt is retried on the next call.
 */
export function startup(): Promise<void> {
    ready ??= (async () => {
        await connectToMongoDB();
        await Promise.all([
            createCategoryIndexes(),
            createProductIndexes(),
            createOrderIndexes(),
            createPaymentIndexes(),
            createReviewIndexes(),
            createSellerApplicationIndexes(),
        ]);
        void sweepStalePayments();
    })().catch((err) => {
        ready = null;
        throw err;
    });
    return ready;
}
