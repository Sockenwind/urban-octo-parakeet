// Texts of the hero book: talents and Glutrunen (German), included in `T` (i18n/de.ts).
import { KEYSTONE_PARAMS as K, type TalentBranch, type TalentId, type TalentStat } from '../data/talents';
import { RUNE_PARAMS as R, type RuneId } from '../data/runes';

/** 0.3 → "0,3" */
const n1 = (v = 0): string => String(Math.round(v * 10) / 10).replace('.', ',');
const pct = (share: number): string => `${Math.round(share * 100)} %`;

type TV = Partial<Record<TalentStat, number>>;

export interface TalentText {
  name: string;
  /** effect of the given values (per-rank values × rank) */
  text: (v: TV) => string;
}

export const TALENT_TEXTS = {
  zaeheHaut: { name: 'Zähe Haut', text: (v) => `+${v.lifePct} % maximales Leben` },
  eisenhaut: { name: 'Eisenhaut', text: (v) => `+${v.armorPct} % Rüstung` },
  sturmbrecher: { name: 'Sturmbrecher', text: (v) => `Schildsturm: −${v.chargeCd} s Abklingzeit, betäubt mit Schild ${n1(v.chargeStun)} s länger` },
  feldscher: { name: 'Feldscher', text: (v) => `Heiltränke heilen zusätzlich ${v.potionHealPct} % des Lebens` },
  aschenmantel: { name: 'Aschenmantel', text: (v) => `Aschenschrei: +${v.shoutArmorPct} % Rüstung zusätzlich, hält ${v.shoutTime} s länger` },
  standhaft: { name: 'Standhaft', text: (v) => `−${v.dmgTakenPct} % erlittener Schaden` },
  letzteBastion: {
    name: 'Letzte Bastion',
    text: () => `Ein tödlicher Treffer lässt dich mit 1 Leben stehen und macht dich ${K.bastionInvuln} s unverwundbar. Höchstens alle ${K.bastionCooldown} s.`,
  },
  eiserneWacht: { name: 'Eiserne Wacht', text: () => `Unter ${pct(K.wachtBelow)} Leben: +${pct(K.wachtArmor)} Rüstung und ${pct(K.wachtRegenPct)} Leben pro Sekunde.` },
  glutherz: { name: 'Glutherz', text: (v) => `+${v.glutMax} maximale Glut` },
  funkenflug: { name: 'Funkenflug', text: (v) => `+${v.glutPerHit} Glut pro Treffer` },
  feuersbrunst: { name: 'Feuersbrunst', text: (v) => `Flammenwirbel: +${n1(v.whirlRadius)} m Radius, +${v.whirlDmgPct} % Schaden` },
  schwelbrand: { name: 'Schwelbrand', text: (v) => `Brand: +${v.burnDmgPct} % Schaden, +${v.burnDurPct} % Dauer` },
  sparflamme: { name: 'Sparflamme', text: (v) => `−${v.glutCostPct} % Glutkosten` },
  sonnenkern: { name: 'Sonnenkern', text: (v) => `Glutnova: +${v.novaDmgPct} % Schaden, −${v.novaCd} s Abklingzeit` },
  aschenphoenix: {
    name: 'Aschenphönix',
    text: () => `Glutnova gibt ${pct(K.phoenixGlut)} der verbrauchten Glut zurück und heilt ${pct(K.phoenixHeal)} deines Lebens.`,
  },
  flammenmeer: { name: 'Flammenmeer', text: () => `Brennende Gegner erleiden +${pct(K.flammenmeerMult)} Schaden durch deine Angriffe.` },
  wucht: { name: 'Wucht', text: (v) => `+${v.dmgPct} % Waffenschaden` },
  falkenauge: { name: 'Falkenauge', text: (v) => `+${v.critChance} % Kritchance` },
  raserei: { name: 'Raserei', text: (v) => `+${v.atkSpeedPct} % Angriffstempo` },
  henkershand: { name: 'Henkershand', text: (v) => `+${v.critDmg} % Kritschaden` },
  blutdurst: { name: 'Blutdurst', text: (v) => `${v.leech} % Lebensraub` },
  brecher: { name: 'Brecher', text: (v) => `+${v.dmgVsVuln} % Schaden gegen verwundbare und betäubte Gegner` },
  todesstoss: { name: 'Todesstoß', text: () => `Gegner unter ${pct(K.todesBelow)} Leben erleiden +${pct(K.todesMult)} Schaden.` },
  blutrausch: { name: 'Blutrausch', text: () => `Jeder besiegte Gegner gibt dir ${K.rauschTime} s lang +${pct(K.rauschSpeed)} Angriffstempo.` },
  // the Light Weaver
  sammellinse: { name: 'Sammellinse', text: (v) => `Sonnenstrahl: +${v.beamDmgPct} % Schaden` },
  scharfblick: { name: 'Scharfblick', text: (v) => `+${v.critChance} % Kritchance` },
  durchschlag: { name: 'Durchschlag', text: (v) => `Lichtnadeln durchdringen ${v.needlePierce === 1 ? 'einen Gegner' : `${v.needlePierce} Gegner`}` },
  grelle: { name: 'Grelle', text: (v) => `+${v.critDmg} % Kritschaden` },
  glutlinse: { name: 'Glutlinse', text: (v) => `+${v.dmgPct} % Waffenschaden` },
  blendglanz: { name: 'Blendglanz', text: (v) => `+${v.dmgVsVuln} % Schaden gegen geblendete, verwundbare und betäubte Gegner` },
  weissesLicht: {
    name: 'Weißes Licht',
    text: () => `Lichtmacht steigt bei vollem Licht bis +${pct(K.weissPower)} statt +50 %, aber die Laterne brennt ${K.weissDecay}-mal so schnell herunter.`,
  },
  lichtbuendel: { name: 'Gebündeltes Licht', text: () => `Der Sonnenstrahl wird mit jeder Sekunde, die er brennt, um ${pct(K.buendelRate)} stärker (höchstens +${pct(K.buendelMax)}).` },
  glashaut: { name: 'Glashaut', text: (v) => `+${v.lifePct} % maximales Leben` },
  salzpanzer: { name: 'Salzpanzer', text: (v) => `+${v.armorPct} % Rüstung` },
  spiegelbahn: { name: 'Spiegelbahn', text: (v) => `Prismenkranz hält ${v.prismTime} s länger` },
  leichtfuss: { name: 'Leichtfuß', text: (v) => `Lichtsprung: −${n1(v.leapCd)} s Abklingzeit` },
  klarsicht: { name: 'Klarsicht', text: (v) => `−${v.dmgTakenPct} % erlittener Schaden` },
  heilschein: { name: 'Heilschein', text: (v) => `Heiltränke heilen zusätzlich ${v.potionHealPct} % des Lebens` },
  glaeserneHaut: {
    name: 'Gläserne Haut',
    text: () => `Ein tödlicher Treffer lässt dich mit 1 Leben stehen und macht dich ${K.glasInvuln} s unverwundbar. Höchstens alle ${K.glasCooldown} s.`,
  },
  scherbenwall: { name: 'Scherbenwall', text: () => `Wer dich im Nahkampf trifft, ist ${K.scherbenDazzle} s lang geblendet.` },
  morgenglut: { name: 'Morgenglut', text: (v) => `+${v.glutMax} maximale Glut` },
  funkenfaden: { name: 'Funkenfaden', text: (v) => `+${v.glutPerHit} Glut je Treffer einer Lichtnadel` },
  lichtweite: { name: 'Lichtweite', text: (v) => `+${n1(v.lightRadius)} m Lichtradius` },
  lichtsparer: { name: 'Lichtsparer', text: (v) => `−${v.glutCostPct} % Glutkosten` },
  hochmittag: { name: 'Hochmittag', text: (v) => `Mittagsglut: −${v.noonCd} s Abklingzeit` },
  strahlkraft: { name: 'Strahlkraft', text: (v) => `+${v.lightPowerPct} % Lichtmacht` },
  sonnenaufgang: { name: 'Sonnenaufgang', text: () => `Mittagsglut füllt beim Auslösen deine Glut ganz auf.` },
  lichtquell: { name: 'Lichtquell', text: () => `Jeder besiegte Gegner gibt dir +${K.quellGlut} Glut, solange deine Laterne lodert.` },
} satisfies Record<TalentId, TalentText>;

