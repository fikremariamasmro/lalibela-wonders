// Prints a new VAPID key pair for Web Push (P-256, base64url), for WEBPUSH_PUBLIC_KEY and
// WEBPUSH_PRIVATE_KEY. Generate one pair per environment and keep the private key in that
// environment's ENV_FILE secret only. Usage: node scripts/generate-vapid-keys.mjs
import { createECDH } from "node:crypto";

const ecdh = createECDH("prime256v1");
ecdh.generateKeys();
const b64url = (buf) => buf.toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
console.log(`WEBPUSH_PUBLIC_KEY=${b64url(ecdh.getPublicKey(null, "uncompressed"))}`);
console.log(`WEBPUSH_PRIVATE_KEY=${b64url(ecdh.getPrivateKey())}`);
