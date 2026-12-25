/**
 * Cloudflare Worker entry point.
 *
 * The Worker is the only component that talks to the GitHub API. It authenticates
 * as a GitHub App (via a signed JWT + installation token) and exposes a small,
 * CORS-protected REST surface consumed by the blog's public and admin pages.
 */

import { verifyAdminToken } from "./auth";
import { corsHeaders, parseAllowedOrigins, preflightResponse } from "./cors";
import { base64ToBytes } from "./encoding";
import { GithubClient, type FileEntry, type FileContent } from "./github";
import { errorJson, HttpError, json, toHttpError } from "./http";
import { contentTypeFor } from "./mime";
import {
  categoryOf,
  isUnderRoot,
  normalizePath,
  PRIVATE_ROOT,
  PUBLIC_ROOT,
  visibilityOf,
} from "./path";

export interface Env {
  GITHUB_APP_ID: string;
  GITHUB_INSTALLATION_ID: string;
  GITHUB_APP_PRIVATE_KEY: string;
  GITHUB_OWNER?: string;
  GITHUB_REPO?: string;
  ADMIN_API_TOKEN?: string;
  MAX_FILE_SIZE?: string;
  ALLOWED_ORIGINS?: string;
}

const DEFAULT_MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MiB
const MAX_DEPTH = 8;
const MAX_ENTRIES = 5000;

function maxFileSize(env: Env): number {
  const raw = env.MAX_FILE_SIZE?.trim();
  if (!raw) return DEFAULT_MAX_FILE_SIZE;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_MAX_FILE_SIZE;
}

function makeClient(env: Env): GithubClient {
  return new GithubClient({
    owner: env.GITHUB_OWNER || "liushiyichun",
    repo: env.GITHUB_REPO || "personal-files",
    appId: env.GITHUB_APP_ID,
    installationId: env.GITHUB_INSTALLATION_ID,
    privateKey: env.GITHUB_APP_PRIVATE_KEY.replace(/\\n/g, "\n"),
  });
}

/** Recursively collect files under a directory (bounded depth and count). */
async function walkFiles(client: GithubClient, dir: string, depth = 0): Promise<FileEntry[]> {
  if (depth > MAX_DEPTH) return [];
  const entries = await client.listFiles(dir);
  const files: FileEntry[] = [];
  for (const entry of entries) {
    if (files.length >= MAX_ENTRIES) break;
    if (entry.type === "file") {
      files.push(entry);
    } else if (entry.type === "dir") {
      const children = await walkFiles(client, entry.path, depth + 1);
      files.push(...children);
    }
  }
  return files.slice(0, MAX_ENTRIES);
}

function publicFileView(entry: FileEntry) {
  return {
    name: entry.name,
    path: entry.path,
    category: categoryOf(entry.path),
    size: entry.size,
    sha: entry.sha,
    downloadUrl: `/api/public/download?path=${encodeURIComponent(entry.path)}`,
  };
}

function adminFileView(entry: FileEntry) {
  return {
    name: entry.name,
    path: entry.path,
    category: categoryOf(entry.path),
    visibility: visibilityOf(entry.path),
    size: entry.size,
    sha: entry.sha,
    downloadUrl: `/api/admin/download?path=${encodeURIComponent(entry.path)}`,
  };
}

function requireAdmin(request: Request, env: Env): void {
  if (!verifyAdminToken(request.headers.get("Authorization"), env.ADMIN_API_TOKEN)) {
    throw new HttpError(401, "unauthorized", "invalid or missing admin token");
  }
}

/**
 * Validate a public download path. Malformed paths return 400; a well-formed
 * path outside `shared/` returns 404 so we do not reveal the repository layout.
 */
function resolvePublicPath(raw: unknown): string {
  const normalized = normalizePath(raw);
  if (!normalized.ok) throw new HttpError(400, "invalid_path", normalized.reason);
  if (!isUnderRoot(normalized.path, PUBLIC_ROOT)) {
    throw new HttpError(404, "not_found", "file not found");
  }
  return normalized.path;
}

/** Same as above, but admin callers may address `shared/` or `private/`. */
function resolveAdminPath(raw: unknown): string {
  const normalized = normalizePath(raw);
  if (!normalized.ok) throw new HttpError(400, "invalid_path", normalized.reason);
  if (!isUnderRoot(normalized.path, PUBLIC_ROOT) && !isUnderRoot(normalized.path, PRIVATE_ROOT)) {
    throw new HttpError(404, "not_found", "file not found");
  }
  return normalized.path;
}