export const RUNE_TEXTS = {
  sog: { name: 'Sog', text: `Zieht Gegner bis ${n1(R.sogReach)} m außerhalb des Wirbels in die Mitte.` },
  feuerspur: { name: 'Feuerspur', text: `Hinterlässt ${R.spurTime} s lang brennenden Boden.` },
  ascheschild: { name: 'Ascheschild', text: `+${pct(R.shieldPerHit)} Rüstung je getroffenem Gegner für ${R.shieldTime} s (höchstens +${pct(R.shieldMax)}).` },
  erdstoss: { name: 'Erdstoß', text: `Der Aufprall trifft im Umkreis von ${R.erdRadius} m mit +${pct(R.erdMult - 1)} Schaden.` },
  glutfaehrte: { name: 'Glutfährte', text: `Der Ansturm hinterlässt eine Spur, die ${R.faehrteTime} s lang brennt.` },
  funkenschlag: { name: 'Funkenschlag', text: `+${R.funkenGlut} Glut je getroffenem Gegner.` },
  laehmend: { name: 'Lähmender Schrei', text: `Betäubt alle Gegner in Reichweite ${n1(R.laehmStun)} s.` },
  glutruf: { name: 'Glutruf', text: `+${R.rufGlut} Glut je Gegner in Reichweite (höchstens +${R.rufMax}).` },
  kampfruf: { name: 'Kampfruf', text: `Du verursachst ${R.kampfTime} s lang +${pct(R.kampfMult)} Schaden.` },
  sonnenfeuer: { name: 'Sonnenfeuer', text: `Setzt getroffene Gegner ${R.sonneTime} s in Brand.` },
  buendel: { name: 'Gebündelte Glut', text: `Verbraucht nur ${pct(R.buendelShare)} der Glut, jeder Punkt trifft mit +${pct(R.buendelMult - 1)} Schaden.` },
  flaechenbrand: { name: 'Flächenbrand', text: `Radius ${R.flaecheRadius} m statt 6 m.` },
  // the Light Weaver
  faecher: { name: 'Fächer', text: `Drei Strahlen im Fächer, jeder mit ${pct(R.faecherMult)} des Schadens.` },
  brennglas: { name: 'Brennglas', text: `Der Strahl trifft nur den ersten Gegner, dafür mit +${pct(R.brennglasMult - 1)} Schaden.` },
  nachgluehen: { name: 'Nachglühen', text: `Getroffene Gegner brennen ${R.glowTime} s lang.` },
  blendwerk: { name: 'Blendwerk', text: `Der Blitz betäubt ${n1(R.blendStun)} s, statt zu blenden.` },
  funkenspur: { name: 'Funkenspur', text: `Der Weg des Sprungs brennt ${R.spurLeapTime} s lang.` },
  glutsog: { name: 'Glutsog', text: `+${R.sogGlut} Glut je Gegner im Blitz (höchstens +${R.sogMax}).` },
  splitterkranz: { name: 'Splitterkranz', text: `Jedes Prisma schießt einmal je Sekunde eine Lichtnadel auf den nächsten Gegner.` },
  spiegelglas: { name: 'Spiegelglas', text: `Zurückgeworfene Geschosse treffen mit doppeltem Schaden.` },
  glasbollwerk: { name: 'Bollwerk aus Glas', text: `Jedes Prisma fängt einen Treffer ab (−${pct(R.glasAbsorb)} Schaden) und zerspringt.` },
  zenit: { name: 'Zenit', text: `Dauert ${R.zenitTime} s statt 6 s.` },
  sonnenbrand: { name: 'Sonnenbrand', text: `Gegner im Licht brennen, solange Mittagsglut wirkt.` },
  gnadenlicht: { name: 'Gnadenlicht', text: `Heilt ${pct(R.gnadeHeal)} des maximalen Lebens je Sekunde, solange sie wirkt.` },
} satisfies Record<RuneId, { name: string; text: string }>;

