import { Router, type Request, type Response } from 'express';
import { db } from '../config/db.ts';

const router = Router();

// EP-25: liveness + database reachability (docs/05-api-design/API_ENDPOINTS.md).
router.get('/health', async (req: Request, res: Response) => {
    try {
        await db.command({ ping: 1 });
        res.send({ success: true, data: { status: 'ok', database: 'up' } });
    } catch {
        res.status(503).send({
            success: false,
            error: {
                code: 'SERVICE_UNAVAILABLE',
                message: 'Database is unreachable.',
                requestId: res.locals.requestId,
            },
        });
    }
});

// Module routers are mounted here as they are built, e.g.:
// router.use('/products', productRouter);

export default router;
