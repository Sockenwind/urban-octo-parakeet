declare const process: { argv: string[] };
import { botRun } from '../bot';
const seed = Number(process.argv[2] ?? 99);
let last = '';
const sloppy = process.argv.includes('--sloppy');
botRun(seed, 90, {
  ...(sloppy ? { skills: false, potionAt: 0.2 } : {}),
  quests: !process.argv.includes('--noquests'),
  shop: true,
  craft: true,
  acts: 2,
  onGame: (g) => {
    g.bus.on('heroHurt', (e) => {
      const src = (e as { source?: number }).source;
      last = `floor ${g.floor} t=${g.time.toFixed(0)} hp ${g.hero.hp.toFixed(0)}/${g.hero.stats.maxHp} lvl ${g.hero.level} armor ${g.hero.stats.armor} dmg ${e.amount} src ${src ?? '?'}`;
    });
    g.bus.on('heroDeath', () => {
      const near = g.enemies.filter((e) => e.alive && Math.hypot(e.x - g.hero.x, e.y - g.hero.y) < 8).map((e) => `${e.def.id}${e.elite ? '[' + e.elite.join(',') + ']' : ''} L${e.level}`);
      const gear = Object.values(g.hero.equipment).filter((it) => it?.unique).map((it) => it!.unique);
      console.log('DEATH', last, 'near:', near.join(' '), gear.length ? 'uniques: ' + gear.join(',') : '');
    });
    g.bus.on('floorStart', (e) => console.log('floor', e.floor, 'at', (g.time / 60).toFixed(1), 'min, level', g.hero.level, 'weapon', g.hero.equipment.weapon?.name, g.hero.equipment.weapon?.ilvl));
  },
});
