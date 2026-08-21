import { Router } from "express";

import {
  syncTransaction,
  getSyncStatus,
} from "../controllers/sync.Controller.js";

import { authMiddleware } from "../middleware/auth.Middleware.js";

const router = Router();

// Synchronize an offline transaction
router.post(
  "/transaction",
  authMiddleware,
  syncTransaction
);

// Get synchronization status
router.get(
  "/status/:transactionId",
  authMiddleware,
  getSyncStatus
);

export default router;