# GitHub App setup

The Worker needs a GitHub App so it can read/write the **private** file
repository without a personal access token.

## Create the App

1. Open <https://github.com/settings/apps> → **New GitHub App**.
2. **GitHub App name**: e.g. `personal-files-worker`.
3. **Homepage URL**: `https://github.com/liushiyichun/liushiyichun.github.io`.
4. **Webhook**: uncheck **Active** (not used).
5. **Permissions** → **Repository permissions**:
   - `Contents` → **Read and write**
   - `Metadata` → **Read-only** (auto-set)
6. **Where can this GitHub App be installed?** → **Only on this account**.
7. Click **Create GitHub App**.

## Record values

On the App's **General** page:

- **App ID** → this is `GITHUB_APP_ID`.
- Scroll to **Private keys** → **Generate a private key**. A `.pem` file
  downloads. This is `GITHUB_APP_PRIVATE_KEY`. **Save it in your password
  manager.** Never paste it into a chat message.

## Install on the file repository

1. On the App page, open **Install App**.
2. Choose **Only select repositories** → `personal-files`.
3. After installing, the browser URL ends with `installations/<id>` — that
   number is `GITHUB_INSTALLATION_ID`.

Alternatively:

```powershell
gh api /user/installations --jq '.installations[] | {id, account: .account.login}'
```

## Add as GitHub Actions secrets

In the **blog** repository (`liushiyichun/liushiyichun.github.io`):

Settings → Secrets and variables → Actions → New repository secret:

| Secret | Value |
|---|---|
| `GITHUB_APP_ID` | the App ID |
| `GITHUB_INSTALLATION_ID` | the installation ID |
| `GITHUB_APP_PRIVATE_KEY` | the full PEM (including `-----BEGIN/END-----`) |

These are consumed by `Deploy Worker` and pushed to the Worker as secrets.

## Rotating the private key

1. Generate a new private key on the App page.
2. Update the `GITHUB_APP_PRIVATE_KEY` secret.
3. Re-run the `Deploy Worker` workflow (Actions → Deploy Worker → Run workflow).
