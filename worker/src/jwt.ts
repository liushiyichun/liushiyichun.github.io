/**
 * Minimal RS256 JWT signing for GitHub App authentication.
 *
 * GitHub issues App private keys as PKCS#1 ("BEGIN RSA PRIVATE KEY") PEM. The
 * WebCrypto `importKey` in both Cloudflare Workers and Node.js only accepts
 * PKCS#8, so we wrap the PKCS#1 body in a PKCS#8 PrivateKeyInfo structure
 * before importing.
 */

import { base64ToBytes, bytesToBase64Url, utf8ToBytes } from "./encoding";

/** Concatenate byte arrays. */
function concat(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((n, a) => n + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

/** DER length encoding (short form for <128, long form otherwise). */
function derLength(len: number): Uint8Array {
  if (len < 0x80) return new Uint8Array([len]);
  const bytes: number[] = [];
  let v = len;
  while (v > 0) {
    bytes.unshift(v & 0xff);
    v >>= 8;
  }
  return new Uint8Array([0x80 | bytes.length, ...bytes]);
}

/**
 * Wrap a PKCS#1 RSAPrivateKey DER body in a PKCS#8 PrivateKeyInfo structure.
 *
 * PKCS#8:
 *   SEQUENCE {
 *     INTEGER 0
 *     SEQUENCE { OID 1.2.840.113549.1.1.1 (rsaEncryption), NULL }
 *     OCTET STRING { <PKCS#1 DER> }
 *   }
 */
export function wrapPkcs1InPkcs8(pkcs1: Uint8Array): Uint8Array {
  const version = new Uint8Array([0x02, 0x01, 0x00]);
  const algorithmId = new Uint8Array([
    0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00,
  ]);
  const octetHeader = concat(new Uint8Array([0x04]), derLength(pkcs1.length));
  const inner = concat(version, algorithmId, octetHeader, pkcs1);
  return concat(new Uint8Array([0x30]), derLength(inner.length), inner);
}

/** Extract the DER body from a PEM string. */
export function pemBodyToDer(pem: string): Uint8Array {
  const normalized = pem.replace(/\r/g, "").trim();
  const match = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/.exec(normalized);
  if (!match) {
    throw new Error("Invalid PEM: missing header/footer");
  }
  const label = match[1];
  const body = base64ToBytes(match[2]);
  if (label.includes("PRIVATE KEY")) {
    // PKCS#8 ("BEGIN PRIVATE KEY") is already DER-wrapped.
    if (label === "PRIVATE KEY") return body;
    // PKCS#1 ("BEGIN RSA PRIVATE KEY") needs wrapping.
    if (label === "RSA PRIVATE KEY") return wrapPkcs1InPkcs8(body);
  }
  throw new Error(`Unsupported PEM type: ${label}`);
}

/** Import a PEM private key for RS256 signing. */
async function importPrivateKey(pem: string): Promise<CryptoKey> {
  const der = pemBodyToDer(pem);
  return crypto.subtle.importKey(
    "pkcs8",
    der,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

/**
 * Create a signed GitHub App JWT (valid for ~10 minutes).
 *
 * @param appId the numeric GitHub App id
 * @param privateKeyPem the App private key (PKCS#1 or PKCS#8 PEM)
 */
export async function createGithubAppJwt(
  appId: string,
  privateKeyPem: string,
): Promise<string> {
  const key = await importPrivateKey(privateKeyPem);

  const header = { alg: "RS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iat: now - 60,
    exp: now + 600,
    iss: appId,
  };

  const encodedHeader = bytesToBase64Url(utf8ToBytes(JSON.stringify(header)));
  const encodedPayload = bytesToBase64Url(utf8ToBytes(JSON.stringify(payload)));
  const signingInput = `${encodedHeader}.${encodedPayload}`;

  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    utf8ToBytes(signingInput),
  );
  const encodedSignature = bytesToBase64Url(new Uint8Array(signature));

  return `${signingInput}.${encodedSignature}`;
}
