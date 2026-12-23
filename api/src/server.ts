import app from './app.ts';
import { connectToMongoDB, disconnectFromMongoDB } from './config/db.ts';
import { env } from './config/env.ts';
import { createOrderIndexes, createPaymentIndexes } from './modules/payment/payment.model.ts';
import { expireStalePayments } from './modules/payment/payment.service.ts';
import { createReviewIndexes } from './modules/review/review.model.ts';
import { createCategoryIndexes } from './modules/category/category.model.ts';
import { createProductIndexes } from './modules/catalog/catalog.model.ts';
import { createSellerApplicationIndexes } from './modules/seller/seller.model.ts';

// Connect first so no request reaches a handler before MongoDB is ready;
// exit if the database is unreachable instead of serving errors.
try {
    await connectToMongoDB();
    console.log('You successfully connected to MongoDB!');
    // Indexes back uniqueness rules and frequent queries (brief: Challenge 3).
    await Promise.all([
        createCategoryIndexes(),
        createProductIndexes(),
        createOrderIndexes(),
        createPaymentIndexes(),
        createReviewIndexes(),
        createSellerApplicationIndexes(),
    ]);
    app.listen(env.port, () => console.log(`PixelMart API listening on port ${env.port}`));

    // Close checkouts abandoned on the payment page (every 10 minutes, and once now).
    const sweep = () =>
        void expireStalePayments()
            .then((count) => count > 0 && console.log(`Closed ${count} abandoned checkout(s).`))
            .catch((err) => console.error('Stale payment sweep failed:', err instanceof Error ? err.message : err));
    sweep();
    setInterval(sweep, 10 * 60 * 1000).unref();
} catch (err) {
    console.error('Could not connect to MongoDB:', err instanceof Error ? err.message : err);
    process.exit(1);
}

const shutdown = async () => {
    await disconnectFromMongoDB();
    process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
