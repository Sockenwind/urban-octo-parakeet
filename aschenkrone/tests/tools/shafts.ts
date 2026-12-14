declare const process: { argv: string[] };
// @ts-expect-error node built-in (the project has no node types; this tool runs in node only)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { botRun } from '../bot';
import { makeSave, parseSave } from '../../src/game/save';
import { SHAFT, SHAFT_START, shaftDepth } from '../../src/data/shafts';
import { ACHIEVEMENTS } from '../../src/data/achievements';
import { Achievements } from '../../src/game/achievements';
import { estimateDps } from '../../src/items/stats';
import { armorReduction } from '../../src/data/balance';
import { ZONES } from '../../src/data/floors';

// The balancing bot in the Glutschächte (V12). Each seed's hero is played through all three acts once and kept in
// .sim-heroes/<seed>.json (--fresh plays them again); then the bot spends --minutes=60 sim minutes in the shafts,
// giving a run up after --giveup=6 deaths on one floor. --why lists what stood around the hero at each death.
// --seed=7 plays one seed only.

const seeds = [1234, 7, 42, 99, 2024, 31337];
const arg = (name: string, def: number) => Number(process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? def);
const minutes = arg('minutes', 60);
const giveUp = arg('giveup', 6);
const why = process.argv.includes('--why');
const only = process.argv.find((a) => a.startsWith('--seed='));
// experiments: --nomods (no modifiers), --level=N (enemy level of the first floor), --step=N (levels per floor)
if (process.argv.includes('--nomods')) SHAFT.modMax = 0;
SHAFT.levelStart = arg('level', SHAFT.levelStart);
SHAFT.levelStep = arg('step', SHAFT.levelStep);
mkdirSync('.sim-heroes', { recursive: true });

for (const s of only ? [Number(only.split('=')[1])] : seeds) {
  const file = `.sim-heroes/${s}.json`;
  if (process.argv.includes('--fresh') || !existsSync(file)) {
    botRun(s, 150, { quests: true, shop: true, craft: true, acts: 3, onActsDone: (g) => writeFileSync(file, JSON.stringify(makeSave(g))) });
  }
  const save = parseSave(JSON.parse(readFileSync(file, 'utf8')));
  if (!save) throw new Error(`broken hero ${file}`);
  // the crown is broken for the shafts (half the bots wore it in their act run)
  save.progress.ending = 'broken';
  const ach = new Achievements();
  const deaths: string[] = [];
  // which act a shaft floor came from: floors entered and deaths there
  const byAct = { 1: { floors: 0, deaths: 0, boss: 0 }, 2: { floors: 0, deaths: 0, boss: 0 }, 3: { floors: 0, deaths: 0, boss: 0 } };
  const r = botRun(s, minutes, {
    quests: true,
    shop: true,
    craft: true,
    acts: 3,
    shafts: minutes,
    giveUp,
    save,
    onGame: (g) => {
      ach.attach(g);
      g.bus.on('floorStart', () => {
        if (g.floor < SHAFT_START) return;
        const a = byAct[ZONES[g.layout.zone].act];
        if (g.layout.arena) a.boss++;
        else a.floors++;
      });
      g.bus.on('heroDeath', () => {
        if (g.floor < SHAFT_START) return;
        byAct[ZONES[g.layout.zone].act].deaths++;
        if (!why) return;
        const near = g.enemies.filter((e) => e.alive && Math.hypot(e.x - g.hero.x, e.y - g.hero.y) < 7);
        deaths.push(`d${shaftDepth(g.floor)} [${g.mods.join(',')}] ${near.map((e) => `${e.def.id}${e.elite ? '*' : ''}${e.boss ? '!' : ''}`).join(' ')}`);
      });
    },
  });
  const g = r.g;
  const st = g.hero.stats;
  const ehp = st.maxHp / (1 - armorReduction(st.armor, 25));
  const runs = r.shaftRuns.map((x) => `${x.depth} (${(x.time / 60).toFixed(0)} min, ${x.deaths}†, L${x.level})`);
  const deepest = Math.max(0, ...r.shaftRuns.map((x) => x.depth));
  console.log(`seed ${s}: level ${save.hero.level}→${g.hero.level} · deepest ${deepest} · bosses ${g.progress.shaft.bosses} · dps ${estimateDps(st).toFixed(0)} · ehp ${ehp.toFixed(0)} · potions ${r.potions}`);
  console.log(`   runs: ${runs.join(' / ')}`);
  console.log(`   by act (floors+arenas/deaths): ${([1, 2, 3] as const).map((a) => `${a}: ${byAct[a].floors}+${byAct[a].boss}/${byAct[a].deaths}`).join(' · ')}`);
  console.log(`   deaths per depth: ${[...Array(deepest).keys()].map((i) => r.shaftDeaths[i + 1] ?? 0).join(' ')}`);
  const shaftAch = ACHIEVEMENTS.filter((d) => ['shaftDepth', 'shaftBosses', 'swiftShaft'].includes(d.stat)).map((d) => `${d.id} ${ach.unlocked.has(d.id) ? '✓' : `${ach.stats[d.stat]}/${d.goal}`}`);
  console.log(`   achievements: ${shaftAch.join(', ')}`);
  if (why) for (const d of deaths) console.log(`   † ${d}`);
}
