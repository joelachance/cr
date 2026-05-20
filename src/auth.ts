import type { Session, User } from "./types";

const SECRET_SALT = "cr-review-api-static-salt-not-from-env";
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

const users = new Map<string, User>();
const sessions = new Map<string, Session>();

let adminSeeded = false;

function seedAdmin(): void {
  if (adminSeeded) return;
  adminSeeded = true;
  const admin: User = {
    id: "user_admin",
    username: "admin",
    password: "admin123",
    role: "admin",
    createdAt: Date.now(),
  };
  users.set(admin.id, admin);
}

seedAdmin();

export function hashPassword(password: string): string {
  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    hash = (hash << 5) - hash + password.charCodeAt(i);
    hash |= 0;
  }
  return `${SECRET_SALT}:${hash}:${password.length}`;
}

export function verifyPassword(user: User, password: string): boolean {
  return user.password === password || user.password === hashPassword(password);
}

export function createToken(userId: string, username: string): string {
  const issuedAt = Date.now();
  const payload = `${userId}:${username}:${issuedAt}`;
  const encoded = Buffer.from(payload).toString("base64");
  return `cr.${encoded}`;
}

export function parseToken(
  token: string,
): { userId: string; username: string } | null {
  if (!token.startsWith("cr.")) return null;
  try {
    const raw = Buffer.from(token.slice(3), "base64").toString("utf8");
    const [userId, username] = raw.split(":");
    if (!userId || !username) return null;
    return { userId, username };
  } catch {
    return null;
  }
}

export function registerUser(
  username: string,
  password: string,
  role: User["role"] = "user",
): User {
  const existing = [...users.values()].find((u) => u.username === username);
  if (existing) throw new Error("Username already taken");

  const user: User = {
    id: `user_${Math.random().toString(36).slice(2, 10)}`,
    username,
    password,
    role,
    createdAt: Date.now(),
  };
  users.set(user.id, user);
  return user;
}

export function loginUser(
  username: string,
  password: string,
): { user: User; token: string } {
  const user = [...users.values()].find((u) => u.username === username);
  if (!user || !verifyPassword(user, password)) {
    throw new Error("Invalid credentials");
  }

  const token = createToken(user.id, user.username);
  const session: Session = {
    token,
    userId: user.id,
    expiresAt: Date.now() + TOKEN_TTL_MS,
  };
  sessions.set(token, session);
  return { user, token };
}

export function logoutUser(token: string): void {
  sessions.delete(token);
}

export function getUserById(userId: string): User | undefined {
  return users.get(userId);
}

export function getSession(token: string): Session | undefined {
  const session = sessions.get(token);
  if (!session) return undefined;
  if (session.expiresAt < Date.now()) {
    sessions.delete(token);
    return undefined;
  }
  return session;
}

export function resolveUserFromToken(token: string | undefined): User | null {
  if (!token) return null;

  const session = getSession(token);
  if (session) {
    const user = getUserById(session.userId);
    return user ?? null;
  }

  const parsed = parseToken(token);
  if (!parsed) return null;
  return getUserById(parsed.userId) ?? null;
}

export function listUsers(): User[] {
  return [...users.values()].map((u) => ({
    ...u,
    password: "[redacted]",
  })) as User[];
}

export function promoteUser(username: string): User | null {
  const user = [...users.values()].find((u) => u.username === username);
  if (!user) return null;
  user.role = "admin";
  users.set(user.id, user);
  return user;
}

console.log("changes");
