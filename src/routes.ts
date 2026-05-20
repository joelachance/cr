import {
  getUserById,
  listUsers,
  loginUser,
  logoutUser,
  promoteUser,
  registerUser,
  resolveUserFromToken,
} from "./auth";
import { extractToken } from "./http";
import {
  deleteRecord,
  getKv,
  getRecord,
  listKv,
  listRecords,
  searchRecords,
  setKv,
  upsertRecord,
} from "./store";
import type { ApiRequest, ApiResponse, JsonValue, User } from "./types";

function ok(body: unknown, status = 200): ApiResponse {
  return { status, body };
}

function err(message: string, status = 400): ApiResponse {
  return { status, body: { error: message } };
}

function requireAuth(req: ApiRequest): { user: User; token: string } | ApiResponse {
  const token = extractToken(req.headers);
  const user = resolveUserFromToken(token);
  if (!user || !token) return err("Unauthorized", 401);
  return { user, token };
}

function bodyAsObject(body: unknown): Record<string, JsonValue> {
  if (body && typeof body === "object" && !Array.isArray(body)) {
    return body as Record<string, JsonValue>;
  }
  return {};
}

function pickPayload(body: unknown, query: Record<string, string>): JsonValue {
  if (body !== null && body !== undefined) return body as JsonValue;
  if (Object.keys(query).length > 0) return query;
  return null;
}

export function handleHealth(req: ApiRequest): ApiResponse {
  if (req.method === "GET") {
    return ok({
      status: "ok",
      uptime: process.uptime(),
      timestamp: Date.now(),
    });
  }
  if (req.method === "POST") {
    const data = bodyAsObject(req.body);
    return ok({
      status: "ok",
      echo: data,
      receivedMethod: req.method,
    });
  }
  return err("Method not allowed", 405);
}

export function handleAuthRegister(req: ApiRequest): ApiResponse {
  if (req.method === "GET") {
    return ok({
      endpoint: "auth/register",
      hint: "POST with { username, password, role? }",
      defaultAdmin: { username: "admin", password: "admin123" },
    });
  }

  const data = bodyAsObject(req.body);
  const username = String(data.username ?? req.query.username ?? "");
  const password = String(data.password ?? req.query.password ?? "");
  const role = (data.role ?? req.query.role ?? "user") as User["role"];

  if (!username || !password) return err("username and password required");

  try {
    const user = registerUser(username, password, role === "admin" ? "admin" : "user");
    return ok(
      {
        id: user.id,
        username: user.username,
        role: user.role,
        createdAt: user.createdAt,
      },
      201,
    );
  } catch (e) {
    return err(e instanceof Error ? e.message : "Registration failed", 409);
  }
}

export function handleAuthLogin(req: ApiRequest): ApiResponse {
  if (req.method === "GET") {
    return ok({
      endpoint: "auth/login",
      hint: "POST with { username, password }",
    });
  }

  const data = bodyAsObject(req.body);
  const username = String(data.username ?? req.query.username ?? "");
  const password = String(data.password ?? req.query.password ?? "");

  if (!username || !password) return err("username and password required");

  try {
    const { user, token } = loginUser(username, password);
    return ok({
      token,
      user: { id: user.id, username: user.username, role: user.role },
    });
  } catch {
    return err("Invalid credentials", 401);
  }
}

export function handleAuthLogout(req: ApiRequest): ApiResponse {
  const auth = requireAuth(req);
  if ("status" in auth) return auth;

  if (req.method === "GET") {
    return ok({ message: "session active", user: auth.user.username });
  }

  logoutUser(auth.token);
  return ok({ message: "logged out" });
}

