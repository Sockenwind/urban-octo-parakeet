// The hero's classes (KONZEPT 6.1, 6.4): names, the class choice and what only the Light Weaver has.
import { SKILLS, SKILL_PARAMS as P } from '../data/skills';

const pct = (v: number) => `${Math.round(v * 100)} %`;

export const CLASS_TEXTS = {
  ritter: {
    name: 'Aschenritter',
    role: 'Nahkampf · Schild · Feuer',
    line: 'Er sammelt Glut im Nahkampf und entlädt sie in einem einzigen Schlag.',
  },
  weberin: {
    name: 'Lichtweberin',
    role: 'Fernkampf · Strahlen · Prismen',
    line: 'Sie kämpft auf Abstand und lebt vom vollen Licht: Je heller die Laterne, desto härter trifft sie.',
  },
} as const;

export const CLASS_CHOICE = {
  title: 'Wer steigt hinab?',
  back: 'Zurück',
} as const;

export const WEAVER_SKILLS = {
  lichtnadel: { name: 'Lichtnadel', key: 'LMT', desc: 'Geschoss bis 12 m: 100 % Waffenschaden am ersten Gegner. Jeder Treffer gibt +3 Glut.' },
  sonnenstrahl: {
    name: 'Sonnenstrahl',
    key: 'RMT',
    desc: `Halten: ein Strahl bis ${P.beamRange} m durch alle Gegner, ${pct(SKILLS.sonnenstrahl.mult / P.beamTick)} Waffenschaden je Sekunde. Du gehst dabei langsamer.`,
  },
  lichtsprung: { name: 'Lichtsprung', key: '1', desc: 'Sprung bis 8 m. Ein Blitz am Ziel blendet Gegner im Umkreis von 3 m für 2 s: halbes Tempo, +15 % Schaden.' },
  prismenkranz: {
    name: 'Prismenkranz',
    key: '2',
    desc: `Drei Prismen kreisen ${P.prismTime} s um dich. Sie werfen Geschosse zum Schützen zurück und treffen Gegner für ${pct(SKILLS.prismenkranz.mult)} Waffenschaden.`,
  },
  mittagsglut: { name: 'Mittagsglut', key: '3', desc: '6 s volles Licht und volle Lichtmacht. Alle Gegner im Licht sind 2 s betäubt (Bosse 0,5 s).' },
} as const;

export const WEAVER_BASES = {
  weidenrute: 'Weidenrute',
  salzstab: 'Salzstab',
  pilgerrute: 'Pilgerrute',
  sonnenstab: 'Sonnenstab',
  salzprisma: 'Salzprisma',
  bergkristall: 'Bergkristall',
  chorprisma: 'Chorprisma',
} as const;

export const WEAVER_ITEMS = {
  startRod: 'Rissige Weidenrute',
  startPrism: 'Gesprungenes Salzprisma',
  refractValue: (v: number) => `Brechung ${v} %`,
  /** the off-hand slot of the weaver holds a prism */
  offhand: 'Prisma',
  costPerSecond: (n: number) => `${n} Glut/s`,
  lightPower: 'Lichtmacht',
  refract: 'Brechung',
} as const;
