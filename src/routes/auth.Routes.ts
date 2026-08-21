import { Router } from "express";

import {
  register,
  login,
  getMe,
} from "../controllers/auth.Controller.js";

import { authMiddleware } from "../middleware/auth.Middleware.js";

const router = Router();

// Register
router.post("/register", register);

// Login
router.post("/login", login);

// Current logged-in user
router.get("/me", authMiddleware, getMe);

export default router;