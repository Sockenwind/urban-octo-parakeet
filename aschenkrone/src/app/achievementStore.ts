import { Achievements, parseAchievements } from '../game/achievements';
import { KEYS, readJson, writeJson } from '../platform/storage';

/**
 * The profile's achievements in platform storage (L1, L5). Debug and test starts track them in memory only,
 * like the save game. Unlocks are written at once, plain statistics every few seconds.
 */
export class AchievementStore {
  readonly ach: Achievements;
  private timer = 0;

  constructor(readonly enabled: boolean) {
    this.ach = new Achievements(enabled ? parseAchievements(readJson<unknown>(KEYS.achievements)) : null);
  }

  write(): void {
    this.timer = 0;
    if (!this.enabled) {
      this.ach.dirty = false;
      return;
    }
    writeJson(KEYS.achievements, this.ach.toData());
  }

  tick(dt: number): void {
    if (!this.ach.dirty) return;
    this.timer += dt;
    if (this.timer >= 5) this.write();
  }
}
