import { SWIFT_BOSS_MINUTES, type AchievementId } from '../data/achievements';

// Achievement texts. `desc` gets the goal from data/achievements.ts, so numbers never drift apart.

export const ACHIEVEMENT_TEXTS: Record<AchievementId, { name: string; desc: (goal: number) => string }> = {
  ersteAsche: { name: 'Erste Asche', desc: () => 'Besiege deinen ersten Gegner.' },
  aschenfeger: { name: 'Aschenfeger', desc: (n) => `Besiege ${n} Gegner.` },
  aschensturm: { name: 'Aschensturm', desc: (n) => `Besiege ${n} Gegner.` },
  gezeichnete: { name: 'Zeichenbrecher', desc: (n) => `Besiege ${n} Elitegegner.` },
  imDunkeln: { name: 'Im Dunkeln', desc: (n) => `Besiege ${n} Gegner in völliger Finsternis.` },
  ascheZuAsche: { name: 'Asche zu Asche', desc: () => 'Falle zum ersten Mal.' },
  dritteSohle: { name: 'Die dritte Sohle', desc: (n) => `Erreiche Ebene ${n}.` },
  amGrund: { name: 'Am Grund', desc: (n) => `Erreiche Ebene ${n}, den Grund der Salzminen.` },
  glutgehaertet: { name: 'Glutgehärtet', desc: (n) => `Erreiche Stufe ${n}.` },
  lichttraeger: { name: 'Lichtträger', desc: (n) => `Entzünde ${n} Glutschalen.` },
  truhenbrecher: { name: 'Truhenbrecher', desc: (n) => `Öffne ${n} Truhen.` },
  jostsTagebuch: { name: 'Josts Tagebuch', desc: (n) => `Finde in einem Spiel alle ${n} Tagebuchseiten.` },
  chronistin: { name: 'Im Dienst der Chronistin', desc: () => 'Erfülle alle Aufträge der Chronistin.' },
  ersteRune: { name: 'Glutrune', desc: () => 'Finde deine erste Glutrune.' },
  runenbuch: { name: 'Volles Runenbuch', desc: (n) => `Finde in einem Spiel alle ${n} Glutrunen.` },
  schlussstein: { name: 'Schlussstein', desc: () => 'Lerne einen Schlussstein im Talentbaum.' },
  fuerDieEsse: { name: 'Futter für die Esse', desc: (n) => `Zerlege ${n} Gegenstände bei Brann.` },
  neuGeschmiedet: { name: 'Neu geschmiedet', desc: () => 'Lass Brann eine Eigenschaft umschmieden und nimm einen neuen Wert.' },
  neuesGlas: { name: 'Neues Glas', desc: () => 'Lass dir von Oswin eine Fassung in die Laterne setzen.' },
  guteKundschaft: { name: 'Gute Kundschaft', desc: (n) => `Kaufe ${n}-mal bei Mutter Hedda oder Oswin.` },
  seltenerFund: { name: 'Seltener Fund', desc: () => 'Hebe einen seltenen Gegenstand auf.' },
  glutgeschmiedet: { name: 'Glutgeschmiedet', desc: () => 'Hebe einen glutgeschmiedeten Gegenstand auf.' },
  nichtHeute: { name: 'Nicht heute', desc: () => 'Überlebe einen tödlichen Treffer dank Letzter Bastion.' },
  vogtGefallen: { name: 'Der Vogt fällt', desc: () => 'Besiege den Grubenvogt.' },
  unversehrt: { name: 'Unversehrt', desc: () => 'Besiege den Grubenvogt, ohne in diesem Spiel ein einziges Mal zu fallen.' },
  eiligeSchicht: { name: 'Eilige Schicht', desc: () => `Besiege den Grubenvogt nach weniger als ${SWIFT_BOSS_MINUTES} Minuten Spielzeit.` },
  nochEineSchicht: { name: 'Noch eine Schicht', desc: () => 'Besiege den Grubenvogt in einem zweiten Spiel.' },
};

export const ACHIEVEMENT_UI = {
  title: 'Erfolge',
  unlocked: 'Erfolg freigeschaltet',
  button: (n: number, of: number) => `Erfolge (${n}/${of})`,
  count: (n: number, of: number) => `${n} von ${of} freigeschaltet`,
  hidden: 'Verborgener Erfolg',
  hiddenDesc: 'Zeigt sich, sobald du ihn erreichst.',
  progress: (n: number, goal: number) => `${n} / ${goal}`,
  on: (d: Date) => `am ${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`,
  back: 'Zurück',
};
