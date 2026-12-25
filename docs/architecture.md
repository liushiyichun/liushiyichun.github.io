# Architecture

## Components

1. **GitHub Pages** hosts the static AstroPaper site. It is a User Pages site
   (`https://liushiyichun.github.io/`), so it is served from the repository root
   with base path `/`.

2. **AstroPaper blog** (`liushiyichun/liushiyichun.github.io`, public) contains:
   - `/` — home
   - `/about/` — personal introduction (markdown: `src/content/pages/about.md`)
   - `/projects/` — project showcase (`src/data/projects.ts`)
   - `/posts/` — the blog list (AstroPaper's native route; `/blog/` redirects here)
   - `/files/` — public file download page
   - `/admin/files/` — admin file console (not linked in navigation)

3. **Cloudflare Worker** (`worker/`, TypeScript) is the only component that talks
   to GitHub. It exposes a CORS-protected REST API consumed by `/files` and
   `/admin/files`.

4. **GitHub App** authenticates the Worker. The Worker signs a short-lived JWT
   with the App private key, exchanges it for an installation token, and uses
   that token for GitHub REST API calls.

5. **File repository** (`liushiyichun/personal-files`, private) stores the actual
   files under `shared/` (public) and `private/` (admin-only).

## Data flow

### Public download

```
Browser -> /files -> GET Worker /api/public/files|download
                      -> GitHub GET contents (shared/ only)
```

### Admin operations

```
Browser -> /admin/files -> POST/GET/DELETE Worker /api/admin/*
                            -> Authorization: Bearer ADMIN_API_TOKEN (checked)
                            -> GitHub App JWT -> installation token
                            -> GitHub REST API (shared/ and private/)
```

## Security boundaries

- The admin token and GitHub App private key live only in Worker secrets and
  GitHub Actions secrets, never in browser code or the repository.
- `shared/` is served without authentication; `private/` requires the admin
  token.
- Paths are validated against `shared/` and `private/` roots; traversal and
  Windows-invalid file names are rejected.
- CORS is restricted to the blog origin (plus local dev origins).

See [security.md](security.md) for the full checklist.

## Worker internals

```
worker/src/
├── index.ts     # routing, request handlers, error mapping
├── github.ts    # GitHub REST client (installation token, list/get/put/delete)
├── jwt.ts       # RS256 JWT signing for the GitHub App
├── auth.ts      # bearer token extraction + constant-time compare
├── path.ts      # path normalization and root checks
├── cors.ts      # CORS allowlist and preflight
├── encoding.ts  # base64 / UTF-8 helpers
├── http.ts      # JSON response + HttpError helpers
└── mime.ts      # extension -> MIME type
```

Business logic is pure TypeScript over Web platform APIs (`fetch`,
`crypto.subtle`, `TextEncoder`) so it runs under Vitest on Windows without a
workerd runtime.
