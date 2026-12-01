import type { AppConfig } from '../core/config';
import { Input } from '../core/input';
import { FixedLoop } from '../core/loop';
import { Game } from '../game/game';
import { GameView } from '../render/gameView';
import { Controller } from './controller';

export class GameApp {
  game: Game;
  readonly view: GameView;
  readonly input: Input;
  readonly controller: Controller;
  readonly loop: FixedLoop;
  paused = false;

  constructor(
    readonly cfg: AppConfig,
    canvas: HTMLCanvasElement,
  ) {
    this.input = new Input(canvas);
    this.view = new GameView(canvas, cfg.quality);
    const seed = cfg.seed ?? (Math.random() * 2 ** 32) >>> 0;
    this.game = this.createGame(seed, cfg.floor);
    this.controller = new Controller(this.input, () => this.game, this.view);
    window.addEventListener('resize', () => this.view.core.resize());
    this.loop = new FixedLoop(1 / 60, (dt) => this.step(dt), (a, fdt) => this.render(a, fdt));
  }

  createGame(seed: number, floor: number): Game {
    const g = new Game(seed);
    g.startFloor(floor);
    this.view.attach(g);
    return g;
  }

  start(): void {
    this.loop.start();
  }

  /** Render a frame and read back the centre pixel (used by the smoke test). */
  sampleCenter(): number[] {
    const core = this.view.core;
    this.view.frame(1, 0);
    const gl = core.renderer.getContext();
    const px = new Uint8Array(4);
    gl.readPixels(Math.floor(gl.drawingBufferWidth / 2), Math.floor(gl.drawingBufferHeight / 2), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return Array.from(px);
  }

  private step(dt: number): void {
    if (this.paused) return;
    this.game.step(dt);
  }

  private render(alpha: number, dt: number): void {
    const inp = this.input;
    const g = this.game;
    const hooks = { hoverDropLabel: 0, blocking: this.paused };
    this.controller.updateHover(hooks);
    this.controller.apply(hooks);
    if (inp.wheel) this.view.cam.zoom(inp.wheel);
    if (this.cfg.debug) {
      if (inp.wasPressed('KeyG')) g.god = !g.god;
      if (inp.wasPressed('KeyK')) g.debugKillAll();
      if (inp.wasPressed('KeyL')) g.debugLoot();
      if (inp.wasPressed('KeyN') && g.floor < g.lastFloor) g.startFloor(g.floor + 1);
      if (inp.wasPressed('Equal') || inp.wasPressed('NumpadAdd')) g.hero.glut = Math.min(g.hero.stats.glutMax, g.hero.glut + 10);
      if (inp.wasPressed('Minus') || inp.wasPressed('NumpadSubtract')) g.hero.glut = Math.max(0, g.hero.glut - 10);
    }
    this.view.frame(this.paused ? 0 : alpha, this.paused ? 0 : dt);
    inp.endFrame();
  }
}
