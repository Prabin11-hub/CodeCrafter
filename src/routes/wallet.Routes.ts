import { Router } from "express";
import {
  getMyWallet,
  fundDevelopmentWallet,
} from "../controllers/wallet.Controller.js";
import { authMiddleware } from "../middleware/auth.Middleware.js";

const router = Router();

// Get authenticated user's wallet
router.get("/me", authMiddleware, getMyWallet);

// Development-only wallet funding
router.post(
  "/dev/fund",
  authMiddleware,
  fundDevelopmentWallet
);

export default router;