/**
 * CORS handling. The Worker is called from the blog origin, so it must echo the
 * correct `Access-Control-Allow-Origin` for allowed origins and answer
 * preflight requests.
 */

export const DEFAULT_ALLOWED_ORIGINS = [
  "https://liushiyichun.github.io",
  "http://localhost:4321",
  "http://127.0.0.1:4321",
];

export const ALLOWED_METHODS = "GET, POST, DELETE, OPTIONS";
export const ALLOWED_HEADERS = "Authorization, Content-Type";

export function parseAllowedOrigins(raw: string | undefined | null): Set<string> {
  const defaults = DEFAULT_ALLOWED_ORIGINS;
  if (!raw) return new Set(defaults);
  const extra = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return new Set([...defaults, ...extra]);
}

export function corsHeaders(
  origin: string | null,
  allowedOrigins: Set<string>,
): Record<string, string> {
  if (origin && allowedOrigins.has(origin)) {
    return {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": ALLOWED_METHODS,
      "Access-Control-Allow-Headers": ALLOWED_HEADERS,
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
    };
  }
  return { Vary: "Origin" };
}

/** Build a preflight response for `OPTIONS` requests. */
export function preflightResponse(
  origin: string | null,
  allowedOrigins: Set<string>,
): Response {
  return new Response(null, {
    status: 204,
    headers: corsHeaders(origin, allowedOrigins),
  });
}
