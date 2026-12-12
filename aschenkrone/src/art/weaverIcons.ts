import type { SkillId } from '../data/skills';
import type { IconKind, Rarity } from '../items/types';
import { background, glowStroke, type Ctx } from './icons';
import { RARITY_COLOR, hex } from './palette';

// Canvas icons of the Lichtweberin: her five skills and her rods, staves and prisms.
// Light is pale gold with a white core, so it reads apart from the knight's ember orange.

const GOLD = '#f0c860';
const PALE = '#fff4d0';
const CORE = '#ffffff';

function ray(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, color: string, width: number, blur: number): void {
  glowStroke(ctx, color, width, blur);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function triangle(ctx: Ctx, cx: number, cy: number, r: number, rot: number): void {
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = rot + (i / 3) * Math.PI * 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

/** Skill glyphs of the weaver (called from `skillIcon`). */
export function drawWeaverSkill(ctx: Ctx, id: SkillId | 'potion'): void {
  switch (id) {
    case 'lichtnadel': {
      background(ctx, 64, '#2a2412');
      ray(ctx, 10, 54, 50, 14, GOLD, 4, 14);
      ray(ctx, 12, 52, 52, 12, CORE, 1.5, 6);
      ctx.shadowBlur = 0;
      ctx.fillStyle = CORE;
      ctx.beginPath();
      ctx.moveTo(56, 8);
      ctx.lineTo(46, 14);
      ctx.lineTo(50, 18);
      ctx.closePath();
      ctx.fill();
      for (const [x, y] of [[20, 50], [28, 46], [16, 40]]) {
        ctx.globalAlpha = 0.6;
        ctx.fillStyle = PALE;
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'sonnenstrahl': {
      background(ctx, 64, '#30280e');
      ray(ctx, 8, 32, 58, 32, GOLD, 14, 18);
      ray(ctx, 8, 32, 58, 32, PALE, 7, 10);
      ray(ctx, 8, 32, 58, 32, CORE, 2.5, 4);
      ctx.shadowBlur = 16;
      ctx.shadowColor = PALE;
      ctx.fillStyle = CORE;
      ctx.beginPath();
      ctx.arc(10, 32, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'lichtsprung': {
      background(ctx, 64, '#24200e');
      glowStroke(ctx, GOLD, 2.5, 8);
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(10, 52);
      ctx.quadraticCurveTo(26, 6, 46, 38);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ray(ctx, 46 + Math.cos(a) * 5, 40 + Math.sin(a) * 5, 46 + Math.cos(a) * 14, 40 + Math.sin(a) * 14, i % 2 ? PALE : GOLD, 2.5, 10);
      }
      ctx.shadowBlur = 14;
      ctx.fillStyle = CORE;
      ctx.beginPath();
      ctx.arc(46, 40, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'prismenkranz': {
      background(ctx, 64, '#1e1c2a');
      glowStroke(ctx, '#9a90d8', 2, 8);
      ctx.beginPath();
      ctx.arc(32, 32, 18, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i / 3) * Math.PI * 2;
        const x = 32 + Math.cos(a) * 18;
        const y = 32 + Math.sin(a) * 18;
        triangle(ctx, x, y, 8, a);
        ctx.shadowBlur = 12;
        ctx.shadowColor = '#e4e0ff';
        ctx.fillStyle = 'rgba(228,224,255,0.85)';
        ctx.fill();
        glowStroke(ctx, CORE, 1.2, 4);
        ctx.stroke();
      }
      ctx.shadowBlur = 10;
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.arc(32, 32, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'mittagsglut': {
      background(ctx, 64, '#3a2e10');
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const r1 = i % 2 ? 26 : 29;
        ray(ctx, 32 + Math.cos(a) * 15, 32 + Math.sin(a) * 15, 32 + Math.cos(a) * r1, 32 + Math.sin(a) * r1, i % 2 ? GOLD : PALE, 3, 10);
      }
      const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 13);
      g.addColorStop(0, CORE);
      g.addColorStop(0.6, PALE);
      g.addColorStop(1, GOLD);
      ctx.shadowBlur = 18;
      ctx.shadowColor = GOLD;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(32, 32, 12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default:
      break;
  }
}

function shade(c: number, k: number): string {
  const r = Math.min(255, Math.round(((c >> 16) & 255) * k));
  const g = Math.min(255, Math.round(((c >> 8) & 255) * k));
  const b = Math.min(255, Math.round((c & 255) * k));
  return `rgb(${r},${g},${b})`;
}

function crystal(ctx: Ctx, x: number, y: number, r: number, rarity: Rarity): void {
  const glow = rarity === 'common' ? PALE : hex(RARITY_COLOR[rarity]);
  ctx.save();
  ctx.shadowColor = glow;
  ctx.shadowBlur = rarity === 'common' ? 8 : 14;
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.4);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r * 1.1);
  ctx.lineTo(x - r, y);
  ctx.closePath();
  const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  g.addColorStop(0, CORE);
  g.addColorStop(0.5, PALE);
  g.addColorStop(1, glow);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

/** Item icons of the weaver's bases (called from `drawItem`). */
export function drawWeaverItem(ctx: Ctx, kind: IconKind, tint: number, rarity: Rarity): void {
  switch (kind) {
    case 'rod':
    case 'staff': {
      const long = kind === 'staff';
      ctx.save();
      ctx.translate(32, 32);
      ctx.rotate(-Math.PI / 4);
      const top = long ? -26 : -18;
      ctx.beginPath();
      ctx.moveTo(-2, top + 6);
      ctx.quadraticCurveTo(-3.5, 6, -2.5, 28);
      ctx.lineTo(2.5, 28);
      ctx.quadraticCurveTo(3.5, 6, 2, top + 6);
      ctx.closePath();
      ctx.fillStyle = shade(tint, 1.05);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // bands below the head, a grip wrap near the foot
      ctx.fillStyle = shade(0xb08d57, 1.1);
      ctx.fillRect(-3.5, top + 7, 7, 2.5);
      ctx.fillStyle = shade(0x5a3a24, 1);
      ctx.fillRect(-3, 12, 6, 8);
      if (long) {
        ctx.strokeStyle = shade(0xb08d57, 1.2);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-5, top + 6);
        ctx.quadraticCurveTo(-7, top - 2, 0, top - 6);
        ctx.moveTo(5, top + 6);
        ctx.quadraticCurveTo(7, top - 2, 0, top - 6);
        ctx.stroke();
      }
      crystal(ctx, 0, top + (long ? 0 : 2), long ? 5.5 : 4, rarity);
      ctx.restore();
      break;
    }
    case 'prism': {
      // a beam enters from the left and fans out on the right
      ray(ctx, 4, 40, 24, 36, PALE, 3, 8);
      ctx.shadowBlur = 0;
      const fan: [string, number][] = [['#ffd8d0', -10], [PALE, 0], ['#e4e0ff', 10]];
      for (const [c, dy] of fan) ray(ctx, 40, 34, 60, 34 + dy * 1.4, c, 2.5, 8);
      ctx.shadowBlur = 0;
      triangle(ctx, 32, 35, 17, -Math.PI / 2);
      const g = ctx.createLinearGradient(16, 18, 48, 50);
      g.addColorStop(0, shade(tint, 1.6));
      g.addColorStop(0.5, shade(tint, 1.05));
      g.addColorStop(1, shade(tint, 0.7));
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = g;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = rarity === 'common' ? 'rgba(255,255,255,0.7)' : hex(RARITY_COLOR[rarity]);
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ray(ctx, 32, 20, 26, 44, 'rgba(255,255,255,0.55)', 1.2, 0);
      ctx.shadowBlur = 0;
      break;
    }
    default:
      break;
  }
}
