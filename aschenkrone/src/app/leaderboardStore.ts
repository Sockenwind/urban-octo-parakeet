import type { Game } from '../game/game';
import { parseBoard, recordRun, runId, type BoardEntry } from '../game/leaderboard';
import { KEYS, readJson, writeJson } from '../platform/storage';

/**
 * The leaderboard of the Glutschächte in platform storage (L1). Every new depth of a run updates its entry at once.
 * Debug and test starts keep it in memory only, like the achievements.
 */
export class LeaderboardStore {
  entries: BoardEntry[];

  constructor(readonly enabled: boolean) {
    this.entries = enabled ? parseBoard(readJson<unknown>(KEYS.shaftBoard)) : [];
  }

  attach(g: Game): void {
    g.bus.on('shaftDepth', (e) => this.record({ id: runId(g.seed, e.run), depth: e.depth, time: e.time, level: g.hero.level, date: Date.now() }));
  }

  /** The entry of the game's current run (it may have dropped off the board). */
  current(g: Game): string | null {
    return g.progress.shaft.run ? runId(g.seed, g.progress.shaft.run) : null;
  }

  private record(e: BoardEntry): void {
    this.entries = recordRun(this.entries, e);
    if (this.enabled) writeJson(KEYS.shaftBoard, this.entries);
  }
}
