/**
 * Persistent key/value storage (Steam guardrail L1).
 * In the browser this is localStorage (with an in-memory fallback when it is blocked);
 * the desktop build will swap in a file backend so Steam Cloud can sync the save file.
 */
export interface KeyValueStore {
  get(key: string): string | null;
  /** Returns false if the value could not be written. */
  set(key: string, value: string): boolean;
  remove(key: string): void;
}

class BrowserStore implements KeyValueStore {
  private memory = new Map<string, string>();

  private ls(): Storage | null {
    try {
      return typeof localStorage === 'undefined' ? null : localStorage;
    } catch {
      return null;
    }
  }

  get(key: string): string | null {
    try {
      const v = this.ls()?.getItem(key);
      if (v !== null && v !== undefined) return v;
    } catch {
      /* fall through */
    }
    return this.memory.get(key) ?? null;
  }

  set(key: string, value: string): boolean {
    this.memory.set(key, value);
    try {
      const s = this.ls();
      if (!s) return false;
      s.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }

  remove(key: string): void {
    this.memory.delete(key);
    try {
      this.ls()?.removeItem(key);
    } catch {
      /* ignore */
    }
  }
}

export const KEYS = {
  save: 'aschenkrone.save',
  volumes: 'aschenkrone.volumes.v1',
  quality: 'aschenkrone.quality',
  introSeen: 'aschenkrone.introSeen',
  /** the language the player picked (otherwise the system's) */
  lang: 'aschenkrone.lang',
  /** profile-wide, survives a new game (Steam: achievements and stats of the account) */
  achievements: 'aschenkrone.achievements.v1',
  /** profile-wide too: the leaderboard of the Glutschächte */
  shaftBoard: 'aschenkrone.shafts.v1',
} as const;

let store: KeyValueStore = new BrowserStore();

export function storage(): KeyValueStore {
  return store;
}

/** Replace the backend (desktop build, tests). */
export function setStorage(s: KeyValueStore): void {
  store = s;
}

export function readJson<T>(key: string): T | null {
  const raw = store.get(key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown): boolean {
  return store.set(key, JSON.stringify(value));
}

/** Simple in-memory store, e.g. for tests. */
export class MemoryStore implements KeyValueStore {
  readonly map = new Map<string, string>();
  get(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  set(key: string, value: string): boolean {
    this.map.set(key, value);
    return true;
  }
  remove(key: string): void {
    this.map.delete(key);
  }
}
