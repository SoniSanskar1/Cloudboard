import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
const VERSION = 1;
function keyFromBase64(value = process.env.DATA_ENCRYPTION_KEY): Buffer { const key = Buffer.from(value ?? "", "base64"); if (key.length !== 32) throw new Error("DATA_ENCRYPTION_KEY must be a base64-encoded 32-byte key"); return key; }
export function encryptPayload(data: Uint8Array, key?: Buffer): Buffer { const iv = randomBytes(12); const cipher = createCipheriv("aes-256-gcm", key ?? keyFromBase64(), iv); const encrypted = Buffer.concat([cipher.update(data), cipher.final()]); return Buffer.concat([Buffer.from([VERSION]), iv, cipher.getAuthTag(), encrypted]); }
export function decryptPayload(data: Uint8Array, key?: Buffer): Buffer { const value = Buffer.from(data); if (value.length < 30 || value[0] !== VERSION) throw new Error("Invalid encrypted payload"); const decipher = createDecipheriv("aes-256-gcm", key ?? keyFromBase64(), value.subarray(1, 13)); decipher.setAuthTag(value.subarray(13, 29)); return Buffer.concat([decipher.update(value.subarray(29)), decipher.final()]); }
export function sha256(value: string | Uint8Array): string { return createHash("sha256").update(value).digest("hex"); }
export function randomToken(bytes = 32): string { return randomBytes(bytes).toString("base64url"); }
export function safeEqualHash(a: string, b: string): boolean { const aa = Buffer.from(a); const bb = Buffer.from(b); return aa.length === bb.length && timingSafeEqual(aa, bb); }
