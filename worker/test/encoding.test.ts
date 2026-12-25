import { describe, expect, it } from "vitest";
import {
  base64ToBytes,
  bytesToBase64,
  bytesToBase64Url,
  bytesToUtf8,
  formatBytes,
  utf8ToBytes,
} from "../src/encoding";

describe("encoding", () => {
  it("round-trips empty bytes", () => {
    expect(bytesToBase64(new Uint8Array(0))).toBe("");
    expect(base64ToBytes("")).toEqual(new Uint8Array(0));
  });

  it("round-trips binary data (all byte values)", () => {
    const bytes = new Uint8Array(256);
    for (let i = 0; i < 256; i++) bytes[i] = i;
    const encoded = bytesToBase64(bytes);
    expect(base64ToBytes(encoded)).toEqual(bytes);
  });

  it("matches known base64 vectors", () => {
    expect(bytesToBase64(utf8ToBytes("Hello"))).toBe("SGVsbG8=");
    expect(bytesToUtf8(base64ToBytes("SGVsbG8="))).toBe("Hello");
  });

  it("tolerates newlines in base64 input (GitHub wraps content)", () => {
    const bytes = utf8ToBytes("a somewhat longer string that github might wrap");
    const encoded = bytesToBase64(bytes);
    const wrapped = encoded.replace(/(.{8})/g, "$1\n");
    expect(base64ToBytes(wrapped)).toEqual(bytes);
  });

  it("rejects invalid base64", () => {
    expect(() => base64ToBytes("not!!base64")).toThrow();
    expect(() => base64ToBytes("abc")).toThrow(); // bad length
  });

  it("produces unpadded base64url", () => {
    expect(bytesToBase64Url(utf8ToBytes('{"a":1}'))).toBe("eyJhIjoxfQ");
  });

  it("formats byte sizes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1023)).toBe("1023 B");
    expect(formatBytes(1024)).toBe("1.00 KiB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.00 MiB");
  });
});
