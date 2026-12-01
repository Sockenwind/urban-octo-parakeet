import type { AppConfig } from '../core/config';
import { Input } from '../core/input';
import { FixedLoop } from '../core/loop';
import { Game } from '../game/game';
import { GameView } from '../render/gameView';
import { Ui } from '../ui/ui';
import { T } from '../i18n/de';
import { AudioEngine } from '../audio/engine';
import { GameAudio } from '../audio/gameAudio';
import { buildPauseMenu } from '../ui/pauseMenu';
import { mark, report } from '../core/perf';
import { Controller } from './controller';

export class GameApp {
  game: Game;
  readonly view: GameView;
  readonly input: Input;
  readonly controller: Controller;
  readonly loop: FixedLoop;
  readonly ui: Ui;
  readonly audio = new AudioEngine();
  readonly gameAudio = new GameAudio(this.audio);
  paused = false;
  started = false;

  constructor(
    readonly cfg: AppConfig,
    canvas: HTMLCanvasElement,
  ) {
    this.input = new Input(canvas);
    let quality = cfg.quality;
    try {
      const q = localStorage.getItem('aschenkrone.quality');
      if (q === 'low' || q === 'high') quality = new URLSearchParams(location.search).has('quality') ? cfg.quality : q;
    } catch {
      /* ignore */
    }
    mark('boot');
    this.view = new GameView(canvas, quality);
    mark('renderer');
    this.ui = new Ui(document.getElementById('ui')!, this.view, {
      onRespawn: () => this.game.respawn(),
      onNewRun: () => this.newRun(),
    });
    if (cfg.debug) this.ui.enableDebug();
    const seed = cfg.seed ?? (Math.random() * 2 ** 32) >>> 0;
    this.game = this.createGame(seed, cfg.floor);
    mark('world');
    this.controller = new Controller(this.input, () => this.game, this.view);
    window.addEventListener('resize', () => this.view.core.resize());
    this.loop = new FixedLoop(1 / 60, (dt) => this.step(dt), (a, fdt) => this.render(a, fdt));
  }

  createGame(seed: number, floor: number): Game {
    const g = new Game(seed);
    g.startFloor(floor);
    this.view.attach(g);
    this.ui.attach(g);
    this.gameAudio.attach(g);
    g.bus.on('exit', () => {
      const next = g.floor + 1;
      this.ui.screens.transition(T.descend, () => {
        if (this.game === g) g.startFloor(next);
      });
    });
    return g;
  }

  newRun(): void {
    const seed = (Math.random() * 2 ** 32) >>> 0;
    this.game = this.createGame(seed, 1);
  }

  start(): void {
    this.view.frame(0, 0);
    mark('first frame');
    if (this.cfg.debug) console.info('[Aschenkrone] Start: ' + report());
    (window as unknown as { __startup: string }).__startup = report() + ` · ready ${performance.now().toFixed(0)} ms after navigation`;
    this.loop.start();
    this.ui.screens.title(() => {
      this.started = true;
      this.audio.start().catch(() => undefined);
      this.onStart?.();
    });
  }

  /** Hook for things that need a user gesture first (audio). */
  onStart?: () => void;

  togglePause(): void {
    if (this.paused) {
      this.paused = false;
      this.ui.screens.hide();
      return;
    }
    if (this.ui.screens.kind !== 'none' || this.game.mode !== 'play') return;
    this.paused = true;
    this.ui.screens.pause(
      buildPauseMenu({
        volumes: this.audio.volumes,
        quality: this.view.core.quality,
        setVolume: (k, v) => this.audio.setVolumes({ [k]: v }),
        setQuality: (q) => {
          this.view.core.setQuality(q);
          try {
            localStorage.setItem('aschenkrone.quality', q);
          } catch {
            /* ignore */
          }
        },
        resume: () => this.togglePause(),
        restart: () => {
          this.paused = false;
          this.ui.screens.hide();
          this.newRun();
        },
      }),
    );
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
    if (this.paused || !this.started) return;
    this.game.step(dt);
  }

  private render(alpha: number, dt: number): void {
    const inp = this.input;
    const g = this.game;
    const hooks = { hoverDropLabel: this.ui.hoverDropLabel, blocking: this.paused || this.ui.blocking };
    this.controller.updateHover(hooks);
    this.controller.apply(hooks);
    if (inp.wheel) this.view.cam.zoom(inp.wheel);
    this.ui.showAllLabels = inp.alt;
    if (inp.wasPressed('KeyI')) this.ui.inventory.toggle();
    if (inp.wasPressed('KeyC')) this.ui.charSheet.toggle();
    if (inp.wasPressed('Escape') && this.started && !this.ui.closePanels()) this.togglePause();
    if (inp.wasPressed('Tab')) this.ui.minimap.setBig(!this.ui.minimap.big);
    if (this.cfg.debug) {
      if (inp.wasPressed('KeyG')) g.god = !g.god;
      if (inp.wasPressed('KeyK')) g.debugKillAll();
      if (inp.wasPressed('KeyL')) g.debugLoot();
      if (inp.wasPressed('KeyN') && g.floor < g.lastFloor) g.startFloor(g.floor + 1);
      if (inp.wasPressed('KeyF')) this.view.showFlow = !this.view.showFlow;
      if (inp.wasPressed('Equal') || inp.wasPressed('NumpadAdd')) g.hero.glut = Math.min(g.hero.stats.glutMax, g.hero.glut + 10);
      if (inp.wasPressed('Minus') || inp.wasPressed('NumpadSubtract')) g.hero.glut = Math.max(0, g.hero.glut - 10);
    }
    this.view.frame(this.paused ? 0 : alpha, this.paused ? 0 : dt);
    this.ui.update(dt);
    if (!this.paused) this.gameAudio.tick(g, dt);
    inp.endFrame();
  }
}
