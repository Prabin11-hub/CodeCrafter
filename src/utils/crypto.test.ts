import {
  generateKeyPair,
  hashPayload,
  signPayload,
  verifySignature,
} from "./crypto.js";

const payload = JSON.stringify({
  transactionId: "TXN-TEST-001",
  amount: 100,
  currency: "NPR",
});

const { publicKey, privateKey } =
  generateKeyPair();

console.log("Public key generated:", !!publicKey);
console.log("Private key generated:", !!privateKey);

const hash = hashPayload(payload);

console.log("Payload hash:", hash);

const signature = signPayload(
  payload,
  privateKey
);

console.log(
  "Signature generated:",
  !!signature
);

const valid = verifySignature(
  payload,
  signature,
  publicKey
);

console.log(
  "Valid signature:",
  valid
);

// Make sure modified data fails.
const modifiedPayload = JSON.stringify({
  transactionId: "TXN-TEST-001",
  amount: 500,
  currency: "NPR",
});

const invalid = verifySignature(
  modifiedPayload,
  signature,
  publicKey
);

console.log(
  "Modified payload valid:",
  invalid
);