export const HERO_BOOK = {
  title: 'Heldenbuch',
  tabTalents: 'Talente',
  tabRunes: 'Glutrunen',
  keyHint: 'T: Heldenbuch · Esc: schließen',
  branches: { bollwerk: 'Bollwerk', flamme: 'Flamme', zorn: 'Zorn', brennpunkt: 'Brennpunkt', spiegel: 'Spiegel', morgenrot: 'Morgenrot' } satisfies Record<TalentBranch, string>,
  branchHints: {
    bollwerk: 'Leben, Rüstung, Schildsturm, Aschenschrei',
    flamme: 'Glut, Brand, Flammenwirbel, Glutnova',
    zorn: 'Waffenschaden, Kritische Treffer, Tempo',
    brennpunkt: 'Strahlen, Schaden, Kritische Treffer',
    spiegel: 'Leben, Rüstung, Prismenkranz, Lichtsprung',
    morgenrot: 'Glut, Lichtradius, Mittagsglut',
  } satisfies Record<TalentBranch, string>,
  points: (n: number) => (n === 1 ? '1 freier Talentpunkt' : `${n} freie Talentpunkte`),
  spent: (n: number) => (n === 1 ? '1 Punkt' : `${n} Punkte`),
  rank: (r: number, m: number) => `Rang ${r}/${m}`,
  keystone: 'Schlussstein',
  now: 'Jetzt',
  next: 'Nächster Rang',
  needs: (n: number, branch: string) => `Öffnet sich mit ${n} Punkten in ${branch}.`,
  learn: 'Lernen',
  maxed: 'Gemeistert',
  noPoints: 'Keine freien Talentpunkte – jede Stufe bringt einen.',
  choose: 'Wähle ein Talent.',
  learned: (name: string, r: number) => `${name} · Rang ${r}`,
  newPoint: 'Neuer Talentpunkt – T öffnet das Heldenbuch.',
  pointsHint: (n: number) => `${n} · T`,
  resetOffer: (cost: number) => `Talente neu verteilen (${cost} Splitter)`,
  resetDone: 'Deine Talentpunkte sind wieder frei.',
  resetConfirm: 'Ich schreibe deine Geschichte neu. Alle Talente werden vergessen – die Punkte bleiben dir.',
  resetYes: 'Neu schreiben',
  resetNo: 'Lieber nicht',
  runes: {
    texts: RUNE_TEXTS,
    found: (name: string, skill: string) => `Glutrune gefunden: ${name} (${skill})`,
    nowActive: 'Sie ist jetzt aktiv.',
    stored: 'Sie liegt im Runenbuch (T).',
    set: (name: string, skill: string) => `${skill}: ${name}`,
    none: 'Keine Rune',
    active: 'aktiv',
    missing: 'noch nicht gefunden',
    skillLocked: (n: number) => `Fertigkeit ab Stufe ${n}`,
    count: (n: number, total: number) => `${n} von ${total} Glutrunen gefunden`,
    sources: 'Glutrunen hinterlassen der Grubenvogt und die erste Elite jeder Zone, manchmal auch andere Elitegegner. Die Chronistin entlohnt manche Aufträge mit einer.',
    label: 'Glutrune',
    pick: 'Wähle eine gefundene Rune, um sie zu setzen.',
  },
};
