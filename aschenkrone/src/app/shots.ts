import type { AppConfig } from '../core/config';
import { Game } from '../game/game';
import { GameView } from '../render/gameView';
import { Ui } from '../ui/ui';
import { SCENARIOS } from './scenarios';

declare global {
  interface Window {
    __shotReady?: boolean;
    __shotInfo?: unknown;
    __shotError?: string;
  }
}

/** ?shot=<name> – deterministic still for visual review (see e2e/shots.mjs). */
export async function runShot(cfg: AppConfig, canvas: HTMLCanvasElement): Promise<void> {
  const name = cfg.shot!;
  const sc = SCENARIOS[name];
  if (!sc) {
    window.__shotError = `unknown shot ${name}`;
    window.__shotReady = true;
    return;
  }
  const view = new GameView(canvas, cfg.quality, { preserve: true });
  const g = new Game(cfg.seed ?? sc.seed ?? 1);
  g.startFloor(sc.floor ?? 1);
  view.attach(g);
  const ui = new Ui(document.getElementById('ui')!, view);
  ui.attach(g);
  const ctx = { g, view, ui };
  sc.setup?.(ctx);
  const dt = 1 / 60;
  const steps = sc.steps ?? 30;
  let i = 0;
  const run = () => {
    sc.tick?.(ctx, i);
    g.step(dt);
    view.frame(1, dt, false);
    ui.update(dt);
    i++;
  };
  while (i < steps) run();
  if (sc.until) {
    let extra = 0;
    while (!sc.until(ctx) && extra++ < 400) run();
  }
  sc.before?.(ctx);
  view.frame(1, dt, false);
  ui.update(dt);
  await sc.after?.(ctx);
  view.frame(1, dt, true);
  window.__shotInfo = { ...view.info, enemies: g.enemies.filter((e) => e.alive).length, particles: view.particles.alive };
  window.__shotReady = true;
}
