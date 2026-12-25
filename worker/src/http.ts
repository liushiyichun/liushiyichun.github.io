/**
 * Small HTTP helpers: a typed error carrying a status code, and JSON response
 * builders used uniformly across every route.
 */

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
  }
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

export function errorJson(status: number, code: string, message: string): Response {
  return json({ error: code, message }, status);
}

/** Map an arbitrary thrown value into an HttpError with a stable shape. */
export function toHttpError(err: unknown): HttpError {
  if (err instanceof HttpError) return err;

  if (err instanceof Error && err.name === "GithubApiError") {
    const status = (err as { status?: number }).status ?? 500;
    return new HttpError(status, "github_error", err.message);
  }

  if (err instanceof Error) {
    return new HttpError(500, "internal_error", `${err.message} ||| ${err.stack}`);
  }

  return new HttpError(500, "internal_error", "Unknown error");
}
