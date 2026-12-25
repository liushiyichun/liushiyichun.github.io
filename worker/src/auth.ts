/**
 * Admin authentication. The admin token is compared in constant time to avoid
 * leaking timing information, and only ever leaves the browser as an
 * `Authorization: Bearer ...` header.
 */

import { utf8ToBytes } from "./encoding";

/** Extract the bearer token from an Authorization header, or null. */
export function extractBearerToken(authorizationHeader: string | null): string | null {
  if (!authorizationHeader) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authorizationHeader.trim());
  return match ? match[1].trim() : null;
}

/**
 * Constant-time string comparison. Equal-length inputs are compared with a
 * running XOR so the comparison duration does not reveal how many bytes match.
 */
export function safeEqual(a: string, b: string): boolean {
  const aBytes = utf8ToBytes(a);
  const bBytes = utf8ToBytes(b);
  if (aBytes.length !== bBytes.length) return false;

  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

/** Verify that the provided bearer token matches the configured admin token. */
export function verifyAdminToken(
  authorizationHeader: string | null,
  expectedToken: string | undefined | null,
): boolean {
  if (!expectedToken) return false;
  const provided = extractBearerToken(authorizationHeader);
  if (!provided) return false;
  return safeEqual(provided, expectedToken);
}
