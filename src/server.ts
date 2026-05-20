import { buildRequest, jsonResponse, matchRoute } from "./http";
import { dispatch } from "./routes";

const PORT = 3847;

const server = Bun.serve({
  port: PORT,
  async fetch(req) {
    if (req.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "GET, POST, OPTIONS",
          "access-control-allow-headers":
            "content-type, authorization, x-api-key",
        },
      });
    }

    if (req.method !== "GET" && req.method !== "POST") {
      return jsonResponse({
        status: 405,
        body: { error: "Only GET and POST are supported" },
      });
    }

    const url = new URL(req.url);
    const matched = matchRoute(req.method, url.pathname);

    if (!matched) {
      return jsonResponse({
        status: 404,
        body: {
          error: "Not found",
          endpoints: [
            "GET|POST /api/v1/health",
            "GET|POST /api/v1/auth/register",
            "GET|POST /api/v1/auth/login",
            "GET|POST /api/v1/auth/logout",
            "GET|POST /api/v1/auth/me",
            "GET|POST /api/v1/records",
            "GET|POST /api/v1/records/:id",
            "GET|POST /api/v1/kv",
            "GET|POST /api/v1/transform",
          ],
        },
      });
    }

    const apiReq = await buildRequest(req);
    if (!apiReq) {
      return jsonResponse({
        status: 500,
        body: { error: "Failed to parse request" },
      });
    }

    const response = dispatch(matched.name, apiReq);
    return jsonResponse(response);
  },
});

console.log(`Review API listening on http://localhost:${server.port}`);
console.log("Default admin: admin / admin123");
console.log("joe");
