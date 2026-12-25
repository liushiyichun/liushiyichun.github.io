# Security

## Secrets and keys

- **GitHub App private key** (`GITHUB_APP_PRIVATE_KEY`): stored only as a GitHub
  Actions secret and a Cloudflare Worker secret. Never committed, never in
  front-end code.
- **Admin API token** (`ADMIN_API_TOKEN`): same. The admin page keeps it in
  memory only (never `localStorage`).
- **Cloudflare API token / account id**: GitHub Actions secrets only.
- `.env`, `.dev.vars`, `*.pem`, `*.key`, `.wrangler/` are gitignored.

## Authentication and authorization

- `/api/admin/*` requires `Authorization: Bearer ADMIN_API_TOKEN`, compared in
  constant time.
- Anonymous callers may only read `shared/`; `private/` returns `404` and never
  appears in the public list.
- Public download of a `private/` path is rejected without revealing the path.

## Input validation

- Path traversal (`..`, leading `/`, empty segments) → `400`.
- Backslashes and Windows-invalid characters (`< > : " | ? *`) rejected.
- Upload size limited to `MAX_FILE_SIZE` (default 5 MiB) → `413`.
- Upload content is decoded from strict base64; invalid base64 → `400`.
- Overwrite is opt-in (`overwrite: true`); otherwise `409`.

## CORS

- `Access-Control-Allow-Origin` is only echoed for the blog origin
  (`https://liushiyichun.github.io`) and local dev origins.
- Preflight (`OPTIONS`) is answered with the allowed methods and headers.

## GitHub API

- Installation tokens are short-lived and cached in the isolate only.
- Upstream errors are mapped to HTTP statuses; no token is returned to the
  browser.

## Pre-deploy checklist

Run `pnpm build` (blog) and `cd worker && pnpm test && pnpm typecheck`. Then
verify:

- [ ] No `.pem` / `.key` / `.env` / `.dev.vars` committed (`git ls-files`).
- [ ] No token/secret string in `src/`, `worker/src/`, or workflow YAML.
- [ ] `private/` files absent from `GET /api/public/files`.
- [ ] Path traversal and private-path probes rejected.
- [ ] Admin endpoints return `401` without a token.
