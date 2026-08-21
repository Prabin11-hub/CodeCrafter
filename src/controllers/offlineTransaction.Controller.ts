import { Response } from "express";
import crypto from "crypto";
import prisma from "../config/prisma.js";
import { AuthRequest } from "../middleware/auth.Middleware.js";
import { Prisma } from "@prisma/client";
import { verifySignature } from "../utils/crypto.js";

// ======================================================
// CREATE OFFLINE TRANSACTION
// ======================================================

export const createOfflineTransaction = async (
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

    const {
      receiverPhone,
      amount,
      description,
      deviceId,
    } = req.body;

    // --------------------------------------------------
    // Validate required fields
    // --------------------------------------------------

    if (
      typeof receiverPhone !== "string" ||
      receiverPhone.trim().length === 0 ||
      amount === undefined ||
      typeof deviceId !== "string" ||
      deviceId.trim().length === 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Receiver phone, amount and deviceId are required",
      });
    }

    const cleanReceiverPhone = receiverPhone.trim();
    const cleanDeviceId = deviceId.trim();

    const transferAmount = Number(amount);

    // --------------------------------------------------
    // Validate amount
    // --------------------------------------------------

    if (
      !Number.isFinite(transferAmount) ||
      transferAmount <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Amount must be greater than 0",
      });
    }

    // --------------------------------------------------
    // Find sender
    // --------------------------------------------------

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

    // --------------------------------------------------
    // Find receiver
    // --------------------------------------------------

    const receiver = await prisma.user.findUnique({
      where: {
        phone: cleanReceiverPhone,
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

    // --------------------------------------------------
    // Prevent self-transfer
    // --------------------------------------------------

    if (sender.id === receiver.id) {
      return res.status(400).json({
        success: false,
        message: "You cannot send money to yourself",
      });
    }

    // --------------------------------------------------
    // Check sender wallet
    // --------------------------------------------------

    if (senderWallet.status !== "ACTIVE") {
      return res.status(400).json({
        success: false,
        message: "Sender wallet is not active",
      });
    }

    // --------------------------------------------------
    // Check receiver wallet
    // --------------------------------------------------

    if (receiverWallet.status !== "ACTIVE") {
      return res.status(400).json({
        success: false,
        message: "Receiver wallet is not active",
      });
    }

    // --------------------------------------------------
    // Currency check
    // --------------------------------------------------

    if (senderWallet.currency !== receiverWallet.currency) {
      return res.status(400).json({
        success: false,
        message: "Wallet currency mismatch",
      });
    }

    // --------------------------------------------------
    // Find sender device
    // --------------------------------------------------

    const device = await prisma.device.findFirst({
      where: {
        id: cleanDeviceId,
        userId: sender.id,
        isActive: true,
      },
    });

    if (!device) {
      return res.status(404).json({
        success: false,
        message: "Device not found or inactive",
      });
    }

    // --------------------------------------------------
    // Device must be trusted
    // --------------------------------------------------

    if (!device.isTrusted) {
      return res.status(403).json({
        success: false,
        message:
          "Device is not trusted for offline transactions",
      });
    }

    /*
     * IMPORTANT
     *
     * We do NOT deduct the sender balance here.
     *
     * The wallet settlement happens during synchronization.
     */

    // --------------------------------------------------
    // Generate unique identifiers
    // --------------------------------------------------

    const offlineId = `OFF-${Date.now()}-${crypto
      .randomBytes(4)
      .toString("hex")
      .toUpperCase()}`;

    const transactionId = `TXN-OFF-${Date.now()}-${crypto
      .randomBytes(4)
      .toString("hex")
      .toUpperCase()}`;

    const nonce = crypto
      .randomBytes(32)
      .toString("hex");

    const createdOfflineAt = new Date();

    // --------------------------------------------------
    // Prepare deterministic payload
    // --------------------------------------------------

    const payload = JSON.stringify({
      offlineId,
      transactionId,

      senderId: sender.id,
      receiverId: receiver.id,

      senderPhone: sender.phone,
      receiverPhone: cleanReceiverPhone,

      amount: transferAmount,
      currency: senderWallet.currency,

      description:
        typeof description === "string" &&
        description.trim().length > 0
          ? description.trim()
          : null,

      deviceId: device.id,

      nonce,

      createdOfflineAt:
        createdOfflineAt.toISOString(),
    });

    // --------------------------------------------------
    // Generate SHA-256 payload hash
    // --------------------------------------------------

    const payloadHash = crypto
      .createHash("sha256")
      .update(payload, "utf8")
      .digest("hex");

    // --------------------------------------------------
    // Create transaction + offline transaction atomically
    // --------------------------------------------------

    const result = await prisma.$transaction(
      async (tx: Prisma.TransactionClient) => {
        // Create main transaction
        const transaction =
          await tx.transaction.create({
            data: {
              transactionId,

              senderId: sender.id,
              receiverId: receiver.id,

              senderWalletId: senderWallet.id,
              receiverWalletId: receiverWallet.id,

              amount: transferAmount,
              currency: senderWallet.currency,

              type: "OFFLINE",
              status: "PENDING",

              description:
                typeof description === "string" &&
                description.trim().length > 0
                  ? description.trim()
                  : null,
            },
          });

        // Create offline transaction
        const offlineTransaction =
          await tx.offlineTransaction.create({
            data: {
              transactionId: transaction.id,

              deviceId: device.id,

              offlineId,
              nonce,

              // Signature is added after client signs payload.
              signature: "",

              payloadHash,

              createdOfflineAt,

              syncStatus: "PENDING",
            },
          });

        return {
          transaction,
          offlineTransaction,
        };
      }
    );

    // --------------------------------------------------
    // Update device last seen
    // --------------------------------------------------

    await prisma.device.update({
      where: {
        id: device.id,
      },
      data: {
        lastSeenAt: new Date(),
      },
    });

    // --------------------------------------------------
    // Response
    // --------------------------------------------------

    return res.status(201).json({
      success: true,
      message:
        "Offline transaction created successfully",

      data: {
        transaction:
          result.transaction,

        offlineTransaction:
          result.offlineTransaction,

        payload,

        payloadHash,
      },
    });
  } catch (error) {
    console.error(
      "Create offline transaction error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Failed to create offline transaction",
    });
  }
};

