/** Minimal extension -> MIME type mapping for download responses. */

const MIME_TYPES: Record<string, string> = {
  txt: "text/plain; charset=utf-8",
  md: "text/markdown; charset=utf-8",
  csv: "text/csv; charset=utf-8",
  json: "application/json; charset=utf-8",
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  zip: "application/zip",
  gz: "application/gzip",
  tar: "application/x-tar",
  "7z": "application/x-7z-compressed",
  rar: "application/vnd.rar",
  jar: "application/java-archive",
  java: "text/x-java-source",
  py: "text/x-python",
  js: "text/javascript; charset=utf-8",
  ts: "text/typescript; charset=utf-8",
  html: "text/html; charset=utf-8",
  css: "text/css; charset=utf-8",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  svg: "image/svg+xml",
  webp: "image/webp",
  ico: "image/x-icon",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  mp4: "video/mp4",
  exe: "application/octet-stream",
  msi: "application/octet-stream",
  dmg: "application/octet-stream",
  apk: "application/vnd.android.package-archive",
  deb: "application/vnd.debian.binary-package",
  rpm: "application/x-rpm",
};

export function contentTypeFor(name: string): string {
  const idx = name.lastIndexOf(".");
  if (idx === -1) return "application/octet-stream";
  const ext = name.slice(idx + 1).toLowerCase();
  return MIME_TYPES[ext] ?? "application/octet-stream";
}
