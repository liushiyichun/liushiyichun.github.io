# Deployment

Deployment happens in this order. Steps 1–3 need no credentials; steps 4+
require GitHub App, Cloudflare, and an admin token.

## 1. Local verification (Windows)

```powershell
nvm use 24.23.0

pnpm install
pnpm build          # astro check + astro build + pagefind

cd worker
pnpm install
pnpm test           # Vitest business-logic tests
pnpm typecheck
```

All must pass before pushing.

## 2. Generate the admin API token

In a **separate** PowerShell window (not the Claude Code session):

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$token = -join ($bytes | ForEach-Object { $_.ToString("x2") })
Set-Clipboard -Value $token
$rng.Dispose()
$token = $null
Write-Host "Token copied to clipboard. Save it in your password manager."
```

Save the token in a password manager. Do not paste it into chat.

## 3. Configure GitHub App and Cloudflare

Follow [github-app-setup.md](github-app-setup.md) and
[cloudflare-setup.md](cloudflare-setup.md). You will collect:

- `GITHUB_APP_ID`
- `GITHUB_INSTALLATION_ID`
- `GITHUB_APP_PRIVATE_KEY`
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`
- `ADMIN_API_TOKEN`

## 4. Add GitHub Actions secrets

In `liushiyichun/liushiyichun.github.io` → **Settings → Secrets and variables →
Actions**, add all six secrets above.

Verify names only (values can't be read back):

```powershell
gh secret list --repo liushiyichun/liushiyichun.github.io
```

## 5. Push

```powershell
git add -A
git commit -m "Rebuild site on AstroPaper with file management + Worker"
git push origin main
```

Two workflows run:

- `Deploy Blog` — builds and publishes GitHub Pages.
- `Deploy Worker` — typechecks, tests, and deploys the Worker (only when
  `worker/**` changed).

## 6. Verify GitHub Pages

1. Switch Pages source to GitHub Actions (once):

   ```powershell
   gh api repos/liushiyichun/liushiyichun.github.io/pages -X POST -f build_type=workflow
   ```

2. Watch Actions: `gh run watch` (or the Actions tab).
3. Open `https://liushiyichun.github.io/` and confirm `/`, `/about/`,
   `/projects/`, `/files/`, `/posts/`.

## 7. Verify the Worker

```powershell
curl -s https://personal-files-api.<subdomain>.workers.dev/health
```

Expected: `{"status":"ok"}`.

## 8. Point the blog at the Worker

Update `WORKER_BASE_URL` in `src/config/worker.ts` to the deployed Worker URL and
push. The file pages then talk to the Worker.

## 9. End-to-end file test

1. Open `/admin/files/`, enter the admin token, verify.
2. Upload a small file to `shared/documents/`.
3. Confirm it appears in `/files/` and in
   `personal-files` (`gh api repos/liushiyichun/personal-files/contents/shared/documents`).
4. Download it and compare SHA256 (`Get-FileHash`).
5. Delete it from the admin page and confirm it's gone.
6. Upload a file to `private/` and confirm it does **not** appear in `/files/`.

## Re-running a workflow

Actions → `Deploy Blog` / `Deploy Worker` → **Run workflow** (manual
`workflow_dispatch`).
