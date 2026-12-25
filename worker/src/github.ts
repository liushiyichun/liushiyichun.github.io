/**
 * GitHub REST API client backed by a GitHub App installation token.
 *
 * The `fetch` implementation is injectable so the whole client can be exercised
 * in Vitest against a mocked HTTP layer, with no network access.
 */

import { base64ToBytes, bytesToBase64 } from "./encoding";
import { createGithubAppJwt } from "./jwt";

export interface GithubConfig {
  owner: string;
  repo: string;
  appId: string;
  installationId: string;
  privateKey: string;
  baseUrl?: string;
  fetch?: typeof fetch;
}

export interface FileEntry {
  name: string;
  path: string;
  type: "file" | "dir";
  size: number;
  sha: string;
}

export interface FileContent {
  name: string;
  path: string;
  sha: string;
  size: number;
  content: Uint8Array;
}

const DEFAULT_BASE_URL = "https://api.github.com";
const ACCEPT_HEADER = "application/vnd.github+json";
const API_VERSION = "2022-11-28";

export class GithubClient {
  private readonly cfg: GithubConfig;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private token: string | null = null;
  private tokenExpiresAt = 0;

  constructor(cfg: GithubConfig) {
    this.cfg = cfg;
    this.baseUrl = (cfg.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.fetchImpl = (cfg.fetch ?? fetch).bind(globalThis);
  }

  /** Obtain (and cache) a short-lived installation access token. */
  async getInstallationToken(): Promise<string> {
    // Refresh a minute early to avoid hitting an expired token mid-request.
    if (this.token && Date.now() < this.tokenExpiresAt - 60_000) {
      return this.token;
    }

    const jwt = await createGithubAppJwt(this.cfg.appId, this.cfg.privateKey);
    const res = await this.fetchImpl(
      `${this.baseUrl}/app/installations/${this.cfg.installationId}/access_tokens`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${jwt}`,
          Accept: ACCEPT_HEADER,
          "X-GitHub-Api-Version": API_VERSION,
          "User-Agent": "personal-files-worker",
        },
      },
    );

    if (!res.ok) {
      throw new GithubApiError(res.status, await readErrorMessage(res));
    }

    const data = (await res.json()) as { token: string; expires_at: string };
    this.token = data.token;
    this.tokenExpiresAt = Date.parse(data.expires_at);
    return this.token;
  }

  private async authedRequest(path: string, init: RequestInit = {}): Promise<Response> {
    const token = await this.getInstallationToken();
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${token}`);
    headers.set("Accept", ACCEPT_HEADER);
    headers.set("X-GitHub-Api-Version", API_VERSION);
    headers.set("User-Agent", "personal-files-worker");
    if (init.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    return this.fetchImpl(`${this.baseUrl}${path}`, { ...init, headers });
  }

  /** List the immediate children of a directory (or a single file). */
  async listFiles(dir: string): Promise<FileEntry[]> {
    const res = await this.authedRequest(
      `/repos/${this.cfg.owner}/${this.cfg.repo}/contents/${encodePath(dir)}`,
    );
    if (res.status === 404) return [];
    if (!res.ok) throw new GithubApiError(res.status, await readErrorMessage(res));

    const data = (await res.json()) as unknown;
    const entries = Array.isArray(data) ? data : [data];
    return entries.map((raw) => {
      const e = raw as { name: string; path: string; type: string; size: number; sha: string };
      return {
        name: e.name,
        path: e.path,
        type: e.type === "dir" ? "dir" : "file",
        size: typeof e.size === "number" ? e.size : 0,
        sha: e.sha,
      };
    });
  }

  /** Fetch a single file's content and metadata, or null when it does not exist. */
  async getFile(path: string): Promise<FileContent | null> {
    const res = await this.authedRequest(
      `/repos/${this.cfg.owner}/${this.cfg.repo}/contents/${encodePath(path)}`,
    );
    if (res.status === 404) return null;
    if (!res.ok) throw new GithubApiError(res.status, await readErrorMessage(res));

    const data = (await res.json()) as {
      name: string;
      path: string;
      sha: string;
      size: number;
      content?: string;
      encoding?: string;
    };
    if (!data.content) {
      throw new GithubApiError(400, "requested path is not a file");
    }
    const content = base64ToBytes(data.content);
    return {
      name: data.name,
      path: data.path,
      sha: data.sha,
      size: content.length,
      content,
    };
  }

  /**
   * Create or update a file. When `sha` is omitted the path must not already
   * exist; when provided it must match the current blob (otherwise GitHub
   * returns 409 and we surface it as a conflict).
   */
  async putFile(
    path: string,
    content: Uint8Array,
    message: string,
    sha?: string,
  ): Promise<{ sha: string; path: string }> {
    const body: Record<string, unknown> = {
      message,
      content: bytesToBase64(content),
    };
    if (sha) body.sha = sha;

    const res = await this.authedRequest(
      `/repos/${this.cfg.owner}/${this.cfg.repo}/contents/${encodePath(path)}`,
      {
        method: "PUT",
        body: JSON.stringify(body),
      },
    );
    if (!res.ok) throw new GithubApiError(res.status, await readErrorMessage(res));

    const data = (await res.json()) as { content?: { sha?: string; path?: string } };
    return { sha: data.content?.sha ?? "", path: data.content?.path ?? path };
  }

  /** Delete a file. The caller must supply the current blob SHA. */
  async deleteFile(path: string, sha: string, message: string): Promise<void> {
    const res = await this.authedRequest(
      `/repos/${this.cfg.owner}/${this.cfg.repo}/contents/${encodePath(path)}`,
      {
        method: "DELETE",
        body: JSON.stringify({ message, sha }),
      },
    );
    if (!res.ok) throw new GithubApiError(res.status, await readErrorMessage(res));
  }
}

/** Error carrying the upstream HTTP status for the Worker to map. */
export class GithubApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "GithubApiError";
    this.status = status;
  }
}

async function readErrorMessage(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { message?: string };
    return data.message ?? res.statusText;
  } catch {
    return res.statusText;
  }
}

/**
 * Encode a repository path for a URL. GitHub accepts `/` in the path so we
 * keep those, encoding only the characters that are unsafe in a URL segment.
 */
function encodePath(path: string): string {
  return path
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}
