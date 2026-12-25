/**
 * Repository path validation. All file reads/writes go through these helpers so
 * that a client can never escape the allowed `shared/` and `private/` roots or
 * address an arbitrary path in the GitHub repository.
 */

export const PUBLIC_ROOT = "shared";
export const PRIVATE_ROOT = "private";

// Characters that are invalid in a file name across both POSIX and Windows.
const INVALID_NAME_CHARS = /[<>:"|?*\\]/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

export interface OkResult {
  ok: true;
  /** Normalized repo-relative path with forward slashes and no leading/trailing slash. */
  path: string;
}

export interface ErrResult {
  ok: false;
  reason: string;
}

export type NormalizeResult = OkResult | ErrResult;

/**
 * Normalize and validate a raw, user-supplied repository path.
 *
 * Rejects:
 *  - empty paths
 *  - `.` and `..` segments (path traversal)
 *  - backslashes (Windows path confusion)
 *  - control characters / null bytes
 *  - empty segments (`//`)
 *  - file names with Windows-invalid characters, or leading/trailing space/dot
 */
export function normalizePath(raw: unknown): NormalizeResult {
  if (typeof raw !== "string") {
    return { ok: false, reason: "path must be a string" };
  }

  if (CONTROL_CHARS.test(raw)) {
    return { ok: false, reason: "path contains control characters" };
  }

  if (raw.includes("\\")) {
    return { ok: false, reason: "path must use forward slashes" };
  }

  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: false, reason: "path is empty" };
  }

  const segments = trimmed.split("/");
  for (const segment of segments) {
    if (segment.length === 0) {
      return { ok: false, reason: "path contains an empty segment" };
    }
    if (segment === "." || segment === "..") {
      return { ok: false, reason: "path traversal is not allowed" };
    }
    if (INVALID_NAME_CHARS.test(segment)) {
      return { ok: false, reason: `invalid file name: ${segment}` };
    }
    if (segment !== segment.trim()) {
      return { ok: false, reason: "file name must not have leading/trailing spaces" };
    }
    if (segment.startsWith(".") || segment.endsWith(".")) {
      return { ok: false, reason: "file name must not start or end with a dot" };
    }
  }

  return { ok: true, path: segments.join("/") };
}

/** True when `path` is `root` or a descendant of `root`. */
export function isUnderRoot(path: string, root: string): boolean {
  return path === root || path.startsWith(`${root}/`);
}

/**
 * Derive the top-level category of a validated path, e.g.
 * `shared/documents/report.pdf` -> `documents`.
 */
export function categoryOf(path: string): string {
  const segments = path.split("/");
  return segments[1] ?? "";
}

/** The visibility bucket (`shared` or `private`) a path belongs to. */
export function visibilityOf(path: string): "shared" | "private" {
  return isUnderRoot(path, PRIVATE_ROOT) ? "private" : "shared";
}
