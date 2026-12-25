# File management

Files are stored in the private `liushiyichun/personal-files` repository under
two roots:

```
shared/
  documents/
  java/
  python/
  packages/
private/
  documents/
  backups/
```

- `shared/` — downloadable by anyone via `/files`.
- `private/` — visible and downloadable only from `/admin/files`.

## Uploading

1. Open `/admin/files/`.
2. Enter the admin API token and click **Verify**.
3. Choose a file (click or drag-and-drop), pick `shared`/`private` and a
   category, then click **Upload**.

The file is base64-encoded in the browser and sent to the Worker, which commits
it to the repository via the GitHub Contents API.

- Same-name upload is rejected unless **Overwrite existing file** is checked.
- The default limit is 5 MiB per file (`MAX_FILE_SIZE` in `wrangler.jsonc`).

## Downloading

- Public: `/files/` lists `shared/` files; click **Download**.
- Private: `/admin/files/` lists everything; **Download** streams the file with
  the admin token in the request header (never in the URL).

## Deleting

From `/admin/files/`, click **Delete** next to a file and confirm. The Worker
deletes the file from the repository (a commit is created).

## Changing categories / structure

The category is the first folder under `shared/` or `private/`. To add a new
category, update the `CATEGORIES` object in `src/pages/admin/files.astro` and
create the matching folder in the repository (folders are created automatically
on first upload into them).

## Verification with gh CLI

```powershell
gh api repos/liushiyichun/personal-files/contents/shared --jq '.[].name'
```

The CLI is not on PATH in this environment; invoke it by full path:

```powershell
& "D:\lucas\soft\GitHub CLI\gh.exe" api repos/liushiyichun/personal-files/contents/shared
```
