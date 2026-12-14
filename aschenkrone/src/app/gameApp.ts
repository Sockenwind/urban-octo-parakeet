import type { AppConfig } from '../core/config';
import { Input } from '../core/input';
import { FixedLoop } from '../core/loop';
import { Game } from '../game/game';
import { GameView } from '../render/gameView';
import { Ui } from '../ui/ui';
import { T, type Lang } from '../i18n';
import { AudioEngine } from '../audio/engine';
import { GameAudio } from '../audio/gameAudio';
import { buildPauseMenu } from '../ui/pauseMenu';
import { mark, report } from '../core/perf';
import { Intro } from '../cutscene/intro';
import { scheduleIntroAudio } from '../cutscene/introAudio';
import { Controller } from './controller';
import { SaveSlot } from './saveSlot';
import { applyPortal, applySave, type SaveData } from '../game/save';
import { HubFlow } from './hubFlow';
import { KEYS, storage } from '../platform/storage';
import { saveLang } from '../platform/language';
import { fmtTime } from '../ui/screens';
import { AchievementStore } from './achievementStore';
import { buildAchievementList } from '../ui/achievements';
import { buildLeaderboard } from '../ui/leaderboard';
import { LeaderboardStore } from './leaderboardStore';
import { ACHIEVEMENTS } from '../data/achievements';
import { actStart, nextAct } from '../data/floors';
import { releaseFigures } from '../art/figures';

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
  intro: Intro | null = null;
  private skipIntro: (() => void) | null = null;
  readonly slot: SaveSlot;
  /** profile-wide achievements (persisted like the save game, i.e. not for debug/test starts) */
  readonly achievements: AchievementStore;
  /** profile-wide leaderboard of the Glutschächte */
  readonly board: LeaderboardStore;
  private loaded: SaveData | null = null;
  private brokenSave = false;
  private readonly hubFlow: HubFlow;
  /** A fade between places is running: no input, no simulation. */
  private traveling = false;

  constructor(
    readonly cfg: AppConfig,
    canvas: HTMLCanvasElement,
  ) {
    this.input = new Input(canvas);
    let quality = cfg.quality;
    const q = storage().get(KEYS.quality);
    if ((q === 'low' || q === 'high') && !new URLSearchParams(location.search).has('quality')) quality = q;
    mark('boot');
    this.view = new GameView(canvas, quality);
    mark('renderer');
    this.ui = new Ui(document.getElementById('ui')!, this.view, {
      onRespawn: () => this.game.respawn(),
      onHome: () => this.travel(T.ascend, () => this.game.startHub('lift')),
      onDescend: () => {
        // from the boss floor that just fell down to the next act's first floor
        const next = nextAct(this.game.act);
        if (next) this.travel(T.descend, () => this.game.startFloor(actStart(next)));
      },
      achievements: () => `${this.achievements.ach.count} / ${ACHIEVEMENTS.length}`,
    });
    this.hubFlow = new HubFlow(this.ui, this);
    if (cfg.debug) this.ui.enableDebug();
    // debug/test starts (?seed, ?floor, ?debug) neither load nor overwrite the save game
    this.slot = new SaveSlot(cfg.seed === null && cfg.floor === null && !cfg.debug);
    this.achievements = new AchievementStore(this.slot.enabled);
    this.board = new LeaderboardStore(this.slot.enabled);
    const loaded = this.slot.load();
    this.loaded = loaded.data;
    this.brokenSave = loaded.broken;
    if (loaded.broken) this.slot.clear();
    const seed = this.loaded?.seed ?? cfg.seed ?? (Math.random() * 2 ** 32) >>> 0;
    // a loaded game always continues in the settlement; the lift knows the way back down
    this.game = this.createGame(seed, this.loaded ? null : cfg.floor, this.loaded ?? undefined);
    const flush = () => {
      if (this.started) this.slot.write(this.game);
      if (this.achievements.ach.dirty) this.achievements.write();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush());
    mark('world');
    this.controller = new Controller(this.input, () => this.game, this.view);
    window.addEventListener('resize', () => this.view.core.resize());
    this.view.onAnvil = (x, y) => this.gameAudio.anvil(this.game, x, y);
    this.loop = new FixedLoop(1 / 60, (dt) => this.step(dt), (a, fdt) => this.render(a, fdt));
  }

  /** New game object; `floor` null or 0 starts in the settlement. */
  createGame(seed: number, floor: number | null, save?: SaveData): Game {
    const g = new Game(seed);
    if (save) applySave(g, save);
    if (floor) g.startFloor(floor);
    else g.startHub();
    if (save) applyPortal(g, save);
    // first, so that the victory screen already counts the achievements the pit warden unlocks
    this.achievements.ach.attach(g);
    this.board.attach(g);
    this.view.attach(g);
    this.ui.attach(g);
    this.gameAudio.attach(g);
    this.hubFlow.bind(g);
    g.bus.on('achievement', () => this.achievements.write());
    // autosave: right away at milestones, otherwise a few seconds after changes
    const now = () => this.started && this.game === g && this.slot.write(g);
    const later = () => this.game === g && this.slot.markDirty();
    g.bus.on('floorStart', now);
    g.bus.on('brazierLit', now);
    g.bus.on('levelUp', now);
    g.bus.on('pickup', later);
    g.bus.on('equip', later);
    g.bus.on('potionPickup', later);
    g.bus.on('potion', later);
    g.bus.on('shards', later);
    g.bus.on('trade', later);
    g.bus.on('victory', now);
    return g;
  }

  newRun(): void {
    this.slot.clear();
    const seed = (Math.random() * 2 ** 32) >>> 0;
    this.game = this.createGame(seed, null);
    if (this.started) this.slot.write(this.game);
  }

  /** Fade to black, change place, fade back in. */
  travel(text: string, go: () => void): void {
    if (this.traveling) return;
    const g = this.game;
    this.traveling = true;
    g.bus.emit('depart', {});
    void this.ui.screens
      .transition(text, () => {
        if (this.game === g) go();
      })
      .then(() => (this.traveling = false));
  }

  start(): void {
    this.view.frame(0, 0);
    mark('first frame');
    if (this.cfg.debug) console.info('[Aschenkrone] Start: ' + report());
    (window as unknown as { __startup: string }).__startup = report() + ` · ready ${performance.now().toFixed(0)} ms after navigation`;
    this.loop.start();
    const s = this.loaded;
    const summary = s ? T.titleMenu.summary(s.hero.level, T.titleMenu.depth(s.progress.maxFloor), fmtTime(s.stats.time)) : undefined;
    const achievements = { label: this.achLabel(), list: (back: () => void) => buildAchievementList(this.achievements.ach, back) };
    const board = this.board.entries.length ? { label: T.shafts.leaderboard.button, list: (back: () => void) => this.boardList(back) } : undefined;
    this.ui.screens.title({ summary, achievements, board, setLang: (l) => this.changeLang(l) }, async (choice) => {
      // audio needs the click as user gesture; wait briefly so the intro starts with sound. Meanwhile the figures
      // built behind the title get their bodies.
      await Promise.all([Promise.race([this.audio.start().catch(() => undefined), new Promise((r) => setTimeout(r, 2500))]), releaseFigures()]);
      if (choice === 'new' && this.loaded) {
        this.loaded = null;
        this.newRun();
      }
      const begin = () => {
        this.started = true;
        this.slot.write(this.game);
        this.onStart?.();
      };
      if (this.shouldPlayIntro(choice === 'intro', choice === 'continue')) this.playIntro(begin);
      else begin();
    });
    if (this.brokenSave) this.ui.messages.show(T.titleMenu.broken, 'warn');
  }

  private shouldPlayIntro(wanted: boolean, continuing: boolean): boolean {
    if (this.cfg.intro === 'off') return false;
    if (wanted || this.cfg.intro === 'on') return true;
    if (continuing) return false;
    return storage().get(KEYS.introSeen) !== '1';
  }

  /** Play the intro cutscene through the game's renderer, then call onDone. */
  playIntro(onDone: () => void): void {
    const root = document.getElementById('ui')!;
    root.classList.add('cinematic');
    const music = this.audio.ctx && this.audio.musicOut() ? scheduleIntroAudio(this.audio.ctx, this.audio.musicOut()!, this.audio.ctx.currentTime + 0.05) : null;
    this.audio.duckAmbience(true);
    const intro = new Intro(this.view.core, root, {
      onDone: () => {
        this.intro = null;
        this.skipIntro = null;
        root.classList.remove('cinematic');
        this.audio.duckAmbience(false);
        storage().set(KEYS.introSeen, '1');
        intro.dispose();
        onDone();
      },
    });
    this.skipIntro = () => {
      music?.stop();
      intro.finish();
    };
    intro.overlay.addEventListener('click', () => this.skipIntro?.());
    this.intro = intro;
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
          storage().set(KEYS.quality, q);
        },
        setLang: (l) => this.changeLang(l),
        resume: () => this.togglePause(),
        achievements: {
          label: this.achLabel(),
          open: () => this.ui.screens.pause(buildAchievementList(this.achievements.ach, () => this.reopenPause()), T.achievements.title),
        },
        board: this.board.entries.length ? { label: T.shafts.leaderboard.button, open: () => this.ui.screens.pause(this.boardList(() => this.reopenPause()), T.shafts.leaderboard.title) } : undefined,
        restart: () => {
          this.paused = false;
          this.ui.screens.hide();
          this.newRun();
        },
      }),
    );
  }

  /** Another language: every window is built anew, so the game saves and the page loads again (in that language). */
  private changeLang(l: Lang): void {
    saveLang(l);
    if (this.started) this.slot.write(this.game);
    if (this.achievements.ach.dirty) this.achievements.write();
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    location.replace(url.toString());
  }

  private boardList(back: () => void): HTMLElement {
    return buildLeaderboard(this.board.entries, this.board.current(this.game), back);
  }

  /** The leaderboard from the lift in the settlement: the game waits behind it, `back` returns to the lift. */
  showBoard(back: () => void): void {
    if (this.paused || this.ui.screens.kind !== 'none') return;
    this.paused = true;
    const close = () => {
      this.paused = false;
      this.ui.screens.hide();
      back();
    };
    this.ui.screens.pause(this.boardList(close), T.shafts.leaderboard.title);
  }

  private achLabel(): string {
    return T.achievements.button(this.achievements.ach.count, ACHIEVEMENTS.length);
  }

  /** Back from the achievement list to the pause menu. */
  private reopenPause(): void {
    this.paused = false;
    this.ui.screens.hide();
    this.togglePause();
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
    if (this.paused || !this.started || this.traveling || this.ui.pausing) return;
    this.game.step(dt);
  }

  private render(alpha: number, dt: number): void {
    const inp = this.input;
    if (this.intro) {
      if (inp.wasPressed('Escape') || inp.wasPressed('Space') || inp.wasPressed('Enter')) this.skipIntro?.();
      if (this.intro) {
        this.intro.update(dt);
        if (this.intro && !this.intro.done) this.intro.render();
      }
      inp.endFrame();
      return;
    }
    const g = this.game;
    const hooks = { hoverDropLabel: this.ui.hoverDropLabel, blocking: this.paused || this.ui.blocking || this.traveling };
    if (this.ui.dialog.open && !this.paused) {
      for (let i = 1; i <= 9; i++) if (inp.wasPressed(`Digit${i}`) || inp.wasPressed(`Numpad${i}`)) this.ui.dialog.choose(i - 1);
    }
    this.controller.updateHover(hooks);
    this.controller.apply(hooks);
    if (inp.wheel) this.view.cam.zoom(inp.wheel);
    this.ui.showAllLabels = inp.alt;
    if (!hooks.blocking) {
      if (inp.wasPressed('KeyI')) {
        if (this.ui.station) this.ui.closeShop();
        else this.ui.inventory.toggle();
      }
      if (inp.wasPressed('KeyC')) this.ui.toggleLeft('char');
      if (inp.wasPressed('KeyJ')) this.ui.toggleLeft('journal');
    }
    if (inp.wasPressed('KeyT') && this.started && !this.paused && !this.traveling && !this.ui.dialog.open && !this.ui.screens.blocking) this.ui.toggleHeroBook();
    if (inp.wasPressed('Escape') && this.started && !this.ui.closePanels()) this.togglePause();
    if (inp.wasPressed('Tab')) this.ui.minimap.setBig(!this.ui.minimap.big);
    if (this.cfg.debug) {
      if (inp.wasPressed('KeyG')) g.god = !g.god;
      if (inp.wasPressed('KeyK')) g.debugKillAll();
      if (inp.wasPressed('KeyL')) g.debugLoot();
      if (inp.wasPressed('KeyN') && g.floor < g.lastFloor) g.startFloor(g.floor + 1);
      if (inp.wasPressed('KeyH') && !g.inHub) g.startHub('lift');
      if (inp.wasPressed('KeyF')) this.view.showFlow = !this.view.showFlow;
      if (inp.wasPressed('Equal') || inp.wasPressed('NumpadAdd')) g.hero.glut = Math.min(g.hero.stats.glutMax, g.hero.glut + 10);
      if (inp.wasPressed('Minus') || inp.wasPressed('NumpadSubtract')) g.hero.glut = Math.max(0, g.hero.glut - 10);
    }
    this.view.frame(this.paused ? 0 : alpha, this.paused ? 0 : dt);
    this.ui.update(dt);
    this.gameAudio.tick(g, dt, { active: this.started, paused: this.paused });
    if (this.started && !this.paused) this.slot.tick(dt, g);
    this.achievements.tick(dt);
    inp.endFrame();
  }
}
