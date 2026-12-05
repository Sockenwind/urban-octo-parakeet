import type { Game } from '../game/game';
import { T } from '../i18n/de';
import { chroniclerHasNews } from '../game/quests';
import type { CameraRig } from '../render/cameraRig';

const pt = { x: 0, y: 0, vis: false };

/** Names above the figures of the settlement (and the lift); a click talks to them. */
export class NameLabels {
  readonly el: HTMLDivElement;
  private items = new Map<number, HTMLDivElement>();
  private game: Game | null = null;

  constructor(private readonly onClick: (objId: number) => void) {
    this.el = document.createElement('div');
    this.el.className = 'labels names';
  }

  attach(g: Game): void {
    this.game = g;
    this.el.innerHTML = '';
    this.items.clear();
  }

  update(g: Game, cam: CameraRig, w: number, h: number, hoverObj: number): void {
    if (g !== this.game) this.attach(g);
    if (!g.inHub) {
      if (this.items.size) this.attach(g);
      return;
    }
    for (const o of g.objects) {
      if (o.kind !== 'npc' && o.kind !== 'exit') continue;
      let d = this.items.get(o.id);
      if (!d) {
        d = document.createElement('div');
        d.className = 'name-label ui-block';
        const n = o.npc ? T.npcs[o.npc] : null;
        d.innerHTML = n ? `<span>${n.name}</span><small>${n.title}</small>` : `<span>${T.lift.name}</span>`;
        const id = o.id;
        d.addEventListener('mousedown', (e) => {
          if (e.button !== 0) return;
          e.stopPropagation();
          this.onClick(id);
        });
        this.el.appendChild(d);
        this.items.set(o.id, d);
      }
      cam.project(o.x, o.kind === 'exit' ? 3.8 : 2.35, o.y, w, h, pt);
      // keep clear of the place name / shard count (top right), the HUD (bottom) and the screen edges
      const free = pt.vis && pt.y > 78 && pt.y < h - 150 && pt.x > 60 && pt.x < w - 60 && !(pt.x > w - 260 && pt.y < 110);
      d.style.display = free ? 'block' : 'none';
      d.classList.toggle('hover', o.id === hoverObj);
      d.classList.toggle('news', o.npc === 'chronistin' && chroniclerHasNews(g.progress));
      d.style.transform = `translate(${pt.x.toFixed(0)}px, ${pt.y.toFixed(0)}px) translate(-50%, -100%)`;
    }
  }
}
