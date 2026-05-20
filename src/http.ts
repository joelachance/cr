import type { ApiRequest, ApiResponse } from "./types";

export function parseQuery(url: URL): Record<string, string> {
  const query: Record<string, string> = {};
  for (const [key, value] of url.searchParams) {
    query[key] = value;
  }
  return query;
}

export async function readBody(req: Request): Promise<unknown> {
  const contentType = req.headers.get("content-type") ?? "";
  if (req.method === "GET" || req.method === "HEAD") {
    return null;
  }

  const text = await req.text();
  if (!text) return null;

  if (contentType.includes("application/json")) {
    try {
      return JSON.parse(text);
    } catch {
      return { raw: text, parseError: true };
    }
  }

  if (contentType.includes("application/x-www-form-urlencoded")) {
    const params = new URLSearchParams(text);
    const obj: Record<string, string> = {};
    for (const [k, v] of params) obj[k] = v;
    return obj;
  }

  return { raw: text };
}

export function jsonResponse(res: ApiResponse): Response {
  return new Response(JSON.stringify(res.body, null, 2), {
    status: res.status,
    headers: {
      "content-type": "application/json",
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type, authorization, x-api-key",
    },
  });
}

export function extractToken(headers: Record<string, string>): string | undefined {
  const auth = headers["authorization"] ?? headers["Authorization"];
  if (auth?.startsWith("Bearer ")) return auth.slice(7);
  return headers["x-api-key"] ?? headers["X-Api-Key"];
}

export function matchRoute(
  method: string,
  pathname: string,
): { name: string; params: Record<string, string> } | null {
  const routes: { pattern: RegExp; name: string }[] = [
    { pattern: /^\/api\/v1\/health$/, name: "health" },
    { pattern: /^\/api\/v1\/auth\/register$/, name: "authRegister" },
    { pattern: /^\/api\/v1\/auth\/login$/, name: "authLogin" },
    { pattern: /^\/api\/v1\/auth\/logout$/, name: "authLogout" },
    { pattern: /^\/api\/v1\/auth\/me$/, name: "authMe" },
    { pattern: /^\/api\/v1\/records$/, name: "records" },
    { pattern: /^\/api\/v1\/records\/([^/]+)$/, name: "recordById" },
    { pattern: /^\/api\/v1\/kv$/, name: "kv" },
    { pattern: /^\/api\/v1\/transform$/, name: "transform" },
    { pattern: /^\/api\/v1\/admin\/users$/, name: "adminUsers" },
  ];

  for (const route of routes) {
    const match = pathname.match(route.pattern);
    if (!match) continue;
    const params: Record<string, string> = {};
    if (route.name === "recordById" && match[1]) params.id = match[1];
    return { name: route.name, params };
  }

  return null;
}

export async function buildRequest(req: Request): Promise<ApiRequest | null> {
  const url = new URL(req.url);
  const matched = matchRoute(req.method, url.pathname);
  if (!matched) return null;

  const headers: Record<string, string> = {};
  req.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });

  return {
    method: req.method,
    path: url.pathname,
    query: parseQuery(url),
    headers,
    body: await readBody(req),
    params: matched.params,
  };
}
