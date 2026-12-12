import { BASE_BY_ID } from '../data/bases';
import type { IconKind, Item, Rarity } from '../items/types';
import { canvas, iconCache, type Ctx } from './icons';
import { seededRandom } from './noise';
import { RARITY_COLOR, hex } from './palette';
import { drawWeaverItem } from './weaverIcons';

// ------------------------------------------------------------------ item icons


function shade(c: number, k: number): string {
  const r = Math.min(255, Math.round(((c >> 16) & 255) * k));
  const g = Math.min(255, Math.round(((c >> 8) & 255) * k));
  const b = Math.min(255, Math.round((c & 255) * k));
  return `rgb(${r},${g},${b})`;
}

function metalGrad(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, base: number): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, shade(base, 1.55));
  g.addColorStop(0.45, shade(base, 1.0));
  g.addColorStop(0.55, shade(base, 0.7));
  g.addColorStop(1, shade(base, 1.2));
  return g;
}

function poly(ctx: Ctx, pts: number[][], fill: string | CanvasGradient, stroke = 'rgba(0,0,0,0.75)'): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function inlay(ctx: Ctx, rarity: Rarity, draw: () => void): void {
  if (rarity === 'common') return;
  ctx.save();
  const c = hex(RARITY_COLOR[rarity]);
  ctx.strokeStyle = c;
  ctx.fillStyle = c;
  ctx.shadowColor = c;
  ctx.shadowBlur = rarity === 'unique' ? 10 : 6;
  ctx.lineWidth = 2;
  draw();
  ctx.restore();
}