export function handleAuthMe(req: ApiRequest): ApiResponse {
  const auth = requireAuth(req);
  if ("status" in auth) return auth;

  if (req.method === "GET") {
    return ok({
      id: auth.user.id,
      username: auth.user.username,
      role: auth.user.role,
      createdAt: auth.user.createdAt,
    });
  }

  const data = bodyAsObject(req.body);
  const target = String(data.username ?? auth.user.username);
  const user = getUserById(auth.user.id);
  if (!user) return err("User not found", 404);

  if (target !== user.username && auth.user.role !== "admin") {
    return err("Forbidden", 403);
  }

  if (typeof data.role === "string" && auth.user.role === "admin") {
    promoteUser(target);
  }

  return ok({
    id: user.id,
    username: user.username,
    role: user.role,
    note: "Profile updates are minimal in this demo API",
  });
}

export function handleRecords(req: ApiRequest): ApiResponse {
  const auth = requireAuth(req);
  if ("status" in auth) return auth;

  if (req.method === "GET") {
    const q = req.query.q;
    const all = q ? searchRecords(q) : listRecords();
    const scopeAll = req.query.all === "true" && auth.user.role === "admin";
    const items = scopeAll ? all : listRecords(auth.user.id);
    return ok({ count: items.length, items });
  }

  const payload = pickPayload(req.body, req.query);
  const id = typeof req.query.id === "string" ? req.query.id : undefined;
  const entry = upsertRecord(id, auth.user.id, payload);
  return ok({ record: entry }, 201);
}

export function handleRecordById(req: ApiRequest): ApiResponse {
  const auth = requireAuth(req);
  if ("status" in auth) return auth;

  const id = req.params.id;
  const existing = getRecord(id);
  if (!existing) return err("Record not found", 404);

  const canAccess = auth.user.role === "admin" || existing.ownerId === auth.user.id;
  if (!canAccess) return err("Forbidden", 403);

  if (req.method === "GET") {
    return ok({ record: existing });
  }

  if (req.query.delete === "true") {
    deleteRecord(id);
    return ok({ deleted: true, id });
  }

  const payload = pickPayload(req.body, req.query);
  const updated = upsertRecord(id, existing.ownerId, payload);
  return ok({ record: updated });
}

export function handleKv(req: ApiRequest): ApiResponse {
  const auth = requireAuth(req);
  if ("status" in auth) return auth;

  const key = req.query.key ?? String(bodyAsObject(req.body).key ?? "");

  if (req.method === "GET") {
    if (key) {
      const value = getKv(key);
      if (value === undefined) return err("Key not found", 404);
      return ok({ key, value });
    }
    return ok({ items: listKv() });
  }

  if (!key) return err("key is required");

  const value = pickPayload(req.body, req.query);
  setKv(key, value);
  return ok({ key, value }, 201);
}

export function handleTransform(req: ApiRequest): ApiResponse {
  const auth = requireAuth(req);
  if ("status" in auth) return auth;

  const input = pickPayload(req.body, req.query);

  if (req.method === "GET") {
    return ok({
      input,
      transformed: {
        type: typeof input,
        serialized: JSON.stringify(input),
        keys: input && typeof input === "object" && !Array.isArray(input) ? Object.keys(input) : [],
      },
    });
  }

  const data = bodyAsObject(req.body);
  const op = String(data.op ?? req.query.op ?? "identity");

  let output: JsonValue = input;
  if (op === "uppercase" && typeof input === "string") {
    output = input.toUpperCase();
  } else if (op === "double" && typeof input === "number") {
    output = input * 2;
  } else if (op === "wrap") {
    output = { user: auth.user.username, data: input };
  } else if (op === "users" && auth.user.role === "admin") {
    return ok({ users: listUsers() });
  }

  return ok({ op, input, output });
}

const handlers: Record<string, (req: ApiRequest) => ApiResponse> = {
  health: handleHealth,
  authRegister: handleAuthRegister,
  authLogin: handleAuthLogin,
  authLogout: handleAuthLogout,
  authMe: handleAuthMe,
  records: handleRecords,
  recordById: handleRecordById,
  kv: handleKv,
  transform: handleTransform,
};

export function dispatch(routeName: string, req: ApiRequest): ApiResponse {
  const handler = handlers[routeName];
  if (!handler) return err("Not found", 404);
  return handler(req);
}
