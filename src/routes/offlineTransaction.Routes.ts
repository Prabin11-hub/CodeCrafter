import { Router } from "express";

import {
  createOfflineTransaction,
} from "../controllers/offlineTransaction.Controller.js";

import {
  authMiddleware,
} from "../middleware/auth.Middleware.js";

const router = Router();

router.post(
  "/create",
  authMiddleware,
  createOfflineTransaction
);

export default router;