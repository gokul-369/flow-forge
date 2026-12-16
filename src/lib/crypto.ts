import crypto from "crypto";

const PREFIX = "enc:v1:";

function getEncryptionKey(): Buffer {
  const secret = process.env.ENCRYPTION_SECRET || process.env.AUTH_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error(
      "ENCRYPTION_SECRET or AUTH_SECRET must be set in production to encrypt API keys."
    );
  }
  const effectiveSecret =
    secret || "flowforge-dev-encryption-key-change-in-production";
  return crypto.createHash("sha256").update(effectiveSecret).digest();
}

/**
 * Encrypts a sensitive string (such as an LLM provider API key) using AES-256-GCM.
 */
export function encryptSecret(plaintext: string): string {
  if (!plaintext) return "";
  if (plaintext.startsWith(PREFIX)) return plaintext;

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return `${PREFIX}${iv.toString("base64url")}:${authTag.toString("base64url")}:${encrypted.toString("base64url")}`;
}

/**
 * Decrypts a stored secret. Legacy unprefixed plaintext values are returned as-is
 * so existing rows remain functional until re-saved.
 */
export function decryptSecret(stored: string): string {
  if (!stored) return "";
  if (!stored.startsWith(PREFIX)) return stored;

  const parts = stored.slice(PREFIX.length).split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted secret format");
  }

  const [ivB64, tagB64, dataB64] = parts;
  const key = getEncryptionKey();
  const iv = Buffer.from(ivB64, "base64url");
  const authTag = Buffer.from(tagB64, "base64url");
  const encrypted = Buffer.from(dataB64, "base64url");

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

/**
 * Returns a masked representation of a stored API key for safe client display.
 */
export function maskApiKey(stored: string): string {
  if (!stored) return "";
  try {
    const plain = decryptSecret(stored);
    if (!plain) return "";
    if (plain.length <= 7) return "••••";
    return `${plain.slice(0, 4)}••••${plain.slice(-3)}`;
  } catch {
    return "••••";
  }
}
