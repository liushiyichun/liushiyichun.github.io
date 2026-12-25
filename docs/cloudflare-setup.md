# Cloudflare setup

The Worker runs on Cloudflare Workers. Local Wrangler is not used on Windows;
deployment happens in GitHub Actions via `cloudflare/wrangler-action@v4`.

## 1. Account

Create an account at <https://dash.cloudflare.com/> if you don't have one.

## 2. Account ID

Open the Workers dashboard. The **Account ID** is shown on the right side (or in
the URL). This is `CLOUDFLARE_ACCOUNT_ID`.

## 3. API token

1. Go to **My Profile → API Tokens** (or
   <https://dash.cloudflare.com/profile/api-tokens>).
2. **Create Token** → template **Edit Cloudflare Workers**.
3. Restrict **Account Resources** to your account.
4. Create and copy the token. This is `CLOUDFLARE_API_TOKEN`.

## 4. Add as GitHub Actions secrets

In the **blog** repository:

| Secret | Value |
|---|---|
| `CLOUDFLARE_API_TOKEN` | the API token |
| `CLOUDFLARE_ACCOUNT_ID` | the account ID |

## 5. Find the Worker URL

After the first successful `Deploy Worker` run, the Worker is available at:

```
https://personal-files-api.<your-subdomain>.workers.dev
```

The `<your-subdomain>` is the `workers.dev` subdomain of your account (shown in
the Workers dashboard).

Update `src/config/worker.ts` → `WORKER_BASE_URL` to this URL and push; the blog
rebuilds and the file pages point at the Worker.

## Deploy mechanism

The workflow calls `wrangler-action@v4` with `workingDirectory: worker` and the
`secrets` input. It runs `wrangler secret put` for each secret name
(`GITHUB_APP_ID`, `GITHUB_INSTALLATION_ID`, `GITHUB_APP_PRIVATE_KEY`,
`ADMIN_API_TOKEN`) using the values from the step's `env`, then `wrangler deploy`.
