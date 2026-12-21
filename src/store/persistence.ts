import { newSave, SAVE_VERSION, saveSchema, type SaveData } from './schema';

export const KEYS = {
  main: 'morse-memo',
  previous: 'morse-memo:previous',
  beforeRestore: 'morse-memo:before-restore',
} as const;

type Migration = (data: Record<string, unknown>) => Record<string, unknown>;

/** MIGRATIONS[n] turns version n into version n + 1. */
export const MIGRATIONS: Record<number, Migration> = {};

export type ParseResult =
  { ok: true; save: SaveData; migrated: boolean } | { ok: false; reason: 'damaged' | 'newer' };

export function parseSave(data: unknown, migrations = MIGRATIONS): ParseResult {
  if (typeof data !== 'object' || data === null || Array.isArray(data))
    return { ok: false, reason: 'damaged' };
  let value = data as Record<string, unknown>;
  let version = value.version;
  if (typeof version !== 'number' || !Number.isInteger(version)) return { ok: false, reason: 'damaged' };
  if (version > SAVE_VERSION) return { ok: false, reason: 'newer' };
  const migrated = version < SAVE_VERSION;
  try {
    while (version < SAVE_VERSION) {
      const step = migrations[version];
      if (!step) return { ok: false, reason: 'damaged' };
      value = step(value);
      version++;
    }
  } catch {
    return { ok: false, reason: 'damaged' };
  }
  const result = saveSchema.safeParse(value);
  return result.success ? { ok: true, save: result.data, migrated } : { ok: false, reason: 'damaged' };
}

export type LoadStatus = 'ok' | 'damaged' | 'newer' | 'blocked';

export interface Loaded {
  save: SaveData;
  status: LoadStatus;
  /** The unreadable original, kept so it can be downloaded. */
  raw: string | null;
}

export function load(storage: Storage | null, now: Date): Loaded {
  if (!storage) return { save: newSave(now), status: 'blocked', raw: null };
  let raw: string | null;
  try {
    raw = storage.getItem(KEYS.main);
  } catch {
    return { save: newSave(now), status: 'blocked', raw: null };
  }
  if (raw === null) return { save: newSave(now), status: 'ok', raw: null };
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { save: newSave(now), status: 'damaged', raw };
  }
  const parsed = parseSave(data);
  if (!parsed.ok) return { save: newSave(now), status: parsed.reason, raw };
  if (parsed.migrated) write(storage, KEYS.previous, raw);
  return { save: parsed.save, status: 'ok', raw: null };
}

/** Returns false when storage is full or blocked. */
export function write(storage: Storage | null, key: string, value: string): boolean {
  try {
    if (!storage) return false;
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
