import crypto from "crypto";

/**
 * Generate RSA-2048 key pair.
 */
export const generateKeyPair = () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: {
      type: "spki",
      format: "pem",
    },
    privateKeyEncoding: {
      type: "pkcs8",
      format: "pem",
    },
  });

  return {
    publicKey,
    privateKey,
  };
};

/**
 * Generate SHA-256 hash.
 */
export const hashPayload = (payload: string): string => {
  return crypto
    .createHash("sha256")
    .update(payload, "utf8")
    .digest("hex");
};

/**
 * Sign payload using RSA private key.
 */
export const signPayload = (
  payload: string,
  privateKey: string
): string => {
  const signer = crypto.createSign("RSA-SHA256");

  signer.update(payload, "utf8");
  signer.end();

  return signer.sign(privateKey, "base64");
};

/**
 * Verify RSA signature using public key.
 */
export const verifySignature = (
  payload: string,
  signature: string,
  publicKey: string
): boolean => {
  try {
    const verifier = crypto.createVerify("RSA-SHA256");

    verifier.update(payload, "utf8");
    verifier.end();

    return verifier.verify(
      publicKey,
      signature,
      "base64"
    );
  } catch {
    return false;
  }
};