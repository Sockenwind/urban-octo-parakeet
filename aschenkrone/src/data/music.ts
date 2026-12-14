// Generative music (KONZEPT 13): dark ambient in D Phrygian. Slow pads follow a chord progression per place,
// single bell tones float above, and in combat a drum layer fades in. All pitches are semitones above D2.

export type MusicPlace = 'hub' | 'mine' | 'cathedral' | 'core' | 'boss' | 'king';

/** D2 in Hz: the root of everything. */
export const ROOT_HZ = 73.42;
export const hz = (semi: number) => ROOT_HZ * Math.pow(2, semi / 12);

/** D Phrygian: D Eb F G A Bb C */
export const SCALE = [0, 1, 3, 5, 7, 8, 10] as const;
export const inScale = (semi: number) => (SCALE as readonly number[]).includes(((semi % 12) + 12) % 12);

/** Pad voicings (bass note, then the chord around D3). */
export const CHORDS = {
  dm: [0, 12, 15, 19],
  eb: [1, 13, 17, 20],
  cm: [-2, 10, 13, 17],
  bb: [-4, 8, 12, 15],
  gm: [5, 17, 20, 24],
  f: [3, 15, 19, 22],
  /** the boss: D minor with the Phrygian second rubbing against the root */
  clash: [0, 12, 13, 19],
} as const;
export type ChordId = keyof typeof CHORDS;

export interface PlaceMusic {
  /** chord and how long it holds (seconds) */
  progression: [ChordId, number][];
  /** occasionally swap one chord for another (variation) */
  swaps: [ChordId, ChordId][];
  /** pad brightness: low-pass cutoff in Hz, and how far a slow LFO moves it */
  cutoff: number;
  wobble: number;
  /** peak level per pad voice */
  pad: number;
  /** seconds between bell tones (min, max) and the chance that a short figure follows */
  bells: [number, number];
  figure: number;
  bell: number;
  /** drum layer: beats per minute */
  bpm: number;
  /** a boss fight: the drums play in full all the time, with the metal clanks */
  boss?: boolean;
}

export const MUSIC: Record<MusicPlace, PlaceMusic> = {
  // the mine: dark and slow, the Phrygian half step (D–Eb) carries it
  mine: {
    progression: [['dm', 12], ['eb', 8], ['dm', 10], ['cm', 10], ['bb', 10], ['eb', 8]],
    swaps: [['cm', 'gm']],
    cutoff: 620,
    wobble: 180,
    pad: 0.05,
    bells: [5, 11],
    figure: 0.2,
    bell: 0.065,
    bpm: 80,
  },
  // Letzte Flamme: the same mode, but the major chords (Bb, F) give warmth
  hub: {
    progression: [['bb', 10], ['f', 10], ['dm', 12], ['gm', 10], ['eb', 10], ['f', 8], ['dm', 12]],
    swaps: [['gm', 'cm']],
    cutoff: 1050,
    wobble: 240,
    pad: 0.046,
    bells: [3, 7],
    figure: 0.4,
    bell: 0.06,
    bpm: 80,
  },
  // the sunken cathedral: the same mode as a slow hymn – long chords, the major ones (Bb, F) like
  // sunlight that is not there any more, many bells
  cathedral: {
    progression: [['gm', 14], ['bb', 12], ['eb', 10], ['dm', 14], ['f', 10], ['eb', 10]],
    swaps: [['f', 'cm']],
    cutoff: 900,
    wobble: 300,
    pad: 0.048,
    bells: [3, 7],
    figure: 0.35,
    bell: 0.06,
    bpm: 72,
  },
  // the core: low and slow, the pads darker than anywhere, the clash chord in the middle of the walk; few bells
  core: {
    progression: [['dm', 16], ['eb', 12], ['bb', 12], ['clash', 10], ['cm', 12], ['eb', 12]],
    swaps: [['bb', 'gm']],
    cutoff: 480,
    wobble: 140,
    pad: 0.056,
    bells: [8, 16],
    figure: 0.1,
    bell: 0.05,
    bpm: 66,
  },
  boss: {
    progression: [['dm', 6], ['eb', 6], ['dm', 6], ['clash', 6]],
    swaps: [],
    cutoff: 820,
    wobble: 260,
    pad: 0.055,
    bells: [6, 10],
    figure: 0,
    bell: 0.055,
    bpm: 96,
    boss: true,
  },
  // Der Erloschene: slower and heavier than the other bosses, starting on the clash and coming back to it
  king: {
    progression: [['clash', 8], ['eb', 6], ['dm', 8], ['bb', 6], ['clash', 6], ['cm', 6]],
    swaps: [],
    cutoff: 640,
    wobble: 220,
    pad: 0.058,
    bells: [7, 12],
    figure: 0,
    bell: 0.05,
    bpm: 84,
    boss: true,
  },
};

/** Bell notes (two octaves above the pads), weighted towards the current chord's tones. */
export const BELL_NOTES = [24, 27, 29, 31, 32, 34, 36, 37] as const;
/** short descending/turning figures that may follow a bell, as steps from its note */
export const FIGURES: number[][] = [
  [-2, -3],
  [1, 0],
  [-1, -3, -5],
];

/**
 * Drum pattern over two bars of eighths: [eighth, drum, velocity]. `low`/`mid` are noise toms,
 * `clank` a metallic hit (boss only).
 */
export type Drum = 'low' | 'mid' | 'clank';
export const DRUMS: [number, Drum, number][] = [
  [0, 'low', 1],
  [3, 'mid', 0.45],
  [4, 'low', 0.8],
  [6, 'mid', 0.4],
  [7, 'mid', 0.55],
  [8, 'low', 1],
  [11, 'mid', 0.45],
  [12, 'low', 0.75],
  [13, 'low', 0.5],
  [14, 'mid', 0.6],
  [15, 'mid', 0.75],
];
export const BOSS_CLANKS = [2, 6, 10, 14];
/** the pulse under the drums: D, and the Phrygian Eb at the end of the second bar */
export const PULSE: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0];

/** How the music reacts to the game. */
export const TENSION = {
  /** enemies count within this distance … */
  radius: 13,
  /** … when hunting the hero; this many fill the drum layer */
  full: 4,
  eliteWeight: 2,
  /** seconds for the drums to come in and to fade after the last fight */
  rise: 1.2,
  fall: 4,
  /** in darkness the music thins out and the heartbeat takes over */
  darkPad: 0.45,
  darkCutoff: 0.55,
} as const;
