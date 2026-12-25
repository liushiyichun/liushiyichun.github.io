# Worker API

Base URL: the deployed Worker URL (see `src/config/worker.ts`).

All responses are JSON unless noted. Authentication uses
`Authorization: Bearer ADMIN_API_TOKEN` for `/api/admin/*`.

## Endpoints

### `GET /health`

Returns `{ "status": "ok" }` with `200`.

### `GET /api/public/files`

Lists public files under `shared/`. No authentication.

```json
{
  "files": [
    {
      "name": "report.pdf",
      "path": "shared/documents/report.pdf",
      "category": "documents",
      "size": 123456,
      "sha": "abc123",
      "downloadUrl": "/api/public/download?path=shared%2Fdocuments%2Freport.pdf"
    }
  ]
}
```

### `GET /api/public/download?path=shared/...`

Streams a single `shared/` file with a `Content-Disposition: attachment` header.
Returns `404` for missing files or paths outside `shared/`.

### `GET /api/admin/files`

Lists files under `shared/` and `private/`. Requires admin auth.

```json
{
  "files": [
    {
      "name": "backup.zip",
      "path": "private/backups/backup.zip",
      "category": "backups",
      "visibility": "private",
      "size": 2048,
      "sha": "abc123",
      "downloadUrl": "/api/admin/download?path=private%2Fbackups%2Fbackup.zip"
    }
  ]
}
```

### `GET /api/admin/download?path=...`

Streams a `shared/` or `private/` file. Requires admin auth.

### `POST /api/admin/upload`

Uploads a file. Requires admin auth. Body is JSON:

```json
{
  "path": "shared/documents/notes.txt",
  "contentBase64": "<base64-encoded file content>",
  "overwrite": false
}
```

- `contentBase64` is standard base64.
- `overwrite` defaults to `false`; uploading an existing path without
  `overwrite: true` returns `409 Conflict`.
- Success returns `201`:

```json
{ "ok": true, "path": "shared/documents/notes.txt", "sha": "new-sha", "size": 12 }
```

### `DELETE /api/admin/files?path=...`

Deletes a `shared/` or `private/` file. Requires admin auth. Returns `200`:

```json
{ "ok": true, "path": "shared/documents/notes.txt" }
```

## Error shape

```json
{ "error": "not_found", "message": "file not found" }
```

Common status codes:

| Status | Code | Meaning |
|---|---|---|
| 400 | `invalid_path` / `bad_request` | malformed path or body |
| 401 | `unauthorized` | missing/invalid admin token |
| 404 | `not_found` | file missing or path outside allowed root |
| 409 | `conflict` | file exists and `overwrite` is false |
| 413 | `payload_too_large` | file exceeds the size limit (default 5 MiB) |
| 5xx | `github_error` / `internal_error` | upstream failure |

## Limits and behavior

- Maximum upload size: `MAX_FILE_SIZE` (default `5242880` = 5 MiB).
- Listing is recursive up to 8 levels deep and 5000 entries.
- Paths must be under `shared/` or `private/`; `..`, backslashes, empty
  segments, control characters, and Windows-invalid file names are rejected.
- The installation token is cached in the isolate and refreshed before expiry.
