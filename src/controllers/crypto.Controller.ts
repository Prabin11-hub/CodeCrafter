import { Response } from "express";
import { generateKeyPair } from "../utils/crypto.js";
import { AuthRequest } from "../middleware/auth.Middleware.js";

export const generateDeviceKeys = async (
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

    const { publicKey, privateKey } =
      generateKeyPair();

    return res.status(200).json({
      success: true,
      message: "Development device keys generated successfully",
      data: {
        publicKey,
        privateKey,
      },
    });
  } catch (error) {
    console.error(
      "Generate device keys error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Failed to generate device keys",
    });
  }
};