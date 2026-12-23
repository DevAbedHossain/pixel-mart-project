import { Router } from "express";
import { verifyBuyer, verifySeller, verifyToken } from "../identity/auth.guard.ts";
import reviewController from "./review.controller.ts";

/** Mounted at /api/v1/reviews. */
export const reviewRouter = Router();

// Public: anyone can read reviews.
reviewRouter.get("/latest", reviewController.latestReviews);
reviewRouter.get("/product/:productId", reviewController.listProductReviews);

// Buyers only. Sellers and admins get 403 from verifyBuyer, so a seller can never review.
// The service also checks a paid order for the product (verified purchase).
reviewRouter.get("/me", verifyToken, verifyBuyer, reviewController.myReviews);
reviewRouter.get("/seller", verifyToken, verifySeller, reviewController.sellerReviews);
reviewRouter.get("/product/:productId/me", verifyToken, verifyBuyer, reviewController.myReviewStatus);
reviewRouter.post("/product/:productId", verifyToken, verifyBuyer, reviewController.createReview);
reviewRouter.patch("/:id", verifyToken, verifyBuyer, reviewController.updateReview);
reviewRouter.delete("/:id", verifyToken, verifyBuyer, reviewController.deleteReview);
