import type { TalentBranch, TalentId } from '../data/talents';
import { canvas, iconCache } from './icons';
import { GLYPH, crossedBlades, flame, inked, line, pen, shield, type Ink } from './talentGlyphs';

/**
 * Icons of the talent tree: one glowing glyph per talent on a dark ground in the colour of its branch, and a small
 * stained-glass lancet per branch. Drawn on a 64-unit square; returned as data URLs and cached.
 */

const INK: Record<TalentBranch, Ink> = {
  bollwerk: { ink: '#d8e6f0', glow: '#8fa6b8', ground: '#1c262e', glass: ['#9fb8cc', '#5d7a92', '#2c3e4e'] },
  flamme: { ink: '#ffd9a0', glow: '#e8863a', ground: '#34180a', glass: ['#ffc070', '#e07a28', '#7a3410'] },
  zorn: { ink: '#ffc0ac', glow: '#d0483a', ground: '#30100c', glass: ['#f08070', '#b8382c', '#5a1610'] },
};
const EDGE = '#0b0908';
const LEAD = '#16110e';
const GILT = '#b08d57';

const BRANCH_OF: Record<TalentId, TalentBranch> = {
  zaeheHaut: 'bollwerk', eisenhaut: 'bollwerk', sturmbrecher: 'bollwerk', feldscher: 'bollwerk', aschenmantel: 'bollwerk', standhaft: 'bollwerk', letzteBastion: 'bollwerk', eiserneWacht: 'bollwerk',
  glutherz: 'flamme', funkenflug: 'flamme', feuersbrunst: 'flamme', schwelbrand: 'flamme', sparflamme: 'flamme', sonnenkern: 'flamme', aschenphoenix: 'flamme', flammenmeer: 'flamme',
  wucht: 'zorn', falkenauge: 'zorn', raserei: 'zorn', henkershand: 'zorn', blutdurst: 'zorn', brecher: 'zorn', todesstoss: 'zorn', blutrausch: 'zorn',
};

/** The icon of a talent (glyph on the ground of its branch). */
export function talentIcon(id: TalentId, S = 96): string {
  const key = `talent:${id}:${S}`;
  const hit = iconCache.get(key);
  if (hit) return hit;
  const k = INK[BRANCH_OF[id]];
  const [cv, c] = canvas(S);
  c.scale(S / 64, S / 64);
  const g = c.createRadialGradient(32, 30, 2, 32, 32, 40);
  g.addColorStop(0, k.ground);
  g.addColorStop(1, EDGE);
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  pen(c, k);
  GLYPH[id](c, k);
  const url = cv.toDataURL();
  iconCache.set(key, url);
  return url;
}

/** The lancet window at the head of a branch: stained glass in lead, a gilt frame, the sign of the branch. */
export function branchEmblem(b: TalentBranch, scale = 2): string {
  const key = `branch:${b}:${scale}`;
  const hit = iconCache.get(key);
  if (hit) return hit;
  const k = INK[b];
  const W = 40;
  const H = 58;
  const cv = document.createElement('canvas');
  cv.width = W * scale;
  cv.height = H * scale;
  const c = cv.getContext('2d')!;
  c.scale(scale, scale);
  const arch = (): void => {
    c.beginPath();
    c.moveTo(3, H - 2);
    c.lineTo(3, 24);
    c.quadraticCurveTo(4, 8, 20, 2);
    c.quadraticCurveTo(36, 8, 37, 24);
    c.lineTo(37, H - 2);
    c.closePath();
  };
  // glass: light at the top, darker below, panes of three tones
  c.save();
  arch();
  c.clip();
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, k.glass[0]);
  g.addColorStop(0.55, k.glass[1]);
  g.addColorStop(1, k.glass[2]);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.globalAlpha = 0.28;
  for (let i = 0; i < 9; i++) {
    c.fillStyle = k.glass[i % 3];
    c.fillRect(i % 2 ? 20 : 3, 8 + i * 6, 17, 6);
  }
  c.globalAlpha = 1;
  // lead: quarries crossing the window
  c.strokeStyle = LEAD;
  c.lineWidth = 1.2;
  for (let d = -H; d < W + H; d += 9) {
    line(c, d, 0, d + H, H);
    line(c, d + H, 0, d, H);
  }
  c.restore();
  // the sign of the branch, in light
  c.save();
  c.translate(20, 32);
  c.scale(0.5, 0.5);
  c.translate(-32, -32);
  pen(c, { ...k, ink: '#fff7e6' }, 4);
  c.shadowColor = '#000';
  c.shadowBlur = 6;
  if (b === 'bollwerk') {
    shield(c, 32, 12, 32, 42);
    inked(c, 0.6);
  } else if (b === 'flamme') {
    flame(c, 32, 54, 44, 14);
    inked(c, 0.6);
  } else crossedBlades(c, k);
  c.restore();
  c.strokeStyle = GILT;
  c.lineWidth = 2;
  arch();
  c.stroke();
  const url = cv.toDataURL();
  iconCache.set(key, url);
  return url;
}
