import { Router } from "express";

import {
  generateDeviceKeys,
} from "../controllers/crypto.Controller.js";

import { authMiddleware } from "../middleware/auth.Middleware.js";

const router = Router();

// Development-only device key generation
router.post(
  "/generate-device-keys",
  authMiddleware,
  generateDeviceKeys
);

export default router;