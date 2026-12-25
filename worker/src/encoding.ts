/**
 * Encoding helpers shared across the Worker.
 *
 * These only rely on the Web platform primitives available in both Cloudflare
 * Workers and Node.js (>= 18), so the same code is exercised by the Vitest
 * suite on Windows without a workerd runtime.
 */

const BASE64_CHARS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** Encode a byte array as standard (padded) base64. */
export function bytesToBase64(bytes: Uint8Array): string {
  let result = "";
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < len ? bytes[i + 1] : 0;
    const b2 = i + 2 < len ? bytes[i + 2] : 0;

    result += BASE64_CHARS[(b0 >> 2) & 0x3f];
    result += BASE64_CHARS[((b0 & 0x03) << 4) | ((b1 >> 4) & 0x0f)];
    result += i + 1 < len ? BASE64_CHARS[((b1 & 0x0f) << 2) | ((b2 >> 6) & 0x03)] : "=";
    result += i + 2 < len ? BASE64_CHARS[b2 & 0x3f] : "=";
  }
  return result;
}

/** Decode standard base64 (tolerating whitespace/newlines) into bytes. */
export function base64ToBytes(base64: string): Uint8Array {
  const clean = base64.replace(/[\s\r\n]+/g, "");
  if (clean.length === 0) return new Uint8Array(0);

  // Validate characters early so a bad input fails deterministically.
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) {
    throw new Error("Invalid base64 input");
  }
  if (clean.length % 4 !== 0) {
    throw new Error("Invalid base64 length");
  }

  const padded = clean.padEnd(Math.ceil(clean.length / 4) * 4, "=");
  const out: number[] = [];
  for (let i = 0; i < padded.length; i += 4) {
    const c0 = BASE64_CHARS.indexOf(padded[i]);
    const c1 = BASE64_CHARS.indexOf(padded[i + 1]);
    const c2 = padded[i + 2] === "=" ? -1 : BASE64_CHARS.indexOf(padded[i + 2]);
    const c3 = padded[i + 3] === "=" ? -1 : BASE64_CHARS.indexOf(padded[i + 3]);

    const b0 = (c0 << 2) | (c1 >> 4);
    out.push(b0);
    if (c2 !== -1) {
      out.push(((c1 & 0x0f) << 4) | (c2 >> 2));
    }
    if (c3 !== -1) {
      out.push(((c2 & 0x03) << 6) | c3);
    }
  }
  return new Uint8Array(out);
}

/** Base64url encode bytes (used for JWT segments). */
export function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export function utf8ToBytes(text: string): Uint8Array {
  return textEncoder.encode(text);
}

export function bytesToUtf8(bytes: Uint8Array): string {
  return textDecoder.decode(bytes);
}

/** Pretty-print a byte count as a human-readable size. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KiB", "MiB", "GiB", "TiB"];
  let value = bytes;
  let unit = "B";
  for (const u of units) {
    value /= 1024;
    unit = u;
    if (value < 1024) break;
  }
  return `${value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2)} ${unit}`;
}
