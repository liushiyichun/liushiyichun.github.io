import { describe, expect, it } from "vitest";
import { extractBearerToken, safeEqual, verifyAdminToken } from "../src/auth";

describe("extractBearerToken", () => {
  it("parses a bearer token", () => {
    expect(extractBearerToken("Bearer abc123")).toBe("abc123");
    expect(extractBearerToken("bearer abc123")).toBe("abc123");
    expect(extractBearerToken("  Bearer   abc123  ")).toBe("abc123");
  });

  it("returns null for missing/malformed headers", () => {
    expect(extractBearerToken(null)).toBeNull();
    expect(extractBearerToken("Basic abc")).toBeNull();
    expect(extractBearerToken("Bearer")).toBeNull();
  });
});

describe("safeEqual", () => {
  it("compares strings", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "ab")).toBe(false);
    expect(safeEqual("", "")).toBe(true);
  });
});

describe("verifyAdminToken", () => {
  const token = "0123456789abcdef0123456789abcdef";

  it("accepts the correct token", () => {
    expect(verifyAdminToken(`Bearer ${token}`, token)).toBe(true);
  });

  it("rejects wrong, missing, or absent tokens", () => {
    expect(verifyAdminToken(`Bearer wrong`, token)).toBe(false);
    expect(verifyAdminToken(null, token)).toBe(false);
    expect(verifyAdminToken(`Bearer ${token}`, undefined)).toBe(false);
    expect(verifyAdminToken(`Bearer ${token}`, null)).toBe(false);
  });
});
