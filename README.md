# liushiyichun.github.io

Personal site: an AstroPaper-based blog with project showcase and a file
download / management system backed by a Cloudflare Worker.

## Repositories

| Repository | Role | Visibility |
|---|---|---|
| `liushiyichun/liushiyichun.github.io` | Blog + file pages + Worker source | Public |
| `liushiyichun/personal-files` | File storage (`shared/` and `private/`) | Private |

The blog repository holds only site code and the Worker. Uploaded files live in
the private `personal-files` repository and are accessed through a GitHub App,
never directly.

## Architecture

```
GitHub Pages (AstroPaper blog)
      │
      ├── /files  (public downloads)
      └── /admin/files (admin console)
                 │
                 v
        Cloudflare Worker
                 │  GitHub App JWT -> installation token
                 v
        GitHub REST API -> personal-files repo
```

See [docs/architecture.md](docs/architecture.md) for details.

## Directory layout

```
.
├── src/                     # Astro blog source
│   ├── pages/               # /, /about, /projects, /files, /admin/files, ...
│   ├── config/worker.ts     # WORKER_BASE_URL (edit after Worker deploy)
│   └── data/projects.ts     # project showcase data
├── worker/                  # Cloudflare Worker (TypeScript + Vitest)
│   ├── src/
│   └── test/
├── .github/workflows/
│   ├── deploy-blog.yml
│   └── deploy-worker.yml
└── docs/                    # documentation
```

## Local development (Windows)

```powershell
nvm use 24.23.0
pnpm install
pnpm build      # astro check + astro build + pagefind
pnpm dev        # local dev server

cd worker
pnpm install
pnpm test       # Vitest business-logic tests (Windows-compatible)
pnpm typecheck
```

Wrangler is intentionally **not** used locally on Windows; the Worker is built,
tested and deployed by GitHub Actions on an Ubuntu runner.

## Deploying

1. Configure GitHub App, Cloudflare, and the admin token (see docs).
2. Set the required GitHub Actions secrets.
3. Push to `main`. Two workflows run: `Deploy Blog` (GitHub Pages) and
   `Deploy Worker` (Cloudflare Workers).

Full steps: [docs/deployment.md](docs/deployment.md).

## Documentation

- [使用说明（博客与文件）](docs/usage.md)
- [Architecture](docs/architecture.md)
- [Deployment](docs/deployment.md)
- [GitHub Pages](docs/github-pages.md)
- [GitHub App setup](docs/github-app-setup.md)
- [Cloudflare setup](docs/cloudflare-setup.md)
- [Worker API](docs/worker-api.md)
- [File management](docs/file-management.md)
- [Security](docs/security.md)
- [Troubleshooting](docs/troubleshooting.md)

Theme: [AstroPaper](https://github.com/satnaing/astro-paper) (MIT).
