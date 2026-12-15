import './ui/styles.css';
import { readConfig } from './core/config';
import { T, setLang } from './i18n';
import { startLang } from './platform/language';
import { hasWebGL2 } from './render/renderer';

async function main(): Promise<void> {
  const cfg = readConfig();
  // before anything shows a text
  setLang(startLang(cfg.lang));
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
  const { FIGURE_ORDER, holdFigures, prepareFigures } = await import('./art/figures');
  if (cfg.shot) {
    // shots measure frames: every figure is meshed before the scene starts
    await prepareFigures(FIGURE_ORDER);
    const { runShot } = await import('./app/shots');
    await runShot(cfg, canvas);
    return;
  }
  if (cfg.film) {
    await prepareFigures(FIGURE_ORDER);
    const { runFilm } = await import('./app/film');
    await runFilm(cfg, canvas);
    return;
  }
  // the figures are meshed in workers; behind the title they may still lack their bodies (the click waits for them)
  void prepareFigures(FIGURE_ORDER);
  holdFigures();
  const { GameApp } = await import('./app/gameApp');
  const app = new GameApp(cfg, canvas);
  (window as unknown as { __app: unknown }).__app = app;
  app.start();
}

main();
