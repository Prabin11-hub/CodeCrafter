import { Response } from "express";
import prisma from "../config/prisma.js";
import { AuthRequest } from "../middleware/auth.Middleware.js";
import { Prisma } from "@prisma/client";

/**
 * Send money from the authenticated user's wallet
 * to another user's wallet.
 */
export const sendMoney = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    // Check authentication
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const { receiverPhone, amount, description } = req.body;

    // Validate required fields
    if (!receiverPhone || amount === undefined) {
      return res.status(400).json({
        success: false,
        message: "Receiver phone and amount are required",
      });
    }

    // Validate receiver phone
    if (
      typeof receiverPhone !== "string" ||
      receiverPhone.trim().length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid receiver phone is required",
      });
    }

    const transferAmount = Number(amount);

    // Validate amount
    if (
      !Number.isFinite(transferAmount) ||
      transferAmount <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Amount must be greater than 0",
      });
    }

    // Maximum 2 decimal places
    if (
      Math.round(transferAmount * 100) !==
      transferAmount * 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Amount can have maximum 2 decimal places",
      });
    }

    // Normalize amount to 2 decimal places
    const finalAmount = Number(transferAmount.toFixed(2));

    // Find sender
    const sender = await prisma.user.findUnique({
      where: {
        id: req.userId,
      },
      include: {
        wallet: true,
      },
    });

    if (!sender || !sender.wallet) {
      return res.status(404).json({
        success: false,
        message: "Sender wallet not found",
      });
    }

    const senderWallet = sender.wallet;

    // Find receiver
    const receiver = await prisma.user.findUnique({
      where: {
        phone: receiverPhone.trim(),
      },
      include: {
        wallet: true,
      },
    });

    if (!receiver || !receiver.wallet) {
      return res.status(404).json({
        success: false,
        message: "Receiver wallet not found",
      });
    }

    const receiverWallet = receiver.wallet;

    // Prevent self-transfer
    if (sender.id === receiver.id) {
      return res.status(400).json({
        success: false,
        message: "You cannot send money to yourself",
      });
    }

    // Check sender wallet
    if (senderWallet.status !== "ACTIVE") {
      return res.status(400).json({
        success: false,
        message: "Sender wallet is not active",
      });
    }

    // Check receiver wallet
    if (receiverWallet.status !== "ACTIVE") {
      return res.status(400).json({
        success: false,
        message: "Receiver wallet is not active",
      });
    }

    // Check currency
    if (senderWallet.currency !== receiverWallet.currency) {
      return res.status(400).json({
        success: false,
        message: "Wallet currency mismatch",
      });
    }

    // Check current balance
    const senderBalance = Number(senderWallet.balance);

    if (senderBalance < finalAmount) {
      return res.status(400).json({
        success: false,
        message: "Insufficient wallet balance",
      });
    }

    // Generate unique transaction ID
    const transactionId = `TXN-${Date.now()}-${Math.random()
      .toString(36)
      .substring(2, 8)
      .toUpperCase()}`;

    /*
     * Perform the complete transfer atomically.
     *
     * If anything fails:
     * - sender balance is unchanged
     * - receiver balance is unchanged
     * - transaction is not created
     */
    const result = await prisma.$transaction(
      async (tx: Prisma.TransactionClient) => {
        // Re-check sender wallet inside transaction
        const currentSenderWallet =
          await tx.wallet.findUnique({
            where: {
              id: senderWallet.id,
            },
          });

        if (!currentSenderWallet) {
          throw new Error("Sender wallet not found");
        }

        if (currentSenderWallet.status !== "ACTIVE") {
          throw new Error("Sender wallet is not active");
        }

        const currentSenderBalance = Number(
          currentSenderWallet.balance
        );

        if (currentSenderBalance < finalAmount) {
          throw new Error("Insufficient wallet balance");
        }

        // Deduct sender balance
        const updatedSenderWallet =
          await tx.wallet.update({
            where: {
              id: senderWallet.id,
            },
            data: {
              balance: {
                decrement: finalAmount,
              },
            },
          });

        // Add receiver balance
        await tx.wallet.update({
          where: {
            id: receiverWallet.id,
          },
          data: {
            balance: {
              increment: finalAmount,
            },
          },
        });

        // Create transaction record
        const createdTransaction =
          await tx.transaction.create({
            data: {
              transactionId,

              senderId: sender.id,
              receiverId: receiver.id,

              senderWalletId: senderWallet.id,
              receiverWalletId: receiverWallet.id,

              amount: finalAmount,
              currency: senderWallet.currency,

              type: "ONLINE",
              status: "COMPLETED",

              description:
                typeof description === "string" &&
                description.trim().length > 0
                  ? description.trim()
                  : null,

              completedAt: new Date(),
            },
          });

        return {
          transaction: createdTransaction,
          senderBalance: updatedSenderWallet.balance,
        };
      }
    );

    return res.status(200).json({
      success: true,
      message: "Money sent successfully",
      data: {
        transaction: result.transaction,
        senderBalance: result.senderBalance,
      },
    });
  } catch (error) {
    console.error("Send money error:", error);

    if (
      error instanceof Error &&
      error.message === "Insufficient wallet balance"
    ) {
      return res.status(400).json({
        success: false,
        message: "Insufficient wallet balance",
      });
    }

    if (
      error instanceof Error &&
      error.message === "Sender wallet is not active"
    ) {
      return res.status(400).json({
        success: false,
        message: "Sender wallet is not active",
      });
    }

    if (
      error instanceof Error &&
      error.message === "Sender wallet not found"
    ) {
      return res.status(404).json({
        success: false,
        message: "Sender wallet not found",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to send money",
    });
  }
};

/**
 * Get all transactions belonging to the authenticated user.
 */
export const getMyTransactions = async (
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

    const transactions =
      await prisma.transaction.findMany({
        where: {
          OR: [
            {
              senderId: req.userId,
            },
            {
              receiverId: req.userId,
            },
          ],
        },

        include: {
          sender: {
            select: {
              id: true,
              name: true,
              phone: true,
            },
          },

          receiver: {
            select: {
              id: true,
              name: true,
              phone: true,
            },
          },
        },

        orderBy: {
          createdAt: "desc",
        },
      });

    return res.status(200).json({
      success: true,
      message: "Transactions fetched successfully",
      data: {
        transactions,
      },
    });
  } catch (error) {
    console.error("Get transactions error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch transactions",
    });
  }
};

/**
 * Get one transaction by transaction ID.
 */
export const getTransactionById = async (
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

    const transactionId = req.params.transactionId;

    // Express params can be typed as string | string[]
    if (typeof transactionId !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction ID",
      });
    }

    const transaction =
      await prisma.transaction.findUnique({
        where: {
          transactionId,
        },

        include: {
          sender: {
            select: {
              id: true,
              name: true,
              phone: true,
            },
          },

          receiver: {
            select: {
              id: true,
              name: true,
              phone: true,
            },
          },

          senderWallet: {
            select: {
              id: true,
              currency: true,
            },
          },

          receiverWallet: {
            select: {
              id: true,
              currency: true,
            },
          },
        },
      });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    // Only sender or receiver can view it
    if (
      transaction.senderId !== req.userId &&
      transaction.receiverId !== req.userId
    ) {
      return res.status(403).json({
        success: false,
        message:
          "You are not authorized to view this transaction",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Transaction fetched successfully",
      data: {
        transaction,
      },
    });
  } catch (error) {
    console.error("Get transaction error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch transaction",
    });
  }
};