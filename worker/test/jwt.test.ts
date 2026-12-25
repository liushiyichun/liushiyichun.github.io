import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createGithubAppJwt, pemBodyToDer, wrapPkcs1InPkcs8 } from "../src/jwt";

/**
 * Generate a throwaway RSA key for the test. The public half is only used to
 * verify the signature produced by the WebCrypto signing path, so we know the
 * PKCS#1 -> PKCS#8 wrapping and RS256 signing are correct.
 */
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const privatePem = privateKey.export({ type: "pkcs1", format: "pem" }).toString();

function base64url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

describe("pemBodyToDer / wrapPkcs1InPkcs8", () => {
  it("wraps a PKCS#1 body into PKCS#8", () => {
    const der = pemBodyToDer(privatePem);
    // PKCS#8 always starts with 0x30 (SEQUENCE).
    expect(der[0]).toBe(0x30);
    expect(wrapPkcs1InPkcs8(new Uint8Array([0x30, 0x00]))[0]).toBe(0x30);
  });

  it("rejects non-PEM input", () => {
    expect(() => pemBodyToDer("not a pem")).toThrow();
  });
});

describe("createGithubAppJwt", () => {
  it("produces a JWT whose RS256 signature verifies against the public key", async () => {
    const jwt = await createGithubAppJwt("123456", privatePem);

    const [header, payload, signature] = jwt.split(".");
    expect(header).toBeTruthy();
    expect(payload).toBeTruthy();
    expect(signature).toBeTruthy();

    const headerJson = JSON.parse(Buffer.from(header, "base64url").toString());
    expect(headerJson).toEqual({ alg: "RS256", typ: "JWT" });

    const payloadJson = JSON.parse(Buffer.from(payload, "base64url").toString());
    expect(payloadJson.iss).toBe("123456");
    expect(payloadJson.exp - payloadJson.iat).toBe(660);

    // Verify signature with node:crypto.
    const verify = (await import("node:crypto")).verify;
    const ok = verify(
      "RSA-SHA256",
      Buffer.from(`${header}.${payload}`),
      publicKey,
      Buffer.from(signature, "base64url"),
    );
    expect(ok).toBe(true);
  });

  it("sets iat/exp to the expected window", async () => {
    const jwt = await createGithubAppJwt("1", privatePem);
    const payload = JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString());
    const now = Math.floor(Date.now() / 1000);
    expect(payload.iat).toBeGreaterThanOrEqual(now - 90);
    expect(payload.iat).toBeLessThanOrEqual(now);
    expect(payload.exp).toBe(payload.iat + 660);
  });
});
