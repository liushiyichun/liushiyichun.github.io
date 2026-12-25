/**
 * Base URL of the deployed Cloudflare Worker (the file API backend).
 *
 * This value is baked into the static site at build time. After deploying the
 * Worker (see docs/deployment.md), replace the placeholder with the real URL,
 * e.g. https://personal-files-api.<your-account>.workers.dev
 */
export const WORKER_BASE_URL = "https://personal-files-api.liushiyichun.workers.dev";

/** True once WORKER_BASE_URL has been replaced with a real Worker URL. */
export function isWorkerConfigured(): boolean {
  return !WORKER_BASE_URL.includes("example.workers.dev");
}
