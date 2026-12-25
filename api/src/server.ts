import app from './app.ts';
import { disconnectFromMongoDB } from './config/db.ts';
import { env } from './config/env.ts';
import { startup, sweepStalePayments } from './config/startup.ts';

// Local / long-running server. On Vercel the exported app runs instead (see app.ts),
// so nothing here may be required for a request to work.
if (!process.env.VERCEL) {
    // Connect first so no request reaches a handler before MongoDB is ready;
    // exit if the database is unreachable instead of serving errors.
    try {
        await startup();
        console.log('You successfully connected to MongoDB!');
        app.listen(env.port, () => console.log(`PixelMart API listening on port ${env.port}`));
        // Close checkouts abandoned on the payment page (every 10 minutes; once already at start-up).
        setInterval(() => void sweepStalePayments(), 10 * 60 * 1000).unref();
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
}

// Vercel may pick this file as the entry point; it then serves the same app.
export default app;
