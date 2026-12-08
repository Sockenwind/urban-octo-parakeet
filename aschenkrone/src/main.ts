import './ui/styles.css';
import { readConfig } from './core/config';
import { T } from './i18n/de';
import { hasWebGL2 } from './render/renderer';

/** The order the game needs its figures in: settlement, act 1, act 2. */
const FIGURE_ORDER = ['hero', 'hedda', 'brann', 'oswin', 'chronistin', 'aschling', 'salzgraeber', 'kerzenmoench', 'schattenbrut', 'grubenvogt', 'wachsgeweihter', 'glasengel', 'glockentraeger', 'wachsheilige'] as const;

async function main(): Promise<void> {
  const cfg = readConfig();
  const canvas = document.getElementById('view') as HTMLCanvasElement;
  if (!hasWebGL2()) {
    const ui = document.getElementById('ui')!;
    ui.innerHTML = `<div class="fatal ui-block"><h1>${T.title}</h1><p>${T.noWebgl}</p></div>`;
    return;
  }
  if (cfg.scene === 'gallery') {
    const { runGallery } = await import('./app/gallery');
    runGallery(cfg, canvas);
    return;
  }
  if (cfg.scene === 'intro') {
    const { runIntroPage } = await import('./app/introPage');
    runIntroPage(canvas);
    return;
  }
  if (cfg.shot) {
    const { runShot } = await import('./app/shots');
    await runShot(cfg, canvas);
    return;
  }
  // the figures are meshed in workers: the ones the settlement shows before the game starts, the rest meanwhile
  const { prepareFigures } = await import('./art/figures');
  void prepareFigures(FIGURE_ORDER);
  await Promise.race([prepareFigures(['hero', 'hedda', 'brann', 'oswin', 'chronistin']), new Promise((r) => setTimeout(r, 8000))]);
  const { GameApp } = await import('./app/gameApp');
  const app = new GameApp(cfg, canvas);
  (window as unknown as { __app: unknown }).__app = app;
  app.start();
}

main();
