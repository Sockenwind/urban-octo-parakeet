import { GLUT, glutState, lightRadius, shadowLevelForFloor } from '../data/balance';
import { T } from '../i18n/de';
import { circleFree } from '../world/collision';
import type { Game } from './game';

export function updateGlut(g: Game, dt: number): void {
  const h = g.hero;
  const s = h.stats;
  // Mittagsglut: the lantern burns at its brightest however little glut is left
  const noon = h.noonT > 0;
  g.lantern = lightRadius(noon ? s.glutMax : h.glut, s.glutMax, s.lightBonus);
  g.lights.length = 0;
  if (!h.dead) g.lights.push({ x: h.x, y: h.y, r: g.lantern });
  for (const o of g.objects) if (o.kind === 'brazier' && o.active) g.lights.push({ x: o.x, y: o.y, r: GLUT.brazierRadius });

  if (g.inHub) h.glut = s.glutMax;
  else if (g.mode === 'play' && !h.dead) {
    const nearBrazier = g.inBrazierLight(h.x, h.y);
    if (nearBrazier) h.glut += GLUT.brazierRegen * s.brazierMult * dt;
    else if (!s.uniques.has('vogtslaterne')) h.glut -= GLUT.decay * s.decayMult * dt;
    h.glut = Math.max(0, Math.min(s.glutMax, h.glut));
    if (h.glut <= 0 && s.uniques.has('letzteWacht') && h.wachtCd <= 0) {
      h.glut = 50;
      h.wachtCd = 60;
      g.bus.emit('message', { text: T.uniques.letzteWacht.name, kind: 'info' });
    }
  }

  const st = noon ? 'lodern' : glutState(h.glut, s.glutMax);
  if (st !== g.glutState) {
    g.bus.emit('glutState', { state: st, prev: g.glutState });
    g.glutState = st;
  }

  for (const e of g.enemies) if (e.alive) e.inLight = g.inLight(e.x, e.y);

  g.fog.reveal(h.x, h.y, g.lantern + 1.5);

  // shadow brood creeps in when the light is low
  const danger = (st === 'daemmer' || st === 'finsternis') && g.mode === 'play' && !h.dead && !g.inHub && !g.inBrazierLight(h.x, h.y);
  if (!danger) {
    g.shadowT = Math.max(g.shadowT, 2.5);
    return;
  }
  g.shadowT -= dt;
  if (g.shadowT > 0) return;
  g.shadowT = (st === 'finsternis' ? GLUT.shadowEveryDark : GLUT.shadowEvery) * s.shadowMult;
  const alive = g.enemies.reduce((n, e) => n + (e.alive && e.def.behavior === 'shadow' ? 1 : 0), 0);
  if (alive >= GLUT.shadowMax) return;
  const rng = g.rng.spawn;
  for (let i = 0; i < 20; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = g.lantern + rng.range(0.8, 2.2);
    const x = h.x + Math.sin(a) * r;
    const y = h.y + Math.cos(a) * r;
    if (!circleFree(g.map, x, y, 0.35) || g.inBrazierLight(x, y)) continue;
    const e = g.spawnEnemy('schattenbrut', x, y, Math.max(1, shadowLevelForFloor(g.floor)));
    e.state = 'spawn';
    e.spawnT = 0.7;
    e.facing = Math.atan2(h.x - x, h.y - y);
    g.bus.emit('shadowSpawn', { x, y });
    break;
  }
}
