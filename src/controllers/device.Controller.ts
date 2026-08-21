import { Response } from "express";
import crypto from "crypto";
import prisma from "../config/prisma.js";
import { AuthRequest } from "../middleware/auth.Middleware.js";

export const registerDevice = async (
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
      deviceId,
      deviceName,
      publicKey,
    } = req.body;

    // Validate required fields
    if (
      typeof deviceId !== "string" ||
      deviceId.trim().length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Device ID is required",
      });
    }

    if (
      typeof publicKey !== "string" ||
      publicKey.trim().length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Public key is required",
      });
    }

    const cleanDeviceId = deviceId.trim();
    const cleanPublicKey = publicKey.trim();

    // Check whether this device already exists
    const existingDevice =
      await prisma.device.findUnique({
        where: {
          deviceId: cleanDeviceId,
        },
      });

    // --------------------------------------------------
    // Existing device
    // --------------------------------------------------

    if (existingDevice) {
      // Device belongs to another user
      if (existingDevice.userId !== req.userId) {
        return res.status(403).json({
          success: false,
          message:
            "This device is already registered to another user",
        });
      }

      // Update existing device
      const updatedDevice =
        await prisma.device.update({
          where: {
            id: existingDevice.id,
          },
          data: {
            deviceName:
              typeof deviceName === "string" &&
              deviceName.trim().length > 0
                ? deviceName.trim()
                : existingDevice.deviceName,

            publicKey: cleanPublicKey,

            isActive: true,

            lastSeenAt: new Date(),
          },
        });

      return res.status(200).json({
        success: true,
        message: "Device updated successfully",
        data: {
          device: {
            id: updatedDevice.id,
            deviceId: updatedDevice.deviceId,
            deviceName: updatedDevice.deviceName,
            isTrusted: updatedDevice.isTrusted,
            isActive: updatedDevice.isActive,
            lastSeenAt: updatedDevice.lastSeenAt,
            createdAt: updatedDevice.createdAt,
            updatedAt: updatedDevice.updatedAt,
          },
        },
      });
    }

    // --------------------------------------------------
    // Create new device
    // --------------------------------------------------

    const device =
      await prisma.device.create({
        data: {
          userId: req.userId,

          deviceId: cleanDeviceId,

          deviceName:
            typeof deviceName === "string" &&
            deviceName.trim().length > 0
              ? deviceName.trim()
              : null,

          publicKey: cleanPublicKey,

          // New devices must be trusted before
          // they can authorize offline payments.
          isTrusted: false,

          isActive: true,

          lastSeenAt: new Date(),
        },
      });

    return res.status(201).json({
      success: true,
      message:
        "Device registered successfully. Trust approval required.",
      data: {
        device: {
          id: device.id,
          deviceId: device.deviceId,
          deviceName: device.deviceName,
          isTrusted: device.isTrusted,
          isActive: device.isActive,
          lastSeenAt: device.lastSeenAt,
          createdAt: device.createdAt,
          updatedAt: device.updatedAt,
        },
      },
    });
  } catch (error) {
    console.error(
      "Register device error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Failed to register device",
    });
  }
};


// ======================================================
// GET MY DEVICES
// ======================================================

export const getMyDevices = async (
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

    const devices =
      await prisma.device.findMany({
        where: {
          userId: req.userId,
        },

        select: {
          id: true,
          deviceId: true,
          deviceName: true,
          isTrusted: true,
          isActive: true,
          lastSeenAt: true,
          createdAt: true,
          updatedAt: true,
        },

        orderBy: {
          createdAt: "desc",
        },
      });

    return res.status(200).json({
      success: true,
      message: "Devices fetched successfully",
      data: {
        devices,
      },
    });
  } catch (error) {
    console.error(
      "Get devices error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Failed to fetch devices",
    });
  }
};


// ======================================================
// TRUST DEVICE
// DEVELOPMENT ONLY
// ======================================================

export const trustDevice = async (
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

    const { deviceId } = req.body;

    if (
      typeof deviceId !== "string" ||
      deviceId.trim().length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Device ID is required",
      });
    }

    const device =
      await prisma.device.findUnique({
        where: {
          deviceId: deviceId.trim(),
        },
      });

    if (!device) {
      return res.status(404).json({
        success: false,
        message: "Device not found",
      });
    }

    if (device.userId !== req.userId) {
      return res.status(403).json({
        success: false,
        message:
          "You are not authorized to trust this device",
      });
    }

    const updatedDevice =
      await prisma.device.update({
        where: {
          id: device.id,
        },
        data: {
          isTrusted: true,
          isActive: true,
          lastSeenAt: new Date(),
        },
      });

    return res.status(200).json({
      success: true,
      message: "Device trusted successfully",
      data: {
        device: {
          id: updatedDevice.id,
          deviceId: updatedDevice.deviceId,
          deviceName: updatedDevice.deviceName,
          isTrusted: updatedDevice.isTrusted,
          isActive: updatedDevice.isActive,
          lastSeenAt: updatedDevice.lastSeenAt,
        },
      },
    });
  } catch (error) {
    console.error(
      "Trust device error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Failed to trust device",
    });
  }
};


// ======================================================
// DEACTIVATE DEVICE
// ======================================================

export const deactivateDevice = async (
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

    const { deviceId } = req.params;

    if (
      typeof deviceId !== "string" ||
      deviceId.trim().length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid device ID is required",
      });
    }

    const device =
      await prisma.device.findUnique({
        where: {
          deviceId: deviceId.trim(),
        },
      });

    if (!device) {
      return res.status(404).json({
        success: false,
        message: "Device not found",
      });
    }

    if (device.userId !== req.userId) {
      return res.status(403).json({
        success: false,
        message:
          "You are not authorized to deactivate this device",
      });
    }

    const updatedDevice =
      await prisma.device.update({
        where: {
          id: device.id,
        },
        data: {
          isActive: false,
        },
      });

    return res.status(200).json({
      success: true,
      message: "Device deactivated successfully",
      data: {
        device: {
          id: updatedDevice.id,
          deviceId: updatedDevice.deviceId,
          isTrusted: updatedDevice.isTrusted,
          isActive: updatedDevice.isActive,
        },
      },
    });
  } catch (error) {
    console.error(
      "Deactivate device error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Failed to deactivate device",
    });
  }
};