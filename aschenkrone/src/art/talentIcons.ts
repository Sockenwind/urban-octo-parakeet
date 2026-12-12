import { TALENT_BY_ID, type TalentBranch, type TalentId } from '../data/talents';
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
  // the Light Weaver: white-gold focus, cool mirror glass, the rose of dawn
  brennpunkt: { ink: '#fff4d0', glow: '#f0c860', ground: '#2a2210', glass: ['#ffe8a0', '#e0b040', '#6a5014'] },
  spiegel: { ink: '#e4e0ff', glow: '#9a90d8', ground: '#1c1a2e', glass: ['#c8c0f0', '#7a70c0', '#34305a'] },
  morgenrot: { ink: '#ffd8d0', glow: '#f08a70', ground: '#2e1614', glass: ['#ffb8a0', '#e06a58', '#6a2420'] },
};
const EDGE = '#0b0908';
const LEAD = '#16110e';
const GILT = '#b08d57';


type WeaverBranch = 'brennpunkt' | 'spiegel' | 'morgenrot';
type Ctx = CanvasRenderingContext2D;

/** Signs of the Light Weaver's branches on a 64-unit square: a burning focus, a prism, the sun rising. */
const WEAVER_SIGN: Record<WeaverBranch, (c: Ctx) => void> = {
  brennpunkt: (c) => {
    c.beginPath();
    c.arc(32, 32, 9, 0, Math.PI * 2);
    inked(c, 0.7);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r0 = i % 2 ? 15 : 14;
      line(c, 32 + Math.cos(a) * r0, 32 + Math.sin(a) * r0, 32 + Math.cos(a) * (i % 2 ? 22 : 27), 32 + Math.sin(a) * (i % 2 ? 22 : 27));
    }
  },
  spiegel: (c) => {
    c.beginPath();
    c.moveTo(32, 12);
    c.lineTo(50, 46);
    c.lineTo(14, 46);
    c.closePath();
    inked(c, 0.55);
    line(c, 4, 34, 24, 30);
    for (let i = -1; i <= 1; i++) line(c, 40, 30 + i * 2, 60, 24 + i * 9);
  },
  morgenrot: (c) => {
    line(c, 8, 44, 56, 44);
    c.beginPath();
    c.arc(32, 44, 13, Math.PI, 0);
    c.closePath();
    inked(c, 0.65);
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + ((i + 1) / 6) * Math.PI;
      line(c, 32 + Math.cos(a) * 18, 44 + Math.sin(a) * 18, 32 + Math.cos(a) * 26, 44 + Math.sin(a) * 26);
    }
  },
};

/** The icon of a talent (glyph on the ground of its branch). */
export function talentIcon(id: TalentId, S = 96): string {
  const key = `talent:${id}:${S}`;
  const hit = iconCache.get(key);
  if (hit) return hit;
  const k = INK[TALENT_BY_ID[id].branch];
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
  } else if (b === 'zorn') crossedBlades(c, k);
  else WEAVER_SIGN[b as WeaverBranch](c);
  c.restore();
  c.strokeStyle = GILT;
  c.lineWidth = 2;
  arch();
  c.stroke();
  const url = cv.toDataURL();
  iconCache.set(key, url);
  return url;
}

/** The picture of a class at the class choice: the window of its first branch. */
export const classEmblem = (cls: 'ritter' | 'weberin'): string => branchEmblem(cls === 'ritter' ? 'bollwerk' : 'spiegel', 3);
