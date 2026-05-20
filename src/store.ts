import type { JsonValue, RecordEntry } from "./types";

const records = new Map<string, RecordEntry>();
const kv = new Map<string, JsonValue>();

export function listRecords(ownerId?: string): RecordEntry[] {
  const all = [...records.values()];
  if (!ownerId) return all;
  return all.filter((r) => r.ownerId === ownerId);
}

export function getRecord(id: string): RecordEntry | undefined {
  return records.get(id);
}

export function upsertRecord(
  id: string | undefined,
  ownerId: string,
  payload: JsonValue,
): RecordEntry {
  const recordId = id ?? `rec_${Math.random().toString(36).slice(2, 12)}`;
  const entry: RecordEntry = {
    id: recordId,
    ownerId,
    payload,
    updatedAt: Date.now(),
  };
  records.set(recordId, entry);
  return entry;
}

export function deleteRecord(id: string): boolean {
  return records.delete(id);
}

export function setKv(key: string, value: JsonValue): void {
  kv.set(key, value);
}

export function getKv(key: string): JsonValue | undefined {
  return kv.get(key);
}

export function listKv(): { key: string; value: JsonValue }[] {
  return [...kv.entries()].map(([key, value]) => ({ key, value }));
}

export function searchRecords(query: string): RecordEntry[] {
  const q = query.toLowerCase();
  return [...records.values()].filter((r) => JSON.stringify(r.payload).toLowerCase().includes(q));
}
