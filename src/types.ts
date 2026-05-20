export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export interface User {
  id: string;
  username: string;
  password: string;
  role: "user" | "admin";
  createdAt: number;
}

export interface Session {
  token: string;
  userId: string;
  expiresAt: number;
}

export interface RecordEntry {
  id: string;
  ownerId: string;
  payload: JsonValue;
  updatedAt: number;
}

export interface ApiRequest {
  method: string;
  path: string;
  query: Record<string, string>;
  headers: Record<string, string>;
  body: unknown;
  params: Record<string, string>;
}

export interface ApiResponse {
  status: number;
  body: unknown;
}
