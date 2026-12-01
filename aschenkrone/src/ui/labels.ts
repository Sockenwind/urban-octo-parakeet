import type { Game } from '../game/game';
import type { CameraRig } from '../render/cameraRig';

const pt = { x: 0, y: 0, vis: false };

/** Item names floating above loot on the ground. Alt shows all of them. */
export class LootLabels {
  readonly el: HTMLDivElement;
  private pool: HTMLDivElement[] = [];
  hover = 0;

  constructor(private readonly onPick: (dropId: number) => void) {
    this.el = document.createElement('div');
    this.el.className = 'labels';
  }

  private get(i: number): HTMLDivElement {
    let d = this.pool[i];
    if (!d) {
      d = document.createElement('div');
      d.className = 'loot-label ui-block';
      d.addEventListener('mouseenter', () => (this.hover = Number(d!.dataset.id)));
      d.addEventListener('mouseleave', () => {
        if (this.hover === Number(d!.dataset.id)) this.hover = 0;
      });
      d.addEventListener('mousedown', (e) => {
        if (e.button === 0) {
          e.stopPropagation();
          this.onPick(Number(d!.dataset.id));
        }
      });
      this.el.appendChild(d);
      this.pool.push(d);
    }
    return d;
  }

  update(g: Game, cam: CameraRig, w: number, h: number, showAll: boolean, hoverDrop: number): void {
    const hero = g.hero;
    const items: { id: number; x: number; y: number; name: string; r: string }[] = [];
    for (const d of g.drops) {
      const dist = Math.hypot(d.x - hero.x, d.y - hero.y);
      const show = showAll || d.id === hoverDrop || d.id === this.hover || (d.item.rarity !== 'common' && dist < 11);
      if (!show) continue;
      cam.project(d.x, 0.75, d.y, w, h, pt);
      if (!pt.vis) continue;
      items.push({ id: d.id, x: pt.x, y: pt.y, name: d.item.name, r: d.item.rarity });
    }
    // avoid overlapping labels: push later ones upwards
    items.sort((a, b) => b.y - a.y);
    const placed: { x: number; y: number }[] = [];
    for (const it of items) {
      let y = it.y;
      for (let k = 0; k < 8; k++) {
        const clash = placed.some((p) => Math.abs(p.x - it.x) < 130 && Math.abs(p.y - y) < 20);
        if (!clash) break;
        y -= 21;
      }
      placed.push({ x: it.x, y });
      it.y = y;
    }
    let i = 0;
    for (const it of items) {
      const d = this.get(i++);
      d.style.display = 'block';
      d.dataset.id = String(it.id);
      if (d.textContent !== it.name) d.textContent = it.name;
      d.className = `loot-label ui-block r-${it.r}${it.id === hoverDrop || it.id === this.hover ? ' hover' : ''}`;
      d.style.transform = `translate(${it.x.toFixed(0)}px, ${it.y.toFixed(0)}px) translate(-50%, -100%)`;
    }
    for (; i < this.pool.length; i++) this.pool[i].style.display = 'none';
    if (this.hover && !items.some((x) => x.id === this.hover)) this.hover = 0;
  }
}
