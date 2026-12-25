import { Router, type Request, type Response } from 'express';
import { db } from '../config/db.ts';
import { catalogRouter } from '../modules/catalog/catalog.route.ts';
import { paymentRouter } from '../modules/payment/payment.route.ts';
import { categoryRouter } from '../modules/category/category.route.ts';
import { sellerRouter } from '../modules/seller/seller.route.ts';
import { cartRouter } from '../modules/cart/cart.route.ts';
import { reviewRouter } from '../modules/review/review.route.ts';
import { purchaseRouter } from '../modules/purchase/purchase.route.ts';
import { salesRouter } from '../modules/sales/sales.route.ts';
import { adminRouter } from '../modules/admin/admin.route.ts';
import { assistantRouter } from '../modules/assistant/assistant.route.ts';
import { faqRouter } from '../modules/faq/faq.route.ts';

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

// Module routers (API_ENDPOINTS.md).
router.use('/categories', categoryRouter);
router.use('/products', catalogRouter);
router.use('/payments', paymentRouter);
router.use('/seller-applications', sellerRouter);
router.use('/cart', cartRouter);
router.use('/reviews', reviewRouter);
router.use('/purchases', purchaseRouter);
router.use('/sales', salesRouter);
router.use('/admin', adminRouter);
router.use('/assistant', assistantRouter);
router.use('/faq', faqRouter);

export default router;
