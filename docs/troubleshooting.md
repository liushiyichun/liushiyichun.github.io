# Troubleshooting

## `astro check` fails in a `<script>` block

AstroPaper type-checks `<script>` blocks as JavaScript. Keep client scripts in
plain JavaScript (no TypeScript annotations), or move typed logic to a `.ts`
module imported by the script.

## pnpm install fails with `ERR_PNPM_IGNORED_BUILDS`

A dependency needs its build script approved. Each package has a
`pnpm-workspace.yaml` with an `allowBuilds` entry (`esbuild`, `sharp`,
`pagefind`). Add the missing package there.

## Worker deploy fails with `403` / `INVALID_TOKEN` from Cloudflare

`CLOUDFLARE_API_TOKEN` is missing or lacks the **Edit Cloudflare Workers**
permission. Re-check the token scope and `CLOUDFLARE_ACCOUNT_ID`.

## Worker returns `github_error: 401` on file operations

The GitHub App credentials are wrong. Check:

- `GITHUB_APP_ID` / `GITHUB_INSTALLATION_ID` are numeric strings.
- The private key is the full PEM and is stored in the **blog** repo secrets.
- The App is installed on `personal-files` with **Contents: Read and write**.

## Private file shows up in the public list

Confirm the file's path starts with `private/` (not `shared/`). The public list
only walks `shared/`.

## File page shows "backend not configured"

`WORKER_BASE_URL` in `src/config/worker.ts` still has the `.example` placeholder.
Update it to the deployed Worker URL and push.

## 413 on a ~5 MiB upload

The default limit is 5 MiB. Raise `MAX_FILE_SIZE` in `worker/wrangler.jsonc`
(and note Cloudflare's request-size limits) or split the file.

## GitHub Pages serves the old template

Ensure Pages source is **GitHub Actions** (see
[github-pages.md](github-pages.md)) and that `Deploy Blog` completed
successfully.

## Actions log shows `deploy-pages` permission errors

The blog workflow's `permissions` must include `pages: write` and
`id-token: write` (they are set in the workflow).
