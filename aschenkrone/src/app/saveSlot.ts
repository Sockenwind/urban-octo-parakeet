import { makeSave, parseSave, type SaveData } from '../game/save';
import type { Game } from '../game/game';
import { KEYS, readJson, storage, writeJson } from '../platform/storage';

/** The single save slot: autosave with a dirty flag, robust loading. */
export class SaveSlot {
  private dirty = false;
  private timer = 0;

  constructor(readonly enabled: boolean) {}

  /** `broken` is true when something was stored but could not be read. */
  load(): { data: SaveData | null; broken: boolean } {
    if (!this.enabled) return { data: null, broken: false };
    const raw = readJson<unknown>(KEYS.save);
    if (raw === null) return { data: null, broken: storage().get(KEYS.save) !== null };
    const data = parseSave(raw);
    return { data, broken: data === null };
  }

  write(g: Game): boolean {
    if (!this.enabled || g.mode === 'victory') return false;
    this.dirty = false;
    this.timer = 0;
    return writeJson(KEYS.save, makeSave(g));
  }

  clear(): void {
    if (this.enabled) storage().remove(KEYS.save);
    this.dirty = false;
  }

  markDirty(): void {
    this.dirty = true;
  }

  /** Writes pending changes every few seconds while playing. */
  tick(dt: number, g: Game): void {
    if (!this.dirty || g.mode !== 'play') return;
    this.timer += dt;
    if (this.timer >= 6) this.write(g);
  }
}
