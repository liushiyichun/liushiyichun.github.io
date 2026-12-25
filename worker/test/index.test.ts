import { generateKeyPairSync } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { bytesToBase64, utf8ToBytes } from "../src/encoding";
import { handleRequest, type Env } from "../src/index";

const ADMIN_TOKEN = "test-admin-token-0123456789abcdef";

/** In-memory GitHub repository emulation. */
type Tree = Map<string, string>; // path -> utf8 content

function makeEnv(overrides: Partial<Env> = {}): Env {
  return {
    GITHUB_APP_ID: "1",
    GITHUB_INSTALLATION_ID: "1",
    GITHUB_APP_PRIVATE_KEY: privatePem,
    GITHUB_OWNER: "liushiyichun",
    GITHUB_REPO: "personal-files",
    ADMIN_API_TOKEN: ADMIN_TOKEN,
    ...overrides,
  };
}

function githubContentsMock(tree: Tree, listChildren: (dir: string) => unknown[]) {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";

    if (url.endsWith("/access_tokens") && method === "POST") {
      return new Response(
        JSON.stringify({ token: "it-abc", expires_at: new Date(Date.now() + 3600_000).toISOString() }),
        { status: 201 },
      );
    }

    const contentsMatch = /\/repos\/liushiyichun\/personal-files\/contents\/(.*)$/.exec(url);
    if (contentsMatch) {
      const path = decodeURIComponent(contentsMatch[1]);

      if (method === "GET") {
        if (tree.has(path)) {
          const content = tree.get(path)!;
          return new Response(
            JSON.stringify({
              name: path.split("/").pop(),
              path,
              sha: `sha-${path}`,
              size: content.length,
              content: bytesToBase64(utf8ToBytes(content)),
              encoding: "base64",
            }),
            { status: 200 },
          );
        }
        const children = listChildren(path);
        if (children.length > 0) {
          return new Response(JSON.stringify(children), { status: 200 });
        }
        return new Response(JSON.stringify({ message: "Not Found" }), { status: 404 });
      }

      if (method === "PUT") {
        const body = JSON.parse(String(init?.body));
        tree.set(path, new TextDecoder().decode(Uint8Array.from(atob2(body.content))));
        return new Response(JSON.stringify({ content: { sha: `sha-new-${path}`, path } }), {
          status: 201,
        });
      }

      if (method === "DELETE") {
        tree.delete(path);
        return new Response(JSON.stringify({}), { status: 200 });
      }
    }

    return new Response(JSON.stringify({ message: "unexpected request" }), { status: 500 });
  });
}

// minimal base64 decode helper for the mock (avoids importing Node Buffer in prod path)
function atob2(s: string): number[] {
  const clean = s.replace(/\s+/g, "");
  const bytes: number[] = [];
  const map = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = map.indexOf(clean[i]);
    const c1 = map.indexOf(clean[i + 1]);
    const c2 = clean[i + 2] === "=" ? -1 : map.indexOf(clean[i + 2]);
    const c3 = clean[i + 3] === "=" ? -1 : map.indexOf(clean[i + 3]);
    bytes.push((c0 << 2) | (c1 >> 4));
    if (c2 !== -1) bytes.push(((c1 & 0xf) << 4) | (c2 >> 2));
    if (c3 !== -1) bytes.push(((c2 & 0x3) << 6) | c3);
  }
  return bytes;
}

function listChildrenOf(tree: Tree) {
  return (dir: string) => {
    const prefix = dir === "" ? "" : `${dir}/`;
    const seen = new Map<string, { name: string; path: string; type: string; size: number; sha: string }>();
    for (const p of tree.keys()) {
      if (!p.startsWith(prefix)) continue;
      const rest = p.slice(prefix.length);
      const first = rest.split("/")[0];
      if (seen.has(first)) continue;
      const isFile = !rest.includes("/");
      seen.set(first, {
        name: first,
        path: dir === "" ? first : `${dir}/${first}`,
        type: isFile ? "file" : "dir",
        size: isFile ? tree.get(p)!.length : 0,
        sha: `sha-${p}`,
      });
    }
    return [...seen.values()];
  };
}

let privatePem: string;
let fetchSpy: ReturnType<typeof githubContentsMock>;

beforeAll(() => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  privatePem = privateKey.export({ type: "pkcs1", format: "pem" }).toString();
});

afterAll(() => {
  vi.unstubAllGlobals();
});

function setup(tree: Tree) {
  fetchSpy = githubContentsMock(tree, listChildrenOf(tree));
  vi.stubGlobal("fetch", fetchSpy);
}

function req(method: string, path: string, init: { headers?: Record<string, string>; body?: string } = {}) {
  return new Request(`https://files-api.example.workers.dev${path}`, {
    method,
    headers: { Origin: "https://liushiyichun.github.io", ...init.headers },
    body: init.body,
  });
}

