import type { Game } from '../game/game';
import type { GameView } from '../render/gameView';
import { T } from '../i18n/de';
import { DamageNumbers } from './damageNumbers';
import { Messages } from './messages';
import { Screens } from './screens';
import { Hud } from './hud';
import { DebugOverlay } from './debugOverlay';
import { Tooltip } from './tooltip';
import { InventoryPanel } from './inventory';
import { CharSheet } from './charSheet';
import { LootLabels } from './labels';
import { Minimap } from './minimap';

export interface UiCallbacks {
  onRespawn?: () => void;
  onNewRun?: () => void;
}

/** Root of the HTML/CSS user interface on top of the canvas. */
export class Ui {
  readonly root: HTMLElement;
  readonly numbers = new DamageNumbers();
  readonly messages = new Messages();
  readonly screens = new Screens();
  readonly hud = new Hud();
  readonly tooltip = new Tooltip();
  readonly inventory = new InventoryPanel(this.tooltip);
  readonly charSheet = new CharSheet();
  readonly labels = new LootLabels((id) => {
    if (this.game && this.game.mode === 'play') this.game.setIntent({ kind: 'pickup', dropId: id });
  });
  showAllLabels = false;
  readonly minimap = new Minimap();
  debug: DebugOverlay | null = null;
  private time = 0;
  game: Game | null = null;
  hoverDropLabel = 0;
  private offs: (() => void)[] = [];

  constructor(
    root: HTMLElement,
    readonly view: GameView,
    readonly cb: UiCallbacks = {},
  ) {
    this.root = root;
    root.innerHTML = '';
    root.append(this.labels.el, this.minimap.el, this.hud.top, this.numbers.el, this.hud.el, this.inventory.el, this.charSheet.el, this.messages.el, this.screens.el, this.tooltip.el);
  }

  get blocking(): boolean {
    return this.screens.blocking;
  }

  attach(g: Game): void {
    for (const f of this.offs) f();
    this.offs = [];
    this.game = g;
    this.inventory.game = g;
    this.hud.onPotion = () => g.drinkPotion();
    this.numbers.clear();
    const on = g.bus.on.bind(g.bus);
    this.offs.push(
      on('hit', (e) => this.numbers.spawn(e.x, e.y, e.z + 0.3, String(e.amount), (e.crit ? 'crit ' : '') + (e.fire ? 'fire' : ''))),
      on('heroHurt', (e) => {
        const h = g.hero;
        this.numbers.spawn(h.x, h.y, 2.0, String(e.amount), 'hurt');
      }),
      on('message', (e) => this.messages.show(e.text, e.kind ?? 'info')),
      on('heroDeath', () => {
        setTimeout(() => {
          if (g.mode === 'dead') this.screens.death(() => this.cb.onRespawn?.());
        }, 1400);
      }),
      on('victory', () => this.screens.victory(g, () => this.cb.onNewRun?.())),
      on('brazierLit', (e) => {
        if (!e.arena) this.messages.show(T.brazierLit);
      }),
      on('brazierOut', () => this.messages.show(T.brazierOut, 'warn')),
      on('levelUp', (e) => this.messages.show(T.levelUp(e.level), 'big')),
      on('fail', (e) => {
        const text = { glut: T.notEnoughGlut, cooldown: T.onCooldown, potions: T.noPotions, potionsFull: T.potionsFull, hpFull: T.hpFull, inventory: T.inventoryFull }[e.reason];
        this.messages.show(text, 'warn');
      }),
    );
  }

  /** Close panels; returns true if something was closed. */
  closePanels(): boolean {
    const any = this.inventory.open || this.charSheet.open;
    this.inventory.toggle(false);
    this.charSheet.toggle(false);
    return any;
  }

  enableDebug(): void {
    this.debug = new DebugOverlay();
    this.root.appendChild(this.debug.el);
  }

  update(dt: number): void {
    const v = this.view;
    this.time += dt;
    const g = this.game;
    if (g) {
      this.labels.update(g, v.cam, v.core.width, v.core.height, this.showAllLabels, v.hover.drop);
      this.hoverDropLabel = this.labels.hover;
      this.hud.update(g, v.hover.enemy, this.time);
      this.inventory.update();
      this.charSheet.update(g);
      this.minimap.update(g);
      this.debug?.update(dt, g, v);
    }
    this.numbers.update(dt, v.cam, v.core.width, v.core.height);
    this.messages.update(dt);
  }
}