// ======================================================
// SIGN / VERIFY OFFLINE TRANSACTION
// ======================================================

export const signOfflineTransaction = async (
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

    const {
      transactionId,
      signature,
      payload,
    } = req.body;

    // --------------------------------------------------
    // Validate input
    // --------------------------------------------------

    if (
      typeof transactionId !== "string" ||
      transactionId.trim().length === 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Valid transaction ID is required",
      });
    }

    if (
      typeof signature !== "string" ||
      signature.trim().length === 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Transaction signature is required",
      });
    }

    if (
      typeof payload !== "string" ||
      payload.length === 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Transaction payload is required",
      });
    }

    const cleanTransactionId =
      transactionId.trim();

    const cleanSignature =
      signature.trim();

    // --------------------------------------------------
    // Find transaction
    // --------------------------------------------------

    const transaction =
      await prisma.transaction.findUnique({
        where: {
          transactionId:
            cleanTransactionId,
        },
      });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    // --------------------------------------------------
    // Sender authorization
    // --------------------------------------------------

    if (
      transaction.senderId !==
      req.userId
    ) {
      return res.status(403).json({
        success: false,
        message:
          "You are not authorized to sign this transaction",
      });
    }

    // --------------------------------------------------
    // Must be offline transaction
    // --------------------------------------------------

    if (
      transaction.type !== "OFFLINE"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "This is not an offline transaction",
      });
    }

    // --------------------------------------------------
    // Transaction must still be pending
    // --------------------------------------------------

    if (
      transaction.status !== "PENDING"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Transaction is no longer pending",
      });
    }

    // --------------------------------------------------
    // Find offline transaction
    // --------------------------------------------------

    const offlineTransaction =
      await prisma.offlineTransaction.findUnique({
        where: {
          transactionId:
            transaction.id,
        },
        include: {
          device: true,
        },
      });

    if (!offlineTransaction) {
      return res.status(404).json({
        success: false,
        message:
          "Offline transaction not found",
      });
    }

    // --------------------------------------------------
    // Prevent signing twice
    // --------------------------------------------------

    if (
      offlineTransaction.signature &&
      offlineTransaction.signature.trim().length > 0
    ) {
      return res.status(409).json({
        success: false,
        message:
          "Offline transaction is already signed",
      });
    }

    // --------------------------------------------------
    // Device authorization
    // --------------------------------------------------

    const device =
      offlineTransaction.device;

    if (
      device.userId !== req.userId
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Device does not belong to this user",
      });
    }

    if (!device.isActive) {
      return res.status(403).json({
        success: false,
        message:
          "Device is inactive",
      });
    }

    if (!device.isTrusted) {
      return res.status(403).json({
        success: false,
        message:
          "Device is not trusted",
      });
    }

    // --------------------------------------------------
    // Verify payload hash
    // --------------------------------------------------

    const calculatedPayloadHash =
      crypto
        .createHash("sha256")
        .update(payload, "utf8")
        .digest("hex");

    if (
      calculatedPayloadHash !==
      offlineTransaction.payloadHash
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Payload hash does not match transaction",
      });
    }

    // --------------------------------------------------
    // Verify RSA signature
    // --------------------------------------------------

    const validSignature =
      verifySignature(
        payload,
        cleanSignature,
        device.publicKey
      );

    if (!validSignature) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid transaction signature",
      });
    }

    // --------------------------------------------------
    // Verify payload contents
    // --------------------------------------------------

    let parsedPayload: {
      offlineId?: unknown;
      transactionId?: unknown;
      senderId?: unknown;
      receiverId?: unknown;
      amount?: unknown;
      currency?: unknown;
      deviceId?: unknown;
      nonce?: unknown;
    };

    try {
      parsedPayload =
        JSON.parse(payload);
    } catch {
      return res.status(400).json({
        success: false,
        message:
          "Invalid transaction payload",
      });
    }

    if (
      parsedPayload.transactionId !==
      transaction.transactionId
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Payload transaction ID mismatch",
      });
    }

    if (
      parsedPayload.senderId !==
      transaction.senderId
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Payload sender mismatch",
      });
    }

    if (
      parsedPayload.receiverId !==
      transaction.receiverId
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Payload receiver mismatch",
      });
    }

    if (
      parsedPayload.deviceId !==
      device.id
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Payload device mismatch",
      });
    }

    if (
      parsedPayload.nonce !==
      offlineTransaction.nonce
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Payload nonce mismatch",
      });
    }

    // --------------------------------------------------
    // Save signature
    // --------------------------------------------------

    const updatedOfflineTransaction =
      await prisma.offlineTransaction.update({
        where: {
          id: offlineTransaction.id,
        },
        data: {
          signature:
            cleanSignature,

          syncStatus:
            "PENDING",
        },
      });

    // --------------------------------------------------
    // Update device last seen
    // --------------------------------------------------

    await prisma.device.update({
      where: {
        id: device.id,
      },
      data: {
        lastSeenAt: new Date(),
      },
    });

    // --------------------------------------------------
    // Success
    // --------------------------------------------------

    return res.status(200).json({
      success: true,
      message:
        "Offline transaction signed and verified successfully",

      data: {
        transactionId:
          transaction.transactionId,

        offlineId:
          offlineTransaction.offlineId,

        payloadHash:
          offlineTransaction.payloadHash,

        signature:
          updatedOfflineTransaction.signature,

        syncStatus:
          updatedOfflineTransaction.syncStatus,

        signatureVerified: true,
      },
    });
  } catch (error) {
    console.error(
      "Sign offline transaction error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Failed to sign offline transaction",
    });
  }
};