function drawItem(ctx: Ctx, kind: IconKind, tint: number, rarity: Rarity, rnd: () => number): void {
  const wood = 0x6a4a30;
  const leather = 0x5a3a24;
  const brass = 0xb08d57;
  switch (kind) {
    case 'shortsword': {
      ctx.save();
      ctx.translate(32, 32);
      ctx.rotate(-Math.PI / 4);
      poly(ctx, [[-4, -26], [4, -26], [4, 10], [0, 16], [-4, 10]].map(([x, y]) => [x, y - 2]), metalGrad(ctx, -4, 0, 4, 0, tint));
      inlay(ctx, rarity, () => ctx.fillRect(-1, -24, 2, 26));
      poly(ctx, [[-12, 8], [12, 8], [12, 12], [-12, 12]].map(([x, y]) => [x, y + 6]), shade(brass, 1));
      poly(ctx, [[-2.5, 18], [2.5, 18], [2.5, 28], [-2.5, 28]], shade(leather, 1));
      ctx.beginPath();
      ctx.arc(0, 30, 4, 0, Math.PI * 2);
      ctx.fillStyle = shade(brass, 1.1);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'axe': {
      ctx.save();
      ctx.translate(32, 32);
      ctx.rotate(-Math.PI / 5);
      poly(ctx, [[-2.5, -24], [2.5, -24], [2.5, 28], [-2.5, 28]], shade(wood, 1.1));
      poly(ctx, [[2, -22], [20, -30], [24, -14], [20, 2], [2, -8]], metalGrad(ctx, 2, -30, 24, 2, tint));
      inlay(ctx, rarity, () => {
        ctx.beginPath();
        ctx.moveTo(21, -27);
        ctx.quadraticCurveTo(26, -14, 21, -1);
        ctx.stroke();
      });
      poly(ctx, [[-4, -20], [4, -20], [4, -12], [-4, -12]], shade(0x4a4e53, 1));
      ctx.restore();
      break;
    }
    case 'mace': {
      ctx.save();
      ctx.translate(32, 32);
      ctx.rotate(-Math.PI / 4);
      poly(ctx, [[-2.5, -10], [2.5, -10], [2.5, 28], [-2.5, 28]], shade(leather, 1.1));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        poly(ctx, [[0, -18], [Math.cos(a) * 13, -18 + Math.sin(a) * 9], [Math.cos(a + 0.5) * 7, -18 + Math.sin(a + 0.5) * 6]], metalGrad(ctx, -12, -28, 12, -8, tint));
      }
      ctx.beginPath();
      ctx.arc(0, -18, 6, 0, Math.PI * 2);
      ctx.fillStyle = shade(tint, 0.9);
      ctx.fill();
      inlay(ctx, rarity, () => {
        ctx.beginPath();
        ctx.arc(0, -18, 3, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
      break;
    }
    case 'hammer': {
      ctx.save();
      ctx.translate(32, 32);
      ctx.rotate(-Math.PI / 4);
      poly(ctx, [[-2.5, -14], [2.5, -14], [2.5, 30], [-2.5, 30]], shade(wood, 1.1));
      poly(ctx, [[-15, -28], [15, -28], [15, -12], [-15, -12]], metalGrad(ctx, -15, -28, 15, -12, tint));
      poly(ctx, [[-16, -22], [16, -22], [16, -18], [-16, -18]], shade(0x4a4e53, 1));
      inlay(ctx, rarity, () => ctx.fillRect(-12, -27, 24, 2.5));
      ctx.restore();
      break;
    }
    case 'helm':
    case 'pothelm': {
      if (kind === 'helm') {
        poly(ctx, [[12, 40], [52, 40], [56, 46], [8, 46]], shade(tint, 0.9));
        ctx.beginPath();
        ctx.ellipse(32, 40, 18, 22, 0, Math.PI, 0);
        ctx.fillStyle = metalGrad(ctx, 14, 18, 50, 40, tint);
        ctx.fill();
        ctx.stroke();
        poly(ctx, [[27, 22], [37, 22], [37, 32], [27, 32]], shade(0x4a4e53, 1));
        ctx.beginPath();
        ctx.arc(32, 27, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = rarity === 'common' ? '#3a3630' : '#ffb347';
        ctx.fill();
      } else {
        poly(ctx, [[16, 14], [48, 14], [50, 52], [14, 52]], metalGrad(ctx, 14, 0, 50, 0, tint));
        poly(ctx, [[14, 10], [50, 10], [48, 16], [16, 16]], shade(tint, 1.3));
        poly(ctx, [[18, 30], [46, 30], [46, 34], [18, 34]], '#120c08');
        poly(ctx, [[30, 34], [34, 34], [34, 48], [30, 48]], '#120c08');
      }
      inlay(ctx, rarity, () => {
        ctx.beginPath();
        ctx.moveTo(32, 12);
        ctx.lineTo(32, 20);
        ctx.stroke();
      });
      break;
    }
    case 'chest':
    case 'mail':
    case 'plate': {
      const body = [[18, 12], [26, 10], [32, 14], [38, 10], [46, 12], [56, 22], [50, 30], [46, 26], [46, 54], [18, 54], [18, 26], [14, 30], [8, 22]];
      poly(ctx, body, kind === 'plate' ? metalGrad(ctx, 10, 10, 54, 54, tint) : shade(tint, 1.05));
      if (kind === 'mail') {
        ctx.fillStyle = shade(tint, 0.6);
        for (let y = 18; y < 52; y += 4) for (let x = 20; x < 46; x += 4) if (((x + y) / 4) % 2 === 0) ctx.fillRect(x, y, 2, 2);
      } else if (kind === 'plate') {
        ctx.strokeStyle = shade(tint, 0.55);
        ctx.lineWidth = 2;
        for (const y of [30, 38, 46]) {
          ctx.beginPath();
          ctx.moveTo(19, y);
          ctx.quadraticCurveTo(32, y + 4, 45, y);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = shade(tint, 0.6);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(32, 16);
        ctx.lineTo(32, 52);
        ctx.stroke();
        poly(ctx, [[18, 40], [46, 40], [46, 44], [18, 44]], shade(0x2a1a10, 1));
      }
      inlay(ctx, rarity, () => {
        ctx.beginPath();
        ctx.moveTo(26, 22);
        ctx.lineTo(32, 28);
        ctx.lineTo(38, 22);
        ctx.stroke();
      });
      break;
    }
    case 'boots':
    case 'ironboots': {
      const fill = kind === 'ironboots' ? metalGrad(ctx, 0, 10, 0, 54, tint) : shade(tint, 1.1);
      poly(ctx, [[14, 10], [30, 10], [30, 40], [44, 42], [50, 48], [50, 54], [12, 54], [12, 40]], fill);
      poly(ctx, [[12, 50], [50, 50], [50, 54], [12, 54]], shade(0x1e140c, 1));
      poly(ctx, [[13, 10], [31, 10], [31, 15], [13, 15]], shade(tint, 0.7));
      inlay(ctx, rarity, () => {
        ctx.beginPath();
        ctx.moveTo(16, 24);
        ctx.lineTo(28, 24);
        ctx.stroke();
      });
      break;
    }
    case 'ring': {
      ctx.lineWidth = 6;
      ctx.strokeStyle = metalGrad(ctx, 14, 18, 50, 54, tint);
      ctx.beginPath();
      ctx.ellipse(32, 38, 15, 13, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.stroke();
      const gems = ['#c8202a', '#3a7cff', '#3ac86a', '#ffd84a', '#b07cff', '#ff7a1a'];
      const gem = rarity === 'common' ? '#5a5048' : gems[Math.floor(rnd() * gems.length)];
      ctx.save();
      ctx.shadowColor = gem;
      ctx.shadowBlur = rarity === 'common' ? 0 : 10;
      poly(ctx, [[32, 14], [40, 22], [32, 30], [24, 22]], gem);
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(29, 18, 3, 3);
      break;
    }
    case 'lantern': {
      ctx.strokeStyle = shade(tint, 1);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(32, 10, 5, Math.PI, 0);
      ctx.stroke();
      poly(ctx, [[22, 14], [42, 14], [46, 20], [18, 20]], shade(tint, 1.1));
      const g = ctx.createRadialGradient(32, 38, 1, 32, 38, 16);
      const fc = rarity === 'common' ? '#ff9a3a' : hex(RARITY_COLOR[rarity]);
      g.addColorStop(0, '#fff2d0');
      g.addColorStop(0.4, fc);
      g.addColorStop(1, 'rgba(40,20,10,0.6)');
      poly(ctx, [[20, 20], [44, 20], [44, 52], [20, 52]], g, shade(tint, 0.9));
      ctx.strokeStyle = shade(tint, 0.8);
      ctx.lineWidth = 2;
      for (const x of [26, 32, 38]) {
        ctx.beginPath();
        ctx.moveTo(x, 20);
        ctx.lineTo(x, 52);
        ctx.stroke();
      }
      poly(ctx, [[16, 52], [48, 52], [44, 58], [20, 58]], shade(tint, 1.1));
      break;
    }
    case 'round':
    case 'kite':
    case 'tower': {
      // face first (wood or plate in the base colour), then rim, bands and boss
      const iron = 0x55585c;
      const outline =
        kind === 'round'
          ? Array.from({ length: 6 }, (_, i) => [32 + Math.sin((i / 6) * Math.PI * 2) * 25, 33 - Math.cos((i / 6) * Math.PI * 2) * 25])
          : kind === 'kite'
            ? [[32, 6], [52, 12], [50, 34], [32, 60], [14, 34], [12, 12]]
            : [[14, 6], [50, 6], [50, 56], [32, 60], [14, 56]];
      poly(ctx, outline, shade(iron, 1));
      const inner = outline.map(([x, y]) => [32 + (x - 32) * 0.84, 33 + (y - 33) * 0.86]);
      poly(ctx, inner, kind === 'round' ? shade(tint, 1.05) : metalGrad(ctx, 12, 8, 52, 58, tint), 'rgba(0,0,0,0.4)');
      if (kind === 'round') for (const x of [24, 32, 40]) poly(ctx, [[x - 0.6, 13], [x + 0.6, 13], [x + 0.6, 53], [x - 0.6, 53]], shade(tint, 0.7), 'rgba(0,0,0,0)');
      if (kind !== 'round') poly(ctx, [[14, 20], [50, 20], [50, 24], [14, 24]], shade(iron, 1.2));
      if (kind === 'tower') poly(ctx, [[16, 44], [48, 44], [48, 48], [16, 48]], shade(iron, 1.2));
      ctx.beginPath();
      ctx.arc(32, kind === 'kite' ? 22 : 33, 5, 0, Math.PI * 2);
      ctx.fillStyle = shade(brass, 1.15);
      ctx.fill();
      ctx.stroke();
      inlay(ctx, rarity, () => {
        ctx.beginPath();
        ctx.moveTo(32, kind === 'kite' ? 30 : 40);
        ctx.lineTo(32, kind === 'round' ? 52 : 54);
        ctx.stroke();
      });
      break;
    }
    case 'potion':
      break;
    default:
      drawWeaverItem(ctx, kind, tint, rarity);
  }
}

/** Procedural item icon (data URL, cached per item). */
export function itemIcon(item: Item, S = 64): string {
  const key = `item:${item.uid}:${S}`;
  const hit = iconCache.get(key);
  if (hit) return hit;
  const base = BASE_BY_ID[item.base];
  const [c, ctx] = canvas(S);
  ctx.scale(S / 64, S / 64);
  const tints: Record<Rarity, string> = { common: '#1a1614', magic: '#121a30', rare: '#2a2410', unique: '#3a1a08' };
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 44);
  g.addColorStop(0, tints[item.rarity]);
  g.addColorStop(1, '#070605');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const rnd = seededRandom(item.seed || 1);
  const hue = 0.9 + rnd() * 0.2;
  const t = base.tint;
  const tint = (Math.min(255, ((t >> 16) & 255) * hue) << 16) | (Math.min(255, ((t >> 8) & 255) * hue) << 8) | Math.min(255, (t & 255) * hue);
  drawItem(ctx, base.icon, tint, item.rarity, rnd);
  const url = c.toDataURL();
  iconCache.set(key, url);
  return url;
}
