import type { Game } from '../game/game';
import type { GameView } from '../render/gameView';

export class DebugOverlay {
  readonly el: HTMLDivElement;
  private frames = 0;
  private acc = 0;
  private fps = 0;

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'debug';
  }

  update(dt: number, g: Game, v: GameView): void {
    this.frames++;
    this.acc += dt;
    if (this.acc >= 0.5) {
      this.fps = this.frames / this.acc;
      this.frames = 0;
      this.acc = 0;
    }
    const info = v.info;
    const alive = g.enemies.filter((e) => e.alive).length;
    this.el.textContent =
      `FPS ${this.fps.toFixed(0)}  Draw Calls ${info.calls}  Dreiecke ${info.triangles}\n` +
      `Gegner ${alive}  Partikel ${v.particles.alive}  Seed ${g.seed}  Ebene ${g.floor}\n` +
      `Glut ${g.hero.glut.toFixed(1)}  Radius ${g.lantern.toFixed(1)} m  Zustand ${g.glutState}\n` +
      `Held ${g.hero.x.toFixed(1)}, ${g.hero.y.toFixed(1)}  ${g.god ? 'GOTTMODUS' : ''}\n` +
      `[G] Gott [L] Beute [K] Töten [N] Ebene [F] Flussfeld [+/-] Glut`;
  }
}
