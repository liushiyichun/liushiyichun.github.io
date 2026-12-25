import { generateKeyPairSync } from "node:crypto";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { bytesToBase64, utf8ToBytes } from "../src/encoding";
import { GithubClient, GithubApiError } from "../src/github";

const CONFIG = {
  owner: "liushiyichun",
  repo: "personal-files",
  appId: "123",
  installationId: "456",
  privateKey: "",
  baseUrl: "https://api.github.com",
};

beforeAll(() => {
  // A throwaway key so the real JWT signing path runs in these tests.
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  CONFIG.privateKey = privateKey.export({ type: "pkcs1", format: "pem" }).toString();
});

/** Build a mock fetch that emulates the endpoints the client uses. */
function mockFetch(overrides: Record<string, (init: RequestInit) => Response> = {}) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchFn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init: init ?? {} });

    if (url.endsWith("/access_tokens")) {
      return new Response(
        JSON.stringify({ token: "it-abc", expires_at: new Date(Date.now() + 3600_000).toISOString() }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      );
    }

    const key = `${init?.method ?? "GET"} ${url.replace(CONFIG.baseUrl, "")}`;
    if (overrides[key]) return overrides[key](init!);

    return new Response(JSON.stringify({ message: "unexpected" }), { status: 500 });
  });
  return { fetchFn, calls };
}

describe("GithubClient", () => {
  it("requests an installation token with a JWT bearer", async () => {
    const { fetchFn, calls } = mockFetch();
    const client = new GithubClient({ ...CONFIG, fetch: fetchFn });
    const token = await client.getInstallationToken();
    expect(token).toBe("it-abc");

    const authCall = calls.find((c) => c.url.endsWith("/access_tokens"));
    expect(authCall).toBeTruthy();
    expect(authCall!.init.method).toBe("POST");
    const authz = String((authCall!.init.headers as Record<string, string>).Authorization ?? "");
    expect(authz).toMatch(/^Bearer /);
  });

  it("caches the installation token between calls", async () => {
    const { fetchFn, calls } = mockFetch();
    const client = new GithubClient({ ...CONFIG, fetch: fetchFn });
    await client.getInstallationToken();
    await client.getInstallationToken();
    expect(calls.filter((c) => c.url.endsWith("/access_tokens"))).toHaveLength(1);
  });

  it("lists files from a directory", async () => {
    const { fetchFn } = mockFetch({
      "GET /repos/liushiyichun/personal-files/contents/shared": () =>
        new Response(
          JSON.stringify([
            { name: "a.txt", path: "shared/a.txt", type: "file", size: 3, sha: "s1" },
            { name: "docs", path: "shared/docs", type: "dir", size: 0, sha: "s2" },
          ]),
          { status: 200 },
        ),
    });
    const client = new GithubClient({ ...CONFIG, fetch: fetchFn });
    const files = await client.listFiles("shared");
    expect(files).toHaveLength(2);
    expect(files[0]).toMatchObject({ name: "a.txt", type: "file", size: 3 });
    expect(files[1].type).toBe("dir");
  });

  it("returns empty list on 404", async () => {
    const { fetchFn } = mockFetch({
      "GET /repos/liushiyichun/personal-files/contents/shared": () =>
        new Response(JSON.stringify({ message: "Not Found" }), { status: 404 }),
    });
    const client = new GithubClient({ ...CONFIG, fetch: fetchFn });
    expect(await client.listFiles("shared")).toEqual([]);
  });

  it("fetches and decodes file content", async () => {
    const content = "hello world";
    const { fetchFn } = mockFetch({
      "GET /repos/liushiyichun/personal-files/contents/shared/a.txt": () =>
        new Response(
          JSON.stringify({
            name: "a.txt",
            path: "shared/a.txt",
            sha: "s1",
            size: content.length,
            content: bytesToBase64(utf8ToBytes(content)),
            encoding: "base64",
          }),
          { status: 200 },
        ),
    });
    const client = new GithubClient({ ...CONFIG, fetch: fetchFn });
    const file = await client.getFile("shared/a.txt");
    expect(file).not.toBeNull();
    expect(file!.sha).toBe("s1");
    expect(new TextDecoder().decode(file!.content)).toBe(content);
  });

  it("returns null for a missing file", async () => {
    const { fetchFn } = mockFetch({
      "GET /repos/liushiyichun/personal-files/contents/shared/nope": () =>
        new Response(JSON.stringify({ message: "Not Found" }), { status: 404 }),
    });
    const client = new GithubClient({ ...CONFIG, fetch: fetchFn });
    expect(await client.getFile("shared/nope")).toBeNull();
  });

  it("uploads base64 content and returns the new sha", async () => {
    let received: Record<string, unknown> = {};
    const { fetchFn } = mockFetch({
      "PUT /repos/liushiyichun/personal-files/contents/shared/new.txt": (init) => {
        received = JSON.parse(String(init.body));
        return new Response(
          JSON.stringify({ content: { sha: "new-sha", path: "shared/new.txt" } }),
          { status: 201 },
        );
      },
    });
    const client = new GithubClient({ ...CONFIG, fetch: fetchFn });
    const result = await client.putFile("shared/new.txt", utf8ToBytes("data"), "msg");
    expect(result.sha).toBe("new-sha");
    expect(received.content).toBe(bytesToBase64(utf8ToBytes("data")));
    expect(received.message).toBe("msg");
  });

  it("throws GithubApiError on upstream failure", async () => {
    const { fetchFn } = mockFetch({
      "DELETE /repos/liushiyichun/personal-files/contents/shared/a.txt": () =>
        new Response(JSON.stringify({ message: "boom" }), { status: 422 }),
    });
    const client = new GithubClient({ ...CONFIG, fetch: fetchFn });
    await expect(client.deleteFile("shared/a.txt", "s1", "msg")).rejects.toThrow(GithubApiError);
  });
});
