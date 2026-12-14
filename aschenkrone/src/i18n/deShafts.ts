import { isShaft, shaftDepth, type ShaftModId } from '../data/shafts';

// Texts of the Glutschächte (V12): names of the floors, the lift, the modifiers, the leaderboard.

/** "Ebene 7" above the shafts, "Glutschacht 3" in them. */
export const placeName = (n: number): string => (isShaft(n) ? `Glutschacht ${shaftDepth(n)}` : `Ebene ${n}`);

/** Minutes and seconds (hours once a run gets that long). */
export function clockText(seconds: number): string {
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

export const SHAFT_TEXTS = {
  name: 'Die Glutschächte',
  /** the lift in the settlement, once the crown is broken */
  start: 'Hinab in die Glutschächte (neuer Abstieg)',
  hubText: 'Unter dem Thron gähnen die Glutschächte. Wie tief trägt dich das Seil?',
  board: 'Bestenliste der Glutschächte',
  /** the acts' floors, one step further in */
  acts: 'Zu einer Ebene der drei Akte',
  back: 'Zurück',
  /** on arrival on a shaft floor, one line per modifier under its title */
  modLine: (name: string, text: string) => `${name}: ${text}`,
  /** the lift at the end of a shaft floor tells what weighs on the next one */
  below: (mods: string) => `Der Korb ächzt am Seil. Darunter lastet: ${mods}.`,
  bossDown: 'Der Weg hinab ist frei.',
  /** HUD under the floor's name */
  clock: (t: string) => `Abstieg ${t}`,
  mods: {
    glutDecay: { name: 'Gierige Glut', text: 'Glut verfällt doppelt so schnell' },
    swift: { name: 'Gehetzt', text: 'Gegner +30 % Tempo' },
    elitesOnly: { name: 'Nur Elites', text: 'Jedes Rudel sind zwei Elites' },
    tough: { name: 'Zäh', text: 'Gegner +40 % Leben' },
    fierce: { name: 'Grimmig', text: 'Gegner +25 % Schaden' },
    dim: { name: 'Trübes Licht', text: 'Lichtradius −2 m' },
    cold: { name: 'Kalte Schalen', text: 'Glutschalen füllen keine Tränke' },
    brood: { name: 'Brutnest', text: 'Schattenbrut kommt doppelt so oft' },
  } as Record<ShaftModId, { name: string; text: string }>,
  leaderboard: {
    /** heading of the window, and the button on the title screen and in the pause menu */
    title: 'Bestenliste',
    button: 'Bestenliste',
    intro: 'Die tiefsten Abstiege in die Glutschächte, bei gleicher Tiefe die schnellsten.',
    rank: 'Platz',
    depth: 'Tiefe',
    time: 'Zeit',
    level: 'Stufe',
    date: 'Datum',
    empty: 'Noch kein Abstieg in die Glutschächte.',
    close: 'Zurück',
    current: 'dieser Abstieg',
  },
};
