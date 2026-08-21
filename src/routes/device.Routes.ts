import { Router } from "express";

import {
  registerDevice,
  getMyDevices,
  trustDevice,
  deactivateDevice,
} from "../controllers/device.Controller.js";

import { authMiddleware } from "../middleware/auth.Middleware.js";

const router = Router();

// Register device
router.post(
  "/register",
  authMiddleware,
  registerDevice
);

// Get authenticated user's devices
router.get(
  "/",
  authMiddleware,
  getMyDevices
);

// Development-only trust endpoint
router.post(
  "/trust",
  authMiddleware,
  trustDevice
);

// Deactivate device
router.patch(
  "/:deviceId/deactivate",
  authMiddleware,
  deactivateDevice
);

export default router;