import { Response } from "express";
import { Prisma } from "@prisma/client";

import prisma from "../config/prisma.js";
import { AuthRequest } from "../middleware/auth.Middleware.js";

/**
 * Synchronize an offline transaction.
 *
 * Flow:
 * 1. Authenticate sender
 * 2. Find normal transaction
 * 3. Verify sender owns transaction
 * 4. Verify transaction is OFFLINE
 * 5. Find OfflineTransaction using transaction UUID
 * 6. Create/update SyncRecord
 * 7. Atomically debit sender and credit receiver
 * 8. Mark transaction COMPLETED
 * 9. Mark OfflineTransaction SYNCED
 * 10. Mark SyncRecord SUCCESS
 */
export const syncTransaction = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    // --------------------------------------------------
    // 1. Authentication
    // --------------------------------------------------

    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    // --------------------------------------------------
    // 2. Validate transaction ID
    // --------------------------------------------------

    const { transactionId } = req.body;

    if (
      typeof transactionId !== "string" ||
      transactionId.trim().length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid transaction ID is required",
      });
    }

    const publicTransactionId = transactionId.trim();

    // --------------------------------------------------
    // 3. Find transaction
    // --------------------------------------------------

    const transaction = await prisma.transaction.findUnique({
      where: {
        transactionId: publicTransactionId,
      },
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    // --------------------------------------------------
    // 4. Only sender can synchronize
    // --------------------------------------------------

    if (transaction.senderId !== req.userId) {
      return res.status(403).json({
        success: false,
        message:
          "You are not authorized to sync this transaction",
      });
    }

    // --------------------------------------------------
    // 5. Make sure this is an offline transaction
    // --------------------------------------------------

    if (transaction.type !== "OFFLINE") {
      return res.status(400).json({
        success: false,
        message: "This is not an offline transaction",
      });
    }

    // --------------------------------------------------
    // 6. Find OfflineTransaction
    //
    // IMPORTANT:
    // OfflineTransaction.transactionId points to
    // Transaction.id, NOT Transaction.transactionId.
    // --------------------------------------------------

    const offlineTransaction =
      await prisma.offlineTransaction.findUnique({
        where: {
          transactionId: transaction.id,
        },
        include: {
          device: true,
        },
      });

    if (!offlineTransaction) {
      return res.status(404).json({
        success: false,
        message: "Offline transaction not found",
      });
    }

    // --------------------------------------------------
    // 7. Already synchronized
    // --------------------------------------------------

    if (
      offlineTransaction.syncStatus === "SYNCED" ||
      transaction.status === "COMPLETED" ||
      transaction.status === "SYNCED"
    ) {
      return res.status(200).json({
        success: true,
        message: "Transaction already synchronized",
        data: {
          transaction,
          offlineTransaction,
        },
      });
    }

    // --------------------------------------------------
    // 8. Create or update SyncRecord
    // --------------------------------------------------

    let syncRecord = await prisma.syncRecord.findUnique({
      where: {
        transactionId: transaction.id,
      },
    });

    if (!syncRecord) {
      syncRecord = await prisma.syncRecord.create({
        data: {
          transactionId: transaction.id,
          deviceId: offlineTransaction.deviceId,
          status: "PROCESSING",
          attempts: 1,
          lastAttemptAt: new Date(),
        },
      });
    } else {
      syncRecord = await prisma.syncRecord.update({
        where: {
          id: syncRecord.id,
        },
        data: {
          status: "PROCESSING",
          attempts: {
            increment: 1,
          },
          lastAttemptAt: new Date(),
          errorMessage: null,
        },
      });
    }

    // --------------------------------------------------
    // 9. Atomic settlement
    // --------------------------------------------------

    try {
      const result = await prisma.$transaction(
        async (tx: Prisma.TransactionClient) => {
          // --------------------------------------------
          // Re-read transaction inside transaction
          // --------------------------------------------

          const currentTransaction =
            await tx.transaction.findUnique({
              where: {
                id: transaction.id,
              },
            });

          if (!currentTransaction) {
            throw new Error("Transaction not found");
          }

          // --------------------------------------------
          // Prevent double settlement
          // --------------------------------------------

          if (
            currentTransaction.status === "COMPLETED" ||
            currentTransaction.status === "SYNCED"
          ) {
            return {
              alreadyCompleted: true,
              transaction: currentTransaction,
              offlineTransaction: null,
              syncRecord: null,
              senderBalance: null,
            };
          }

          // --------------------------------------------
          // Find sender wallet
          // --------------------------------------------

          const senderWallet =
            await tx.wallet.findUnique({
              where: {
                id: currentTransaction.senderWalletId,
              },
            });

          if (!senderWallet) {
            throw new Error("Sender wallet not found");
          }

          // --------------------------------------------
          // Find receiver wallet
          // --------------------------------------------

          const receiverWallet =
            await tx.wallet.findUnique({
              where: {
                id: currentTransaction.receiverWalletId,
              },
            });

          if (!receiverWallet) {
            throw new Error("Receiver wallet not found");
          }

          // --------------------------------------------
          // Check wallet status
          // --------------------------------------------

          if (senderWallet.status !== "ACTIVE") {
            throw new Error(
              "Sender wallet is not active"
            );
          }

          if (receiverWallet.status !== "ACTIVE") {
            throw new Error(
              "Receiver wallet is not active"
            );
          }

          // --------------------------------------------
          // Check currency
          // --------------------------------------------

          if (
            senderWallet.currency !==
            receiverWallet.currency
          ) {
            throw new Error(
              "Wallet currency mismatch"
            );
          }

          if (
            currentTransaction.currency !==
            senderWallet.currency
          ) {
            throw new Error(
              "Transaction currency mismatch"
            );
          }

          // --------------------------------------------
          // Validate amount
          // --------------------------------------------

          const amount = Number(
            currentTransaction.amount
          );

          if (!Number.isFinite(amount) || amount <= 0) {
            throw new Error(
              "Invalid transaction amount"
            );
          }

          const senderBalance = Number(
            senderWallet.balance
          );

          if (
            !Number.isFinite(senderBalance) ||
            senderBalance < amount
          ) {
            throw new Error(
              "Insufficient wallet balance"
            );
          }

          // --------------------------------------------
          // Debit sender
          // --------------------------------------------

          const updatedSenderWallet =
            await tx.wallet.update({
              where: {
                id: senderWallet.id,
              },
              data: {
                balance: {
                  decrement: amount,
                },
              },
            });

          // --------------------------------------------
          // Credit receiver
          // --------------------------------------------

          await tx.wallet.update({
            where: {
              id: receiverWallet.id,
            },
            data: {
              balance: {
                increment: amount,
              },
            },
          });

          // --------------------------------------------
          // Mark transaction completed
          // --------------------------------------------

          const updatedTransaction =
            await tx.transaction.update({
              where: {
                id: currentTransaction.id,
              },
              data: {
                status: "COMPLETED",
                completedAt: new Date(),
              },
            });

          // --------------------------------------------
          // Mark offline transaction synced
          // --------------------------------------------

          const updatedOfflineTransaction =
            await tx.offlineTransaction.update({
              where: {
                id: offlineTransaction.id,
              },
              data: {
                syncStatus: "SYNCED",
                syncedAt: new Date(),
              },
            });

          // --------------------------------------------
          // Mark sync record successful
          // --------------------------------------------

          const updatedSyncRecord =
            await tx.syncRecord.update({
              where: {
                id: syncRecord.id,
              },
              data: {
                status: "SUCCESS",
                syncedAt: new Date(),
                errorMessage: null,
              },
            });

          // --------------------------------------------
          // Return result
          // --------------------------------------------

          return {
            alreadyCompleted: false,
            transaction: updatedTransaction,
            offlineTransaction:
              updatedOfflineTransaction,
            syncRecord: updatedSyncRecord,
            senderBalance:
              updatedSenderWallet.balance,
          };
        }
      );

      // ------------------------------------------------
      // Successful response
      // ------------------------------------------------

      return res.status(200).json({
        success: true,
        message: result.alreadyCompleted
          ? "Transaction already synchronized"
          : "Offline transaction synchronized successfully",
        data: result,
      });
    } catch (syncError) {
      const errorMessage =
        syncError instanceof Error
          ? syncError.message
          : "Synchronization failed";

      // ----------------------------------------------
      // Mark sync as failed
      // ----------------------------------------------

      try {
        await prisma.syncRecord.update({
          where: {
            id: syncRecord.id,
          },
          data: {
            status: "FAILED",
            errorMessage,
          },
        });
      } catch (recordError) {
        console.error(
          "Failed to update SyncRecord:",
          recordError
        );
      }

      // ----------------------------------------------
      // Map known errors
      // ----------------------------------------------

      if (
        errorMessage ===
        "Insufficient wallet balance"
      ) {
        return res.status(400).json({
          success: false,
          message: "Insufficient wallet balance",
        });
      }

      if (
        errorMessage ===
        "Sender wallet is not active"
      ) {
        return res.status(400).json({
          success: false,
          message: "Sender wallet is not active",
        });
      }

      if (
        errorMessage ===
        "Receiver wallet is not active"
      ) {
        return res.status(400).json({
          success: false,
          message: "Receiver wallet is not active",
        });
      }

      if (
        errorMessage ===
        "Wallet currency mismatch"
      ) {
        return res.status(400).json({
          success: false,
          message: "Wallet currency mismatch",
        });
      }

      if (
        errorMessage ===
        "Transaction currency mismatch"
      ) {
        return res.status(400).json({
          success: false,
          message: "Transaction currency mismatch",
        });
      }

      if (
        errorMessage ===
        "Invalid transaction amount"
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid transaction amount",
        });
      }

      return res.status(400).json({
        success: false,
        message: errorMessage,
      });
    }
  } catch (error) {
    console.error(
      "Sync transaction error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Failed to synchronize transaction",
    });
  }
};

