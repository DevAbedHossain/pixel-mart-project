import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import router from './routes/index.ts';
import { env } from './config/env.ts';
import { authHandler } from './modules/identity/auth.ts';
import { startup } from './config/startup.ts';

const app: Express = express();

// Every response carries a request id for correlation (MONITORING_AND_LOGGING.md).
app.use((req: Request, res: Response, next: NextFunction) => {
    const incoming = req.header('X-Request-Id');
    res.locals.requestId = incoming && incoming.trim() !== '' ? incoming : `req_${Date.now().toString(36)}`;
    res.setHeader('X-Request-Id', res.locals.requestId);
    next();
});

app.use(cors({ origin: env.client_origin, credentials: true }));

// MongoDB connection and indexes, once per process. Already done at boot locally (server.ts);
// on Vercel the first request waits for it. A failure becomes the standard 500 envelope.
app.use((req: Request, res: Response, next: NextFunction) => {
    startup().then(() => next(), next);
});

// Better Auth owns /api/auth/* (sign-up, sign-in, sign-out, get-session).
// Mounted before the body parsers so it reads the raw request body itself.
app.use('/api/auth', authHandler);

app.use(express.urlencoded({ extended: true }));

app.use(express.json());

app.use('/api/v1', router);

app.get('/', (req: Request, res: Response) => {
    res.send('PixelMart API is running');
});

// Unknown routes get the standard error envelope (API_STANDARDS.md section 3).
app.use((req: Request, res: Response) => {
    res.status(404).send({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Route not found.', requestId: res.locals.requestId },
    });
});

// Envelope-shaped JSON errors; the last registered handler (ERROR_HANDLING.md).
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
        next(err);
        return;
    }

    const isParseFailure =
        typeof err === 'object' && err !== null && (err as { type?: string }).type === 'entity.parse.failed';

    const status = isParseFailure ? 400 : 500;
    const code = isParseFailure ? 'VALIDATION_ERROR' : 'INTERNAL_ERROR';
    const message = isParseFailure ? 'Request body is not valid JSON.' : 'Something went wrong. Please try again.';

    if (!isParseFailure) {
        console.error(err);
    }

    res.status(status).send({
        success: false,
        error: {
            code,
            message,
            requestId: typeof res.locals?.requestId === 'string' ? res.locals.requestId : 'req_unknown',
        },
    });
});

export default app;
