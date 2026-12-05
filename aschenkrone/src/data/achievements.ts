// Achievements (Steam guardrail L5): data only. Each achievement watches one profile statistic and unlocks
// when it reaches its goal. The statistics are fed from `game.bus` events (game/achievements.ts) and belong to
// the profile, not to a save game: a new game keeps them.
// The ids are stable – the Steam build maps them 1:1 to Steamworks achievement names. Never rename one.
// Texts: `T.achievements.list[id]`.

export type StatId =
  | 'kills'
  | 'elites'
  | 'darkKills'
  | 'deaths'
  | 'depth'
  | 'level'
  | 'braziers'
  | 'chests'
  | 'pages'
  | 'quests'
  | 'runes'
  | 'keystones'
  | 'salvaged'
  | 'reforges'
  | 'fittings'
  | 'purchases'
  | 'rares'
  | 'uniques'
  | 'bastion'
  | 'bossKills'
  | 'flawless'
  | 'swiftBoss';

/** `count`: events add up across all games. `max`: the highest value seen in any one game. */
export const STATS: Record<StatId, 'count' | 'max'> = {
  kills: 'count',
  elites: 'count',
  darkKills: 'count',
  deaths: 'count',
  depth: 'max',
  level: 'max',
  braziers: 'count',
  chests: 'count',
  pages: 'max',
  quests: 'max',
  runes: 'max',
  keystones: 'max',
  salvaged: 'count',
  reforges: 'count',
  fittings: 'count',
  purchases: 'count',
  rares: 'count',
  uniques: 'count',
  bastion: 'count',
  bossKills: 'count',
  flawless: 'count',
  swiftBoss: 'count',
};

export const STAT_IDS = Object.keys(STATS) as StatId[];

/** "Eilige Schicht": the pit warden within this much play time (minutes, the save game's clock). */
export const SWIFT_BOSS_MINUTES = 45;

export type AchievementId =
  | 'ersteAsche'
  | 'aschenfeger'
  | 'aschensturm'
  | 'gezeichnete'
  | 'imDunkeln'
  | 'ascheZuAsche'
  | 'dritteSohle'
  | 'amGrund'
  | 'glutgehaertet'
  | 'lichttraeger'
  | 'truhenbrecher'
  | 'jostsTagebuch'
  | 'chronistin'
  | 'ersteRune'
  | 'runenbuch'
  | 'schlussstein'
  | 'fuerDieEsse'
  | 'neuGeschmiedet'
  | 'neuesGlas'
  | 'guteKundschaft'
  | 'seltenerFund'
  | 'glutgeschmiedet'
  | 'nichtHeute'
  | 'vogtGefallen'
  | 'unversehrt'
  | 'eiligeSchicht'
  | 'nochEineSchicht';

export interface AchievementDef {
  id: AchievementId;
  stat: StatId;
  goal: number;
  /** shown as "hidden" in the list until unlocked */
  hidden?: boolean;
}

const a = (id: AchievementId, stat: StatId, goal: number, hidden = false): AchievementDef => ({ id, stat, goal, ...(hidden ? { hidden } : {}) });

/**
 * Goals from the balancing bot (`npm run sim`, act 1 per game): ~650 kills, 12–15 elites, 4–6 pages, 7–9 runes,
 * 30–45 items salvaged, level 14–15. One playthrough unlocks about two thirds; the rest asks for a second
 * game, all pages or more runes.
 */
export const ACHIEVEMENTS: readonly AchievementDef[] = [
  a('ersteAsche', 'kills', 1),
  a('aschenfeger', 'kills', 500),
  a('aschensturm', 'kills', 2000),
  a('gezeichnete', 'elites', 10),
  a('imDunkeln', 'darkKills', 25),
  a('ascheZuAsche', 'deaths', 1),
  a('dritteSohle', 'depth', 3),
  a('amGrund', 'depth', 6),
  a('glutgehaertet', 'level', 15),
  a('lichttraeger', 'braziers', 15),
  a('truhenbrecher', 'chests', 20),
  a('jostsTagebuch', 'pages', 12),
  a('chronistin', 'quests', 6),
  a('ersteRune', 'runes', 1),
  a('runenbuch', 'runes', 12),
  a('schlussstein', 'keystones', 1),
  a('fuerDieEsse', 'salvaged', 25),
  a('neuGeschmiedet', 'reforges', 1),
  a('neuesGlas', 'fittings', 1),
  a('guteKundschaft', 'purchases', 15),
  a('seltenerFund', 'rares', 1),
  a('glutgeschmiedet', 'uniques', 1),
  a('nichtHeute', 'bastion', 1, true),
  a('vogtGefallen', 'bossKills', 1),
  a('unversehrt', 'flawless', 1),
  a('eiligeSchicht', 'swiftBoss', 1),
  a('nochEineSchicht', 'bossKills', 2),
];

export const ACHIEVEMENT_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((d) => [d.id, d])) as Record<AchievementId, AchievementDef>;
