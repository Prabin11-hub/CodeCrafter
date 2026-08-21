import { Router } from "express";

import {
  sendMoney,
  getMyTransactions,
  getTransactionById,
} from "../controllers/transaction.Controller.js";

import { authMiddleware } from "../middleware/auth.Middleware.js";

const router = Router();

router.post(
  "/send",
  authMiddleware,
  sendMoney
);

router.get(
  "/",
  authMiddleware,
  getMyTransactions
);

router.get(
  "/:transactionId",
  authMiddleware,
  getTransactionById
);

export default router;