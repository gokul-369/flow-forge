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

const SENSITIVE_TOOL_KEY_PATTERN =
  /^(authorization|x-api-key|api[-_]?key|token|secret|bearer|cookie|password|credential|proxy-authorization)$/i;

function isRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}

function getHeaderValueCaseInsensitive(
  headers: Record<string, unknown> | undefined,
  key: string
): unknown {
  if (!headers) return undefined;
  if (key in headers) return headers[key];
  const lower = key.toLowerCase();
  const match = Object.keys(headers).find((k) => k.toLowerCase() === lower);
  return match ? headers[match] : undefined;
}

/**
 * Encrypts sensitive header and credential fields in a tool's config before saving to DB.
 * If a submitted value is masked (contains "••••"), the corresponding value from
 * existingConfig is preserved encrypted so edits to other fields don't wipe secrets.
 */
export function encryptToolConfig(
  config: unknown,
  existingConfig?: unknown
): Record<string, unknown> {
  if (!isRecord(config)) return {};
  const existing = isRecord(existingConfig) ? existingConfig : undefined;
  const existingHeaders = isRecord(existing?.headers) ? existing.headers : undefined;
  const result: Record<string, unknown> = { ...config };

  for (const [key, val] of Object.entries(result)) {
    if (key === "headers" && isRecord(val)) {
      const nextHeaders: Record<string, unknown> = {};
      for (const [hKey, hVal] of Object.entries(val)) {
        if (!SENSITIVE_TOOL_KEY_PATTERN.test(hKey) || typeof hVal !== "string") {
          nextHeaders[hKey] = hVal;
          continue;
        }
        const trimmed = hVal.trim();
        if (!trimmed) continue;
        if (trimmed.includes("••••")) {
          const prev = getHeaderValueCaseInsensitive(existingHeaders, hKey);
          if (typeof prev === "string" && prev.trim()) {
            nextHeaders[hKey] = encryptSecret(prev.trim());
          }
          continue;
        }
        if (trimmed.startsWith("<REPLACE_WITH_")) {
          nextHeaders[hKey] = trimmed;
          continue;
        }
        nextHeaders[hKey] = encryptSecret(trimmed);
      }
      result.headers = nextHeaders;
      continue;
    }

    if (SENSITIVE_TOOL_KEY_PATTERN.test(key) && typeof val === "string") {
      const trimmed = val.trim();
      if (!trimmed) {
        delete result[key];
      } else if (trimmed.includes("••••")) {
        const prev = existing?.[key];
        if (typeof prev === "string" && prev.trim()) {
          result[key] = encryptSecret(prev.trim());
        } else {
          delete result[key];
        }
      } else if (trimmed.startsWith("<REPLACE_WITH_")) {
        result[key] = trimmed;
      } else {
        result[key] = encryptSecret(trimmed);
      }
    }
  }

  return result;
}

/**
 * Decrypts sensitive header and credential fields in a tool's config for server-side execution.
 * Legacy plaintext values pass through unchanged.
 */
export function decryptToolConfig(config: unknown): Record<string, unknown> {
  if (!isRecord(config)) return {};
  const result: Record<string, unknown> = { ...config };

  for (const [key, val] of Object.entries(result)) {
    if (key === "headers" && isRecord(val)) {
      const nextHeaders: Record<string, unknown> = {};
      for (const [hKey, hVal] of Object.entries(val)) {
        if (SENSITIVE_TOOL_KEY_PATTERN.test(hKey) && typeof hVal === "string" && hVal) {
          nextHeaders[hKey] = decryptSecret(hVal);
        } else {
          nextHeaders[hKey] = hVal;
        }
      }
      result.headers = nextHeaders;
      continue;
    }

    if (SENSITIVE_TOOL_KEY_PATTERN.test(key) && typeof val === "string" && val) {
      result[key] = decryptSecret(val);
    }
  }

  return result;
}

/**
 * Returns a copy of a tool record with sensitive config/header values masked for client responses.
 */
export function maskToolForClient<T extends { config?: unknown }>(tool: T): T {
  if (!isRecord(tool.config)) return tool;
  const maskedConfig: Record<string, unknown> = { ...tool.config };

  for (const [key, val] of Object.entries(maskedConfig)) {
    if (key === "headers" && isRecord(val)) {
      const nextHeaders: Record<string, unknown> = {};
      for (const [hKey, hVal] of Object.entries(val)) {
        if (SENSITIVE_TOOL_KEY_PATTERN.test(hKey) && typeof hVal === "string" && hVal) {
          nextHeaders[hKey] = hVal.startsWith("<REPLACE_WITH_") ? hVal : maskApiKey(hVal);
        } else {
          nextHeaders[hKey] = hVal;
        }
      }
      maskedConfig.headers = nextHeaders;
      continue;
    }

    if (SENSITIVE_TOOL_KEY_PATTERN.test(key) && typeof val === "string" && val) {
      maskedConfig[key] = val.startsWith("<REPLACE_WITH_") ? val : maskApiKey(val);
    }
  }

  return { ...tool, config: maskedConfig };
}

/**
 * Helper to mask nested agent.tools[].tool entries before sending an agent record to the client.
 */
export function maskAgentToolsForClient<
  T extends { tools?: Array<{ tool: { config?: unknown } }> }
>(agent: T): T {
  if (!Array.isArray(agent.tools)) return agent;
  return {
    ...agent,
    tools: agent.tools.map((entry) => ({
      ...entry,
      tool: maskToolForClient(entry.tool),
    })),
  };
}
