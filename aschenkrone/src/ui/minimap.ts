import { RARITY_COLOR, hex } from '../art/palette';
import type { Game } from '../game/game';
import { FLOOR, WALL } from '../world/tilemap';

const PX = 4;

/** Explored-tiles minimap, rotated 45° to match the camera. Tab shows a large overlay. */
export class Minimap {
  readonly el: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private base: HTMLCanvasElement;
  private bctx: CanvasRenderingContext2D;
  private ver = -1;
  private layoutRef: unknown = null;
  private lastBuild = 0;
  big = false;

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'minimap';
    this.canvas = document.createElement('canvas');
    this.el.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d')!;
    this.base = document.createElement('canvas');
    this.bctx = this.base.getContext('2d')!;
    this.setBig(false);
  }

  setBig(b: boolean): void {
    this.big = b;
    this.el.classList.toggle('big', b);
    const size = b ? 560 : 176;
    this.canvas.width = this.canvas.height = size;
  }

  private rebuild(g: Game): void {
    const map = g.map;
    const fog = g.fog;
    if (this.base.width !== map.w * PX) {
      this.base.width = map.w * PX;
      this.base.height = map.h * PX;
    }
    const c = this.bctx;
    c.clearRect(0, 0, this.base.width, this.base.height);
    for (let y = 0; y < map.h; y++)
      for (let x = 0; x < map.w; x++) {
        if (!fog.isExplored(x, y)) continue;
        const v = map.get(x, y);
        if (v === WALL) continue;
        c.fillStyle = v === FLOOR ? 'rgba(150,132,108,0.55)' : 'rgba(150,132,108,0.35)';
        c.fillRect(x * PX, y * PX, PX, PX);
      }
    // walls bordering explored floor
    c.fillStyle = 'rgba(214,186,140,0.9)';
    for (let y = 0; y < map.h; y++)
      for (let x = 0; x < map.w; x++) {
        if (map.get(x, y) !== WALL) continue;
        let near = false;
        for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) if (map.get(x + dx, y + dy) !== WALL && fog.isExplored(x + dx, y + dy)) near = true;
        if (near) c.fillRect(x * PX + 1, y * PX + 1, PX - 2, PX - 2);
      }
  }

  update(g: Game): void {
    const now = performance.now();
    if (this.layoutRef !== g.layout || (this.ver !== g.fog.version && now - this.lastBuild > 200)) {
      this.lastBuild = now;
      this.layoutRef = g.layout;
      this.ver = g.fog.version;
      this.rebuild(g);
    }
    const ctx = this.ctx;
    const S = this.canvas.width;
    const h = g.hero;
    ctx.clearRect(0, 0, S, S);
    ctx.save();
    ctx.translate(S / 2, S / 2);
    ctx.rotate(Math.PI / 4);
    const zoom = this.big ? Math.min(2.2, (S * 0.68) / (g.map.w * PX)) * 1.0 : 0.9;
    ctx.scale(zoom, zoom);
    if (this.big) ctx.translate((-g.map.w * PX) / 2, (-g.map.h * PX) / 2);
    else ctx.translate(-h.x * PX, -h.y * PX);
    ctx.drawImage(this.base, 0, 0);
    const dot = (x: number, y: number, r: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x * PX, y * PX, r / zoom, 0, Math.PI * 2);
      ctx.fill();
    };
    for (const o of g.objects) {
      if (!g.fog.isExplored(Math.floor(o.x), Math.floor(o.y))) continue;
      if (o.kind === 'brazier') dot(o.x, o.y, 3.2, o.active ? '#ff8a2a' : '#5a4030');
      else if (o.kind === 'exit') {
        ctx.fillStyle = '#ffd27a';
        const s = 5 / zoom;
        ctx.fillRect(o.x * PX - s, o.y * PX - s, s * 2, s * 2);
      } else if (o.kind === 'chest' && !o.active) dot(o.x, o.y, 2.6, '#d8b26a');
      else if (o.kind === 'page' && !o.active) dot(o.x, o.y, 2.4, '#efe2c0');
      else if (o.kind === 'rune' && !o.active) dot(o.x, o.y, 2.6, '#ff9a3a');
    }
    for (const d of g.drops) if (d.item.rarity !== 'common') dot(d.x, d.y, 2, hex(RARITY_COLOR[d.item.rarity]));
    for (const e of g.enemies) {
      if (!e.alive) continue;
      if (e.boss && g.fog.isExplored(Math.floor(e.x), Math.floor(e.y))) dot(e.x, e.y, 5, '#ff3a2a');
      else if (e.inLight && Math.hypot(e.x - h.x, e.y - h.y) < g.lantern) dot(e.x, e.y, 1.8, '#d84a3a');
    }
    dot(h.x, h.y, 3.6, '#ffffff');
    ctx.restore();
  }
}