function contentDisposition(name: string): string {
  const fallback = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_") || "download";
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

function fileResponse(file: FileContent): Response {
  const headers = new Headers();
  headers.set("Content-Type", contentTypeFor(file.name));
  headers.set("Content-Length", String(file.content.length));
  headers.set("Content-Disposition", contentDisposition(file.name));
  headers.set("Cache-Control", "private, no-store");
  return new Response(file.content, { status: 200, headers });
}

async function handlePublicList(env: Env): Promise<Response> {
  const client = makeClient(env);
  const files = await walkFiles(client, "shared");
  return json({ files: files.map(publicFileView) });
}

async function handleAdminList(request: Request, env: Env): Promise<Response> {
  requireAdmin(request, env);
  const client = makeClient(env);
  const shared = await walkFiles(client, "shared");
  const priv = await walkFiles(client, "private");
  const files = [...shared, ...priv].map(adminFileView);
  return json({ files });
}

async function handlePublicDownload(url: URL, env: Env): Promise<Response> {
  const path = resolvePublicPath(url.searchParams.get("path"));
  const client = makeClient(env);
  const file = await client.getFile(path);
  if (!file) throw new HttpError(404, "not_found", "file not found");
  return fileResponse(file);
}

async function handleAdminDownload(request: Request, url: URL, env: Env): Promise<Response> {
  requireAdmin(request, env);
  const path = resolveAdminPath(url.searchParams.get("path"));
  const client = makeClient(env);
  const file = await client.getFile(path);
  if (!file) throw new HttpError(404, "not_found", "file not found");
  return fileResponse(file);
}

async function handleUpload(request: Request, env: Env): Promise<Response> {
  requireAdmin(request, env);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new HttpError(400, "bad_request", "expected a JSON body");
  }

  const { path, contentBase64, overwrite } = (body ?? {}) as {
    path?: unknown;
    contentBase64?: unknown;
    overwrite?: unknown;
  };

  const targetPath = resolveAdminPath(path);

  if (typeof contentBase64 !== "string") {
    throw new HttpError(400, "bad_request", "contentBase64 is required");
  }

  let content: Uint8Array;
  try {
    content = base64ToBytes(contentBase64);
  } catch {
    throw new HttpError(400, "bad_request", "contentBase64 is not valid base64");
  }

  if (content.length === 0) {
    throw new HttpError(400, "bad_request", "file content is empty");
  }

  const limit = maxFileSize(env);
  if (content.length > limit) {
    throw new HttpError(413, "payload_too_large", `file exceeds ${limit} bytes`);
  }

  const client = makeClient(env);
  let sha: string | undefined;
  const existing = await client.getFile(targetPath);
  if (existing) {
    if (overwrite !== true) {
      throw new HttpError(409, "conflict", "file already exists; set overwrite to replace it");
    }
    sha = existing.sha;
  }

  const message = `chore: upload ${targetPath}`;
  const result = await client.putFile(targetPath, content, message, sha);
  return json({ ok: true, path: result.path, sha: result.sha, size: content.length }, 201);
}

async function handleDelete(request: Request, url: URL, env: Env): Promise<Response> {
  requireAdmin(request, env);
  const targetPath = resolveAdminPath(url.searchParams.get("path"));
  const client = makeClient(env);
  const file = await client.getFile(targetPath);
  if (!file) throw new HttpError(404, "not_found", "file not found");

  const message = `chore: delete ${targetPath}`;
  await client.deleteFile(targetPath, file.sha, message);
  return json({ ok: true, path: targetPath });
}

function applyCors(res: Response, cors: Record<string, string>): Response {
  const headers = new Headers(res.headers);
  for (const [key, value] of Object.entries(cors)) {
    headers.set(key, value);
  }
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

export async function handleRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  const allowedOrigins = parseAllowedOrigins(env.ALLOWED_ORIGINS);

  if (request.method === "OPTIONS") {
    return preflightResponse(origin, allowedOrigins);
  }

  const cors = corsHeaders(origin, allowedOrigins);

  try {
    let response: Response;
    const { pathname } = url;

    if (request.method === "GET" && pathname === "/health") {
      response = json({ status: "ok" });
    } else if (request.method === "GET" && pathname === "/api/public/files") {
      response = await handlePublicList(env);
    } else if (request.method === "GET" && pathname === "/api/public/download") {
      response = await handlePublicDownload(url, env);
    } else if (request.method === "GET" && pathname === "/api/admin/files") {
      response = await handleAdminList(request, env);
    } else if (request.method === "GET" && pathname === "/api/admin/download") {
      response = await handleAdminDownload(request, url, env);
    } else if (request.method === "POST" && pathname === "/api/admin/upload") {
      response = await handleUpload(request, env);
    } else if (request.method === "DELETE" && pathname === "/api/admin/files") {
      response = await handleDelete(request, url, env);
    } else {
      response = errorJson(404, "not_found", "Not found");
    }

    return applyCors(response, cors);
  } catch (err) {
    const httpErr = toHttpError(err);
    return applyCors(errorJson(httpErr.status, httpErr.code, httpErr.message), cors);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return handleRequest(request, env);
  },
};
