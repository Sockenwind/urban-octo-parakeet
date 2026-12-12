import type { Input } from '../core/input';
import type { Game } from '../game/game';
import { canInteract } from '../game/entities';
import { CLASSES } from '../data/classes';
import type { GameView } from '../render/gameView';

export interface UiHooks {
  /** Drop id whose label is under the mouse (labels are DOM elements). */
  hoverDropLabel: number;
  /** Any panel blocks clicks into the world. */
  blocking: boolean;
}

const pt = { x: 0, y: 0, vis: false };

/** Translates raw input + hover into game intents and skill commands. */
export class Controller {
  ground = { x: 0, y: 0 };
  private wasLeft = false;

  constructor(
    private readonly input: Input,
    private readonly game: () => Game,
    private readonly view: GameView,
  ) {}

  /** Compute what is under the cursor. */
  updateHover(ui: UiHooks): void {
    const g = this.game();
    const v = this.view;
    const inp = this.input;
    const w = v.core.width;
    const h = v.core.height;
    const gp = v.cam.screenToGround(inp.mouseX, inp.mouseY, w, h);
    if (gp) this.ground = gp;
    v.hover.enemy = 0;
    v.hover.obj = 0;
    v.hover.drop = ui.hoverDropLabel;
    if (inp.overUi || ui.blocking) return;
    // enemies: screen distance to projected body centre
    let best = 0;
    let bd = Infinity;
    for (const ev of v.actors.enemies.values()) {
      const e = g.enemyById(ev.id);
      if (!e || !e.alive || e.state === 'spawn') continue;
      const hgt = e.def.height * (e.elite ? 1.15 : 1);
      v.cam.project(ev.x, hgt * 0.5, ev.y, w, h, pt);
      if (!pt.vis) continue;
      const rad = 26 + e.def.radius * 38 + (e.boss ? 40 : 0);
      const dx = (pt.x - inp.mouseX) / rad;
      const dy = (pt.y - inp.mouseY) / (rad + hgt * 14);
      const d = dx * dx + dy * dy;
      if (d < 1 && d < bd) {
        bd = d;
        best = e.id;
      }
    }
    v.hover.enemy = best;
    if (best) return;
    if (!v.hover.drop) {
      let bdd = 26 * 26;
      for (const d of g.drops) {
        v.cam.project(d.x, 0.35, d.y, w, h, pt);
        const dd = (pt.x - inp.mouseX) ** 2 + (pt.y - inp.mouseY) ** 2;
        if (dd < bdd) {
          bdd = dd;
          v.hover.drop = d.id;
        }
      }
    }
    if (v.hover.drop) return;
    let bo = 48 * 48;
    for (const o of g.objects) {
      if (!canInteract(o)) continue;
      v.cam.project(o.x, o.kind === 'exit' ? 1.2 : o.kind === 'npc' ? 1.1 : o.kind === 'page' ? 0.2 : o.kind === 'rune' ? 0.6 : 0.7, o.y, w, h, pt);
      const dd = (pt.x - inp.mouseX) ** 2 + (pt.y - inp.mouseY) ** 2;
      if (dd < bo) {
        bo = dd;
        v.hover.obj = o.id;
      }
    }
  }

  /** Issue commands; called once per rendered frame. */
  apply(ui: UiHooks): void {
    const g = this.game();
    const inp = this.input;
    const v = this.view;
    if (g.mode !== 'play' || g.hero.dead) {
      this.wasLeft = inp.left;
      g.hero.beam = false;
      return;
    }
    const gp = this.ground;
    const blocked = ui.blocking || inp.overUi;
    // left mouse: move / attack / pick up / interact
    // (leftPressed also counts: a quick click may press and release within one frame)
    const leftActive = inp.left || inp.leftPressed;
    if (leftActive && !blocked) {
      const fresh = inp.leftPressed || !this.wasLeft;
      const it = g.intent;
      if (inp.shift) {
        g.setIntent({ kind: 'attackAt', x: gp.x, y: gp.y });
      } else if (fresh) {
        if (v.hover.enemy) g.setIntent({ kind: 'attack', targetId: v.hover.enemy, held: true });
        else if (v.hover.drop) g.setIntent({ kind: 'pickup', dropId: v.hover.drop });
        else if (v.hover.obj) g.setIntent({ kind: 'interact', objId: v.hover.obj });
        else g.setIntent({ kind: 'move', x: gp.x, y: gp.y });
      } else if (it.kind === 'move') {
        g.setIntent({ kind: 'move', x: gp.x, y: gp.y });
      } else if (it.kind === 'none' && !v.hover.enemy) {
        g.setIntent({ kind: 'move', x: gp.x, y: gp.y });
      }
    } else if (!leftActive && g.intent.kind === 'attack' && g.intent.held) {
      g.setIntent({ kind: 'attack', targetId: g.intent.targetId, held: false });
    }
    this.wasLeft = inp.left;
    // full-screen overlays (pause, death …) block everything
    if (ui.blocking) {
      g.hero.beam = false;
      return;
    }
    const target = v.hover.enemy;
    // the skill bar of the class: left mouse, right mouse, 1, 2, 3, space
    const bar = CLASSES[g.hero.cls].bar;
    const h = g.hero;
    // the mouse button only counts outside of UI elements …
    const right = (inp.right || inp.rightPressed) && !inp.overUi;
    if (bar[1] === 'sonnenstrahl') {
      // the beam burns while the button is held, aimed at the cursor (or the enemy under it)
      const e = target ? g.enemyById(target) : undefined;
      h.beam = right;
      h.beamX = e?.alive ? e.x : gp.x;
      h.beamY = e?.alive ? e.y : gp.y;
      if (inp.rightPressed && !inp.overUi) g.queueSkill(bar[1], gp.x, gp.y, target);
    } else if (right) g.queueSkill(bar[1], gp.x, gp.y, target);
    // … but keyboard shortcuts must work wherever the mouse happens to be
    if (inp.wasPressed('Digit1')) g.queueSkill(bar[2], gp.x, gp.y, target);
    if (inp.wasPressed('Digit2')) g.queueSkill(bar[3], gp.x, gp.y, target);
    if (inp.wasPressed('Digit3')) g.queueSkill(bar[4], gp.x, gp.y, target);
    if (inp.wasPressed('Space')) g.queueSkill(bar[5], gp.x, gp.y, 0);
    if (inp.wasPressed('KeyQ')) g.drinkPotion();
  }
}
