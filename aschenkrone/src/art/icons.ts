import type { SkillId } from '../data/skills';
import { seededRandom } from './noise';
import { drawWeaverSkill } from './weaverIcons';


export type Ctx = CanvasRenderingContext2D;

export const iconCache = new Map<string, string>();

export function canvas(size: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')!];
}

export function glowStroke(ctx: Ctx, color: string, width: number, blur: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

export function background(ctx: Ctx, S: number, tint: string): void {
  const g = ctx.createRadialGradient(S / 2, S * 0.55, 2, S / 2, S / 2, S * 0.7);
  g.addColorStop(0, tint);
  g.addColorStop(1, '#0b0908');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
}

/** Skill icons: glowing glyphs on a dark ground. Returns a data URL. */
export function skillIcon(id: SkillId | 'potion', S = 64): string {
  const key = 'skill:' + id;
  const hit = iconCache.get(key);
  if (hit) return hit;
  const [c, ctx] = canvas(S);
  const m = S / 64;
  ctx.scale(m, m);
  switch (id) {
    case 'glutschlag': {
      background(ctx, 64, '#3a1a0a');
      glowStroke(ctx, '#ff9a3a', 5, 12);
      ctx.beginPath();
      ctx.arc(18, 50, 38, -1.45, -0.15);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#c8ccd0';
      ctx.beginPath();
      ctx.moveTo(14, 50);
      ctx.lineTo(48, 16);
      ctx.lineTo(52, 12);
      ctx.lineTo(50, 18);
      ctx.lineTo(17, 53);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b08d57';
      ctx.fillRect(10, 46, 12, 4);
      ctx.save();
      ctx.translate(16, 48);
      ctx.rotate(-Math.PI / 4);
      ctx.fillRect(-7, -2, 14, 4);
      ctx.restore();
      break;
    }
    case 'flammenwirbel': {
      background(ctx, 64, '#40180a');
      for (let k = 0; k < 3; k++) {
        glowStroke(ctx, ['#ff7a1a', '#ffb347', '#ffe2a8'][k], 4 - k, 10);
        ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const a = i / 10 + k * 2.1;
          const r = 4 + i * 0.42;
          const x = 32 + Math.cos(a) * r;
          const y = 32 + Math.sin(a) * r * 0.8;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      break;
    }
    case 'schildsturm': {
      background(ctx, 64, '#2a1c12');
      glowStroke(ctx, '#ffb347', 3, 8);
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(6, 18 + i * 9);
        ctx.lineTo(22 - i * 2, 18 + i * 9);
        ctx.stroke();
      }
      ctx.shadowBlur = 6;
      ctx.fillStyle = '#6a4a30';
      ctx.strokeStyle = '#b8bec4';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(26, 12);
      ctx.lineTo(56, 12);
      ctx.lineTo(56, 34);
      ctx.quadraticCurveTo(56, 50, 41, 58);
      ctx.quadraticCurveTo(26, 50, 26, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff7a1a';
      ctx.shadowColor = '#ff7a1a';
      ctx.shadowBlur = 10;
      ctx.fillRect(39, 18, 4, 30);
      break;
    }
    case 'aschenschrei': {
      background(ctx, 64, '#2a1410');
      for (let i = 0; i < 4; i++) {
        glowStroke(ctx, i % 2 ? '#ff9a3a' : '#c2410c', 3, 8);
        ctx.beginPath();
        ctx.arc(14, 32, 10 + i * 10, -0.8, 0.8);
        ctx.stroke();
      }
      ctx.fillStyle = '#e8dcc0';
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(12, 32, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1a0e0a';
      ctx.beginPath();
      ctx.ellipse(14, 34, 3, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'glutnova': {
      background(ctx, 64, '#5a240a');
      const rnd = seededRandom(9);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = i % 2 ? 26 : 18 + rnd() * 6;
        glowStroke(ctx, i % 2 ? '#ffb347' : '#ff7a1a', 3, 10);
        ctx.beginPath();
        ctx.moveTo(32 + Math.cos(a) * 7, 32 + Math.sin(a) * 7);
        ctx.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
        ctx.stroke();
      }
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 11);
      g.addColorStop(0, '#fff2d0');
      g.addColorStop(1, 'rgba(255,122,26,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(32, 32, 11, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'rolle': {
      background(ctx, 64, '#1e1a16');
      glowStroke(ctx, '#d8cdb5', 4, 6);
      ctx.beginPath();
      ctx.arc(30, 34, 16, Math.PI * 0.9, Math.PI * 2.35);
      ctx.stroke();
      ctx.fillStyle = '#d8cdb5';
      ctx.beginPath();
      ctx.moveTo(44, 46);
      ctx.lineTo(54, 40);
      ctx.lineTo(50, 54);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'potion': {
      background(ctx, 64, '#2a0a0c');
      ctx.fillStyle = '#5a4a3a';
      ctx.fillRect(27, 8, 10, 6);
      ctx.fillStyle = 'rgba(200,210,220,0.25)';
      ctx.strokeStyle = '#c8c0b0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(28, 14);
      ctx.lineTo(36, 14);
      ctx.lineTo(36, 24);
      ctx.quadraticCurveTo(52, 30, 50, 44);
      ctx.quadraticCurveTo(48, 58, 32, 58);
      ctx.quadraticCurveTo(16, 58, 14, 44);
      ctx.quadraticCurveTo(12, 30, 28, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.clip();
      const g = ctx.createLinearGradient(0, 30, 0, 58);
      g.addColorStop(0, '#d8262a');
      g.addColorStop(1, '#6e0f12');
      ctx.fillStyle = g;
      ctx.fillRect(10, 34, 44, 26);
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(20, 38, 3, 10);
      break;
    }
    default:
      drawWeaverSkill(ctx, id);
  }
  const url = c.toDataURL();
  iconCache.set(key, url);
  return url;
}

export { itemIcon } from './itemIcons';
