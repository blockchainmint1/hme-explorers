import { ZCU_UPSTREAM, validatedApiPath } from "./config";

export class ApiUnavailableError extends Error {
  constructor(
    message: string,
    public status = 503,
  ) {
    super(message);
    this.name = "ApiUnavailableError";
  }
}

export const READ_CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "Content-Type",
};

export async function requestJson<T>(url: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { accept: "application/json" },
      redirect: "manual",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ApiUnavailableError("The ZCU data source could not be reached.", 502);
  }
  // Workers support manual/follow only. Reject redirects without contacting their target.
  if (response.status >= 300 && response.status < 400) {
    throw new ApiUnavailableError("The ZCU data source returned an unexpected redirect.", 502);
  }
  if (!(response.headers.get("content-type") ?? "").includes("application/json")) {
    throw new ApiUnavailableError("This ZCU data feed is not available.", 502);
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiUnavailableError("The ZCU data source returned invalid JSON.", 502);
  }
  if (!response.ok) {
    const message =
      response.status === 400
        ? "Invalid ZCU identifier or request."
        : response.status === 404
          ? "No matching ZCU record was found."
          : "The ZCU data feed is unavailable.";
    throw new ApiUnavailableError(message, response.status);
  }
  return body as T;
}

export function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { ...READ_CORS, "cache-control": status === 200 ? "public, max-age=5" : "no-store" },
  });
}

export function textResponse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: {
      ...READ_CORS,
      "content-type": "text/plain; charset=utf-8",
      "cache-control": status === 200 ? "public, max-age=5" : "no-store",
    },
  });
}

export function apiErrorResponse(error: unknown): Response {
  return jsonResponse(
    {
      error:
        error instanceof ApiUnavailableError
          ? error.message
          : "The ZCU data feed returned an invalid response.",
    },
    error instanceof ApiUnavailableError ? error.status : 502,
  );
}

export async function upstreamData<T>(path: string): Promise<T> {
  const [pathname, query = ""] = path.split("?");
  const validated = validatedApiPath(pathname ?? "", new URLSearchParams(query));
  if (!validated) throw new ApiUnavailableError("Invalid or unsupported ZCU endpoint.", 400);
  return requestJson<T>(`${ZCU_UPSTREAM}${validated}`);
}

export async function proxyRead(path: string, query: URLSearchParams): Promise<Response> {
  const validated = validatedApiPath(path, query);
  if (!validated) return jsonResponse({ error: "Invalid or unsupported ZCU endpoint." }, 400);
  try {
    return jsonResponse(await requestJson<unknown>(`${ZCU_UPSTREAM}${validated}`));
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export const readOptions = () =>
  new Response(null, { status: 204, headers: { ...READ_CORS, "access-control-max-age": "86400" } });