// ======================================================
// GET SYNC STATUS
// ======================================================

export const getSyncStatus = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    // --------------------------------------------------
    // Authentication
    // --------------------------------------------------

    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    // --------------------------------------------------
    // Validate transaction ID
    // --------------------------------------------------

    const { transactionId } = req.params;

    if (
      typeof transactionId !== "string" ||
      transactionId.trim().length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid transaction ID is required",
      });
    }

    const publicTransactionId =
      transactionId.trim();

    // --------------------------------------------------
    // Find transaction
    // --------------------------------------------------

    const transaction =
      await prisma.transaction.findUnique({
        where: {
          transactionId: publicTransactionId,
        },
        include: {
          offlineTransaction: true,
          syncRecord: true,
        },
      });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    // --------------------------------------------------
    // Authorization
    // --------------------------------------------------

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

    // --------------------------------------------------
    // Response
    // --------------------------------------------------

    return res.status(200).json({
      success: true,
      message: "Sync status fetched successfully",

      data: {
        transactionId:
          transaction.transactionId,

        transactionStatus:
          transaction.status,

        syncStatus:
          transaction.syncRecord?.status ??
          "PENDING",

        offlineSyncStatus:
          transaction.offlineTransaction
            ?.syncStatus ?? "PENDING",

        attempts:
          transaction.syncRecord?.attempts ?? 0,

        syncedAt:
          transaction.syncRecord?.syncedAt ??
          transaction.offlineTransaction?.syncedAt ??
          null,

        errorMessage:
          transaction.syncRecord?.errorMessage ??
          null,
      },
    });
  } catch (error) {
    console.error(
      "Get sync status error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Failed to fetch sync status",
    });
  }
};