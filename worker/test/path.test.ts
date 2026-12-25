import { describe, expect, it } from "vitest";
import {
  categoryOf,
  isUnderRoot,
  normalizePath,
  PRIVATE_ROOT,
  PUBLIC_ROOT,
  visibilityOf,
} from "../src/path";

describe("normalizePath", () => {
  it("accepts valid paths and strips slashes", () => {
    const r = normalizePath("  shared/documents/report.pdf  ");
    expect(r).toEqual({ ok: true, path: "shared/documents/report.pdf" });
  });

  it("rejects non-strings and empty input", () => {
    expect(normalizePath(null).ok).toBe(false);
    expect(normalizePath(123).ok).toBe(false);
    expect(normalizePath("").ok).toBe(false);
    expect(normalizePath("   ").ok).toBe(false);
  });

  it("rejects path traversal", () => {
    expect(normalizePath("../etc/passwd").ok).toBe(false);
    expect(normalizePath("shared/../../private/x").ok).toBe(false);
    expect(normalizePath("shared/..").ok).toBe(false);
    expect(normalizePath("a/./b").ok).toBe(false);
  });

  it("rejects backslashes and control characters", () => {
    expect(normalizePath("shared\\private\\x").ok).toBe(false);
    expect(normalizePath("shared/a\x00b").ok).toBe(false);
    expect(normalizePath("shared/a\nb").ok).toBe(false);
  });

  it("rejects empty segments and invalid file names", () => {
    expect(normalizePath("shared//a").ok).toBe(false);
    expect(normalizePath("/shared/a").ok).toBe(false);
    expect(normalizePath("shared/a:b").ok).toBe(false);
    expect(normalizePath("shared/a?b").ok).toBe(false);
    expect(normalizePath("shared/ .txt").ok).toBe(false);
    expect(normalizePath("shared/a. ").ok).toBe(false);
    expect(normalizePath("shared/.hidden").ok).toBe(false);
  });

  it("accepts unicode file names", () => {
    const r = normalizePath("shared/文档/说明.md");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.path).toBe("shared/文档/说明.md");
  });
});

describe("isUnderRoot", () => {
  it("accepts the root itself and its descendants", () => {
    expect(isUnderRoot("shared", PUBLIC_ROOT)).toBe(true);
    expect(isUnderRoot("shared/a.txt", PUBLIC_ROOT)).toBe(true);
    expect(isUnderRoot("shared/a/b.txt", PUBLIC_ROOT)).toBe(true);
  });

  it("rejects siblings and lookalikes", () => {
    expect(isUnderRoot("private/a.txt", PUBLIC_ROOT)).toBe(false);
    expect(isUnderRoot("shared2/a.txt", PUBLIC_ROOT)).toBe(false);
    expect(isUnderRoot("a.txt", PUBLIC_ROOT)).toBe(false);
    expect(isUnderRoot("shared/a.txt", PRIVATE_ROOT)).toBe(false);
  });
});

describe("derived helpers", () => {
  it("computes category and visibility", () => {
    expect(categoryOf("shared/documents/a.pdf")).toBe("documents");
    expect(categoryOf("private/backups/b.zip")).toBe("backups");
    expect(visibilityOf("shared/a")).toBe("shared");
    expect(visibilityOf("private/a")).toBe("private");
  });
});
