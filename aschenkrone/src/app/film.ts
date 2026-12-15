import type { AppConfig } from '../core/config';
import type { AudioEngine } from '../audio/engine';
import type { FilmSound } from '../audio/filmMix';
import { GameAudio } from '../audio/gameAudio';
import { Game } from '../game/game';
import { GameView } from '../render/gameView';
import { Ui } from '../ui/ui';
import { T } from '../i18n';
import { SCENARIOS } from './scenarios';
import { COVERS } from './cover';
import { FPS, STEP, TRAILER, TRAILER_MOOD, cutFrames, type Cut } from './trailer';

/** ?film=<name>: the trailer's cuts or the cover stills */
const FILMS: Record<string, Cut[]> = { trailer: TRAILER, cover: COVERS };

declare global {
  interface Window {
    __film?: {
      cuts: { name: string; frames: number }[];
      /** render the next frame of this cut (two sim steps) */
      frame: () => void;
      /** the sounds of the frames rendered so far, in seconds from the cut's start */
      sounds: () => FilmSound[];
      /** the whole film's soundtrack as base64 WAV */
      mix: (sounds: FilmSound[], seconds: number, fadeFrom: number) => Promise<string>;
    };
  }
}

/** Stands in for the audio engine while a cut is filmed: notes what the game would play and when. */
class SoundLog {
  t = 0;
  readonly sounds: FilmSound[] = [];
  play(name: string, o: { gain?: number; pitch?: number; pan?: number } = {}): void {
    if (this.t < 0) return;
    // the engine's ±8 % variation, cosmetic
    this.sounds.push({ t: this.t, name, gain: o.gain ?? 1, pitch: (o.pitch ?? 1) * (0.92 + Math.random() * 0.16), pan: o.pan ?? 0 });
  }
  setScene(): void {}
  tick(): void {}
}

/** Black fades, caption, title card or cover title over the game. */
function overlay(cut: Cut, frames: number): (f: number) => void {
  const el = document.createElement('div');
  el.className = 'film';
  el.innerHTML =
    '<div class="film-caption"></div><div class="film-card"><h1></h1><p></p></div>' +
    '<div class="film-cover"><div class="title-crown"></div><h1></h1></div><div class="film-black"></div>';
  document.getElementById('app')!.appendChild(el);
  const caption = el.querySelector<HTMLElement>('.film-caption')!;
  const card = el.querySelector<HTMLElement>('.film-card')!;
  const black = el.querySelector<HTMLElement>('.film-black')!;
  caption.textContent = cut.caption?.text() ?? '';
  card.style.display = cut.card ? '' : 'none';
  card.querySelector('h1')!.textContent = T.title;
  card.querySelector('p')!.textContent = T.trailer.tagline;
  const cover = el.querySelector<HTMLElement>('.film-cover')!;
  cover.style.display = cut.cover ? '' : 'none';
  cover.querySelector('h1')!.textContent = T.title;
  if (cut.card || cut.cover) document.getElementById('ui')!.style.visibility = 'hidden';
  const fadeIn = cut.fadeIn ?? 2;
  const fadeOut = cut.fadeOut ?? 2;
  const ramp = (x: number) => Math.max(0, Math.min(1, x));
  return (f) => {
    const t = f / FPS;
    black.style.opacity = String(Math.max(1 - ramp((f + 1) / (fadeIn + 1)), 1 - ramp((frames - f) / (fadeOut + 1))));
    const c = cut.caption;
    caption.style.opacity = c ? String(Math.min(ramp((t - c.from) / 0.25), ramp((c.to - t) / 0.25))) : '0';
    // the title rises out of the dark, the tagline follows
    if (cut.card) {
      card.style.opacity = String(ramp((t - 0.15) / 0.5));
      card.querySelector<HTMLElement>('p')!.style.opacity = String(ramp((t - 0.7) / 0.5));
    }
  };
}

/** ?film=trailer&cut=<k> – one cut of the trailer, frame by frame, for e2e/render-trailer.mjs (?film=cover: e2e/render-cover.mjs). */
export async function runFilm(cfg: AppConfig, canvas: HTMLCanvasElement): Promise<void> {
  const k = Number(new URLSearchParams(location.search).get('cut') ?? 0);
  const film = FILMS[cfg.film ?? ''] ?? TRAILER;
  const cut = film[k];
  const sc = cut && SCENARIOS[cut.scene];
  if (!sc) {
    window.__shotError = `unknown cut ${k}`;
    window.__shotReady = true;
    return;
  }
  const view = new GameView(canvas, cfg.quality, { preserve: true });
  const g = new Game(sc.seed ?? 1);
  g.hero.level = sc.level ?? 8;
  g.recomputeStats();
  g.hero.hp = g.hero.stats.maxHp;
  if (sc.floor === 0) g.startHub();
  else g.startFloor(sc.floor ?? 1);
  view.attach(g);
  const ui = new Ui(document.getElementById('ui')!, view);
  ui.attach(g);
  // the game's messages (a boss rising, the wax creeping) would cover the fights
  ui.messages.el.style.display = 'none';
  const log = new SoundLog();
  const audio = new GameAudio(log as unknown as AudioEngine);
  audio.attach(g);
  const ctx = { g, view, ui };
  sc.setup?.(ctx);
  cut.setup?.(ctx);
  if (cut.zoom) view.cam.desired = view.cam.distance = cut.zoom;
  const frames = cutFrames(cut);
  // a cover still plays the scene's own steps first, as its screenshot does
  const pre = cut.sceneMoment ? Math.max(cut.pre, sc.steps ?? 30) : cut.pre;
  const show = overlay(cut, frames);
  let i = 0;
  const step = (draw: boolean) => {
    log.t = (i - pre) * STEP;
    sc.tick?.(ctx, i);
    cut.drive?.(ctx, log.t);
    g.step(STEP);
    audio.tick(g, STEP, { active: true, paused: false });
    view.frame(1, STEP, draw);
    ui.update(STEP);
    i++;
  };
  while (i < pre) step(false);
  if (cut.sceneMoment && sc.until) for (let n = 0; n < 400 && !sc.until(ctx); n++) step(false);
  for (const c of cut.cues ?? []) log.sounds.push({ ...c, pan: 0 });
  let f = 0;
  window.__film = {
    cuts: film.map((c) => ({ name: c.name, frames: cutFrames(c) })),
    frame: () => {
      step(false);
      show(f++);
      step(true);
    },
    sounds: () => log.sounds,
    mix: async (sounds, seconds, fadeFrom) => {
      const { mixFilm } = await import('../audio/filmMix');
      const { wavBase64 } = await import('../audio/preview');
      return wavBase64(await mixFilm(sounds, TRAILER_MOOD, seconds, fadeFrom));
    },
  };
  window.__shotReady = true;
}
