# GitHub Pages

The blog is a **User Pages** site: the repository is
`liushiyichun/liushiyichun.github.io` and it is served at
`https://liushiyichun.github.io/` with base path `/`.

## Configuration

- `astro-paper.config.ts` — `site.url = "https://liushiyichun.github.io/"`.
- No `base` is set (correct for a User Pages site at the apex domain).

## Deployment

`Deploy Blog` (`.github/workflows/deploy-blog.yml`) builds the Astro site and
publishes the `dist/` directory via the official Pages actions:

```
checkout -> pnpm -> install -> build -> upload-pages-artifact -> deploy-pages
```

It uses the `github-pages` environment and requires the Pages source to be
**GitHub Actions** (not "Deploy from a branch").

### Switching Pages to GitHub Actions

The repository was previously configured with legacy branch publishing. Enable
Actions publishing once the workflow exists:

```powershell
gh api repos/liushiyichun/liushiyichun.github.io/pages -X POST -f build_type=workflow
```

Or in the GitHub UI: **Settings → Pages → Source: GitHub Actions**.

## Adding a blog post

Create a Markdown/MDX file under `src/content/posts/` with frontmatter:

```markdown
---
title: "My post"
description: "Short summary."
pubDatetime: 2026-12-25T10:00:00+08:00
tags: ["tech"]
---

Content here…
```

Push to `main`; the blog workflow rebuilds and redeploys automatically.

## Adding a project

Edit `src/data/projects.ts` and push. The `/projects/` page renders the list.
