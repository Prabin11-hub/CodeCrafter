import { Response } from "express";
import prisma from "../config/prisma.js";
import { AuthRequest } from "../middleware/auth.Middleware.js";

export const getMyWallet = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const wallet = await prisma.wallet.findUnique({
      where: {
        userId: req.userId,
      },
    });

    if (!wallet) {
      return res.status(404).json({
        success: false,
        message: "Wallet not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Wallet fetched successfully",
      data: {
        wallet,
      },
    });
  } catch (error) {
    console.error("Get wallet error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch wallet",
    });
  }
};


/*
 * DEVELOPMENT ONLY
 *
 * Adds test money to the authenticated user's wallet.
 *
 * This endpoint must NOT be available in production.
 */
export const fundDevelopmentWallet = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    if (process.env.NODE_ENV === "production") {
      return res.status(403).json({
        success: false,
        message: "Development wallet funding is disabled in production",
      });
    }

    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const { amount } = req.body;

    const fundAmount = Number(amount);

    if (!Number.isFinite(fundAmount) || fundAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Amount must be greater than 0",
      });
    }

    const wallet = await prisma.wallet.findUnique({
      where: {
        userId: req.userId,
      },
    });

    if (!wallet) {
      return res.status(404).json({
        success: false,
        message: "Wallet not found",
      });
    }

    if (wallet.status !== "ACTIVE") {
      return res.status(400).json({
        success: false,
        message: "Wallet is not active",
      });
    }

    const updatedWallet = await prisma.wallet.update({
      where: {
        id: wallet.id,
      },
      data: {
        balance: {
          increment: fundAmount,
        },
      },
    });

    return res.status(200).json({
      success: true,
      message: "Development wallet funded successfully",
      data: {
        wallet: updatedWallet,
      },
    });
  } catch (error) {
    console.error("Fund development wallet error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fund development wallet",
    });
  }
};