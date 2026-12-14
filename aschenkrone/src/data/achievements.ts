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
  | 'swiftBoss'
  // act 2
  | 'pages2'
  | 'quests2'
  | 'angelKills'
  | 'bellKills'
  | 'saintKills'
  | 'saintFlawless'
  // act 3
  | 'pages3'
  | 'quests3'
  | 'voidKills'
  | 'knightKills'
  | 'blasts'
  | 'kingKills'
  | 'kingFlawless'
  | 'crownWorn'
  | 'crownBroken'
  // the Glutschächte (V12)
  | 'shaftDepth'
  | 'shaftBosses'
  | 'swiftShaft';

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
  pages2: 'max',
  quests2: 'max',
  angelKills: 'count',
  bellKills: 'count',
  saintKills: 'count',
  saintFlawless: 'count',
  pages3: 'max',
  quests3: 'max',
  voidKills: 'count',
  knightKills: 'count',
  blasts: 'count',
  kingKills: 'count',
  kingFlawless: 'count',
  crownWorn: 'count',
  crownBroken: 'count',
  shaftDepth: 'max',
  shaftBosses: 'count',
  swiftShaft: 'count',
};

export const STAT_IDS = Object.keys(STATS) as StatId[];

/** "Eilige Schicht": the pit warden within this much play time (minutes, the save game's clock). */
export const SWIFT_BOSS_MINUTES = 45;

/** "Rasender Abstieg": this shaft floor within this many minutes on the run's clock. */
export const SWIFT_SHAFT = { depth: 5, minutes: 15 };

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
  | 'nochEineSchicht'
  | 'sonnenkathedrale'
  | 'wachschor'
  | 'scherbenlese'
  | 'glockenstille'
  | 'agnesKerze'
  | 'chronikDerTiefe'
  | 'heiligeVerstummt'
  | 'ungeweiht'
  | 'obsidianschlote'
  | 'sonnenherz'
  | 'schattenfang'
  | 'bruderpflicht'
  | 'ordensbuch'
  | 'chronikDesKerns'
  | 'glutschlag'
  | 'erloschen'
  | 'ungebrochen'
  | 'neueSonne'
  | 'kronenbrecher'
  | 'schachtgaenger'
  | 'tiefeSchaechte'
  | 'bodenlos'
  | 'schachtjaeger'
  | 'rasenderAbstieg';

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
 * (pages and the Chronicler's tasks count per act: `pages`/`quests` act 1, `pages2`/`quests2` act 2, `pages3`/`quests3` act 3)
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
  // act 2: the sunken cathedral
  a('sonnenkathedrale', 'depth', 7),
  a('wachschor', 'depth', 11),
  a('scherbenlese', 'angelKills', 40),
  a('glockenstille', 'bellKills', 15),
  a('agnesKerze', 'pages2', 12),
  a('chronikDerTiefe', 'quests2', 5),
  a('heiligeVerstummt', 'saintKills', 1),
  a('ungeweiht', 'saintFlawless', 1),
  // act 3: the core
  a('obsidianschlote', 'depth', 13),
  a('sonnenherz', 'depth', 15),
  a('schattenfang', 'voidKills', 40),
  a('bruderpflicht', 'knightKills', 15),
  a('ordensbuch', 'pages3', 8),
  a('chronikDesKerns', 'quests3', 5),
  a('glutschlag', 'blasts', 1, true),
  a('erloschen', 'kingKills', 1),
  a('ungebrochen', 'kingFlawless', 1),
  a('neueSonne', 'crownWorn', 1, true),
  a('kronenbrecher', 'crownBroken', 1, true),
  // the Glutschächte: depth of one run, bosses below, a fast run
  a('schachtgaenger', 'shaftDepth', 5),
  a('tiefeSchaechte', 'shaftDepth', 10),
  a('bodenlos', 'shaftDepth', 15),
  a('schachtjaeger', 'shaftBosses', 3),
  a('rasenderAbstieg', 'swiftShaft', 1),
];

export const ACHIEVEMENT_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((d) => [d.id, d])) as Record<AchievementId, AchievementDef>;