describe("worker routes", () => {
  it("GET /health returns 200 ok", async () => {
    setup(new Map());
    const res = await handleRequest(req("GET", "/health"), makeEnv());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
  });

  it("OPTIONS preflight returns 204 with CORS headers", async () => {
    setup(new Map());
    const res = await handleRequest(req("OPTIONS", "/api/admin/files"), makeEnv());
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("https://liushiyichun.github.io");
  });

  it("public list returns only shared files", async () => {
    setup(
      new Map([
        ["shared/documents/hello.txt", "hello"],
        ["private/backups/secret.txt", "secret"],
      ]),
    );
    const res = await handleRequest(req("GET", "/api/public/files"), makeEnv());
    expect(res.status).toBe(200);
    const data = (await res.json()) as { files: { path: string }[] };
    expect(data.files.map((f) => f.path)).toEqual(["shared/documents/hello.txt"]);
  });

  it("public download serves shared content", async () => {
    setup(new Map([["shared/documents/hello.txt", "hello world"]]));
    const res = await handleRequest(
      req("GET", "/api/public/download?path=shared%2Fdocuments%2Fhello.txt"),
      makeEnv(),
    );
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("hello world");
  });

  it("public download of a private path returns 404 (not leaked)", async () => {
    setup(new Map([["private/backups/secret.txt", "secret"]]));
    const res = await handleRequest(
      req("GET", "/api/public/download?path=private%2Fbackups%2Fsecret.txt"),
      makeEnv(),
    );
    expect(res.status).toBe(404);
  });

  it("path traversal is rejected with 400", async () => {
    setup(new Map());
    const res = await handleRequest(req("GET", "/api/public/download?path=..%2F..%2Fetc"), makeEnv());
    expect(res.status).toBe(400);
  });

  it("anonymous admin access is rejected with 401", async () => {
    setup(new Map());
    const list = await handleRequest(req("GET", "/api/admin/files"), makeEnv());
    expect(list.status).toBe(401);

    const upload = await handleRequest(
      req("POST", "/api/admin/upload", { body: JSON.stringify({ path: "shared/a.txt", contentBase64: "aGk=" }) }),
      makeEnv(),
    );
    expect(upload.status).toBe(401);

    const del = await handleRequest(req("DELETE", "/api/admin/files?path=shared%2Fa.txt"), makeEnv());
    expect(del.status).toBe(401);
  });

  it("admin list returns shared and private files when authenticated", async () => {
    setup(
      new Map([
        ["shared/a.txt", "a"],
        ["private/b.txt", "b"],
      ]),
    );
    const res = await handleRequest(
      req("GET", "/api/admin/files", { headers: { Authorization: `Bearer ${ADMIN_TOKEN}` } }),
      makeEnv(),
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as { files: { path: string; visibility: string }[] };
    expect(data.files).toHaveLength(2);
    expect(data.files.find((f) => f.path === "private/b.txt")?.visibility).toBe("private");
  });

  it("admin can upload a new file", async () => {
    const tree = new Map<string, string>();
    setup(tree);
    const res = await handleRequest(
      req("POST", "/api/admin/upload", {
        headers: { Authorization: `Bearer ${ADMIN_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ path: "shared/documents/new.txt", contentBase64: bytesToBase64(utf8ToBytes("new content")) }),
      }),
      makeEnv(),
    );
    expect(res.status).toBe(201);
    expect(tree.get("shared/documents/new.txt")).toBe("new content");
  });

  it("upload rejects oversized files with 413", async () => {
    setup(new Map());
    const res = await handleRequest(
      req("POST", "/api/admin/upload", {
        headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
        body: JSON.stringify({ path: "shared/big.txt", contentBase64: bytesToBase64(utf8ToBytes("this is more than ten bytes")) }),
      }),
      makeEnv({ MAX_FILE_SIZE: "10" }),
    );
    expect(res.status).toBe(413);
  });

  it("upload refuses to overwrite without the overwrite flag (409)", async () => {
    const tree = new Map([["shared/a.txt", "original"]]);
    setup(tree);
    const res = await handleRequest(
      req("POST", "/api/admin/upload", {
        headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
        body: JSON.stringify({ path: "shared/a.txt", contentBase64: bytesToBase64(utf8ToBytes("replacement")) }),
      }),
      makeEnv(),
    );
    expect(res.status).toBe(409);
    expect(tree.get("shared/a.txt")).toBe("original");
  });

  it("admin can download a private file", async () => {
    setup(new Map([["private/backups/secret.txt", "secret"]]));
    const res = await handleRequest(
      req("GET", "/api/admin/download?path=private%2Fbackups%2Fsecret.txt", {
        headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      }),
      makeEnv(),
    );
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("secret");
  });

  it("admin can delete a file", async () => {
    const tree = new Map([["shared/a.txt", "a"]]);
    setup(tree);
    const res = await handleRequest(
      req("DELETE", "/api/admin/files?path=shared%2Fa.txt", {
        headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      }),
      makeEnv(),
    );
    expect(res.status).toBe(200);
    expect(tree.has("shared/a.txt")).toBe(false);
  });

  it("unknown route returns 404", async () => {
    setup(new Map());
    const res = await handleRequest(req("GET", "/nope"), makeEnv());
    expect(res.status).toBe(404);
  });
});
