import app from './app.ts';
import { connectToMongoDB, disconnectFromMongoDB } from './config/db.ts';
import { env } from './config/env.ts';
import { createOrderIndexes } from './modules/payment/payment.model.ts';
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
        createReviewIndexes(),
        createSellerApplicationIndexes(),
    ]);
    app.listen(env.port, () => console.log(`PixelMart API listening on port ${env.port}`));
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
