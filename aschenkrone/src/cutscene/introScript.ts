/** Key moments of the intro (seconds). */
export const INTRO_TIMES = {
  sun: 0,
  falter: 8.6,
  fall: 10.6,
  impact: 14.2,
  village: 17,
  mine: 26.5,
  hero: 36,
  sparks: 39,
  ignite: 41.5,
  walk: 43.4,
  title: 47.5,
  hinab: 49.8,
  end: 54,
} as const;

const K = INTRO_TIMES;

/** Subtitles: [from, to, line of `T.intro.lines`]. */
export const SUBTITLES: [number, number, number][] = [
  [0.9, 7.8, 0],
  [8.8, 16.4, 1],
  [K.village + 0.8, K.mine - 0.7, 2],
  [K.mine + 0.7, K.hero - 0.5, 3],
  [K.hero + 0.6, K.ignite - 0.2, 4],
  [K.ignite + 0.6, K.title - 0.3, 5],
  [K.hinab, K.end - 0.8, 6],
];

/** Cuts that fade through black. */
export const CUTS = [K.village, K.mine, K.hero];
