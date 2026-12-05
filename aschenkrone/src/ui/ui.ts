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
import { DialogPanel } from './dialog';
import { ShopPanel } from './shop';
import { NameLabels } from './nameLabels';
import { JournalPanel } from './journal';
import { UnlockCard } from './unlockCard';
import { HeroBook } from './heroBook';
import { RUNE_BY_ID } from '../data/runes';
import { SKILL_UNLOCK } from '../data/skills';
import type { VendorId } from '../items/shop';
import { floorDef } from '../data/floors';

export interface UiCallbacks {
  onRespawn?: () => void;
  /** Victory screen: back to the settlement. */
  onHome?: () => void;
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
  readonly journal = new JournalPanel();
  readonly unlock = new UnlockCard();
  readonly heroBook = new HeroBook();
  readonly labels = new LootLabels((id) => {
    if (this.game && this.game.mode === 'play') this.game.setIntent({ kind: 'pickup', dropId: id });
  });
  showAllLabels = false;
  readonly minimap = new Minimap();
  readonly dialog = new DialogPanel();
  readonly shop = new ShopPanel(this.tooltip);
  readonly names = new NameLabels((id) => {
    if (this.game && this.game.mode === 'play' && !this.dialog.open) this.game.setIntent({ kind: 'interact', objId: id });
  });
  /** World position of the trader whose shop is open (closes when the hero walks away). */
  private shopAt: { x: number; y: number } | null = null;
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
    this.shop.notify = this.inventory.notify = this.heroBook.notify = (t) => this.messages.show(t);
    root.append(this.labels.el, this.names.el, this.minimap.el, this.hud.top, this.numbers.el, this.hud.el, this.unlock.el, this.inventory.el, this.charSheet.el, this.journal.el, this.shop.el, this.heroBook.el, this.dialog.el, this.messages.el, this.screens.el, this.tooltip.el);
  }

  /** Overlays that take all input (keys too). The conversation box counts: its answers use the number keys. */
  get blocking(): boolean {
    return this.screens.blocking || this.dialog.open || this.heroBook.open;
  }

  /** Windows that stop the game while open. */
  get pausing(): boolean {
    return this.dialog.open || this.heroBook.open;
  }

  /** Hero book (T): opens over everything else and pauses the game. */
  toggleHeroBook(force?: boolean, tab?: 'talents' | 'runes'): void {
    const on = force ?? !this.heroBook.open;
    if (on) {
      this.closeShop();
      this.tooltip.hide();
    }
    this.heroBook.toggle(on, tab);
  }

  /** Open a trader: wares on the left, own inventory on the right (right-click sells). */
  openShop(vendor: VendorId, at: { x: number; y: number }): void {
    this.charSheet.toggle(false);
    this.journal.toggle(false);
    this.shopAt = at;
    this.shop.show(vendor);
    this.inventory.sellMode = true;
    this.inventory.toggle(true);
  }

  closeShop(): void {
    if (!this.shop.open) return;
    this.shop.hide();
    this.shopAt = null;
    this.inventory.sellMode = false;
    this.inventory.toggle(false);
  }

  attach(g: Game): void {
    for (const f of this.offs) f();
    this.offs = [];
    this.game = g;
    this.inventory.game = g;
    this.heroBook.game = g;
    this.heroBook.toggle(false);
    this.shop.game = g;
    this.dialog.hide();
    this.closeShop();
    this.hud.onPotion = () => g.drinkPotion();
    this.hud.onBook = () => this.toggleHeroBook(true, 'talents');
    this.numbers.clear();
    this.unlock.hide();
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
      on('victory', () => this.screens.victory(g, () => this.cb.onHome?.())),
      on('shards', (e) => this.numbers.spawn(e.x, e.y, 1.4, T.shardsGain(e.amount), 'shards')),
      on('floorStart', (e) => {
        this.dialog.hide();
        this.closeShop();
        if (e.floor === 0) this.messages.show(T.hub.arrive, 'big');
        else this.messages.show(g.layout.arena ? T.bossFloor : T.floorTitle(T.zones[floorDef(e.floor).zone], e.floor), 'big');
      }),
      on('brazierLit', (e) => {
        if (!e.arena) this.messages.show(T.brazierLit);
      }),
      on('brazierOut', () => this.messages.show(T.brazierOut, 'warn')),
      on('levelUp', (e) => {
        this.messages.show(T.levelUp(e.level), 'big');
        this.messages.show(T.heroBook.newPoint);
      }),
      on('runeFound', (e) => {
        const R = T.heroBook.runes;
        this.messages.show(R.found(R.texts[e.rune].name, T.skills[RUNE_BY_ID[e.rune].skill].name), 'big');
        this.messages.show(e.active ? R.nowActive : R.stored);
      }),
      on('talentReset', () => this.messages.show(T.heroBook.resetDone)),
      on('skillUnlocked', (e) => {
        this.unlock.show(e.skill);
        this.hud.flash(e.skill);
      }),
      on('pageFound', (e) => {
        this.messages.show(T.pages.found(g.progress.pages.length));
        this.readPage(e.page);
      }),
      on('pagesDelivered', (e) => this.messages.show(T.npcs.chronistin.reward(e.shards, e.xp))),
      on('questAccepted', (e) => this.messages.show(T.quests.accepted(T.quests.texts[e.id].name))),
      on('questProgress', (e) => this.messages.show(T.quests.progress(T.quests.texts[e.id].name, e.n, e.target))),
      on('questReady', (e) => this.messages.show(T.quests.ready(T.quests.texts[e.id].name))),
      on('questDone', (e) => {
        this.messages.show(T.quests.done(T.quests.texts[e.id].name), 'big');
        this.messages.show(T.quests.reward(e.shards, e.xp, e.item));
      }),
      on('fail', (e) => {
        if (e.reason === 'locked') {
          this.messages.show(T.skillLocked(e.skill ? SKILL_UNLOCK[e.skill] : 1), 'warn');
          return;
        }
        const text = { glut: T.notEnoughGlut, cooldown: T.onCooldown, potions: T.noPotions, potionsFull: T.potionsFull, hpFull: T.hpFull, inventory: T.inventoryFull, shards: T.notEnoughShards }[e.reason];
        this.messages.show(text, 'warn');
      }),
    );
  }

  /** Show a journal page in the conversation box (pauses the game while open). */
  readPage(id: number): void {
    const p = T.pages.texts[id];
    this.dialog.show({ name: T.pages.name(id + 1), title: p.head, text: p.text, options: [{ label: T.pages.keep, action: () => {} }] });
  }

  /** Character and journal share the left side: only one of them is open. */
  toggleLeft(which: 'char' | 'journal'): void {
    if (this.shop.open) this.closeShop();
    const [a, b] = which === 'char' ? [this.charSheet, this.journal] : [this.journal, this.charSheet];
    a.toggle();
    if (a.open) b.toggle(false);
  }

  /** Close panels; returns true if something was closed. */
  closePanels(): boolean {
    if (this.dialog.open) {
      this.dialog.hide();
      return true;
    }
    if (this.heroBook.open) {
      this.heroBook.toggle(false);
      return true;
    }
    const any = this.inventory.open || this.charSheet.open || this.journal.open || this.shop.open;
    this.closeShop();
    this.inventory.toggle(false);
    this.charSheet.toggle(false);
    this.journal.toggle(false);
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
      if (this.shop.open && (!this.inventory.open || !this.shopAt || Math.hypot(g.hero.x - this.shopAt.x, g.hero.y - this.shopAt.y) > 4.5)) this.closeShop();
      this.names.update(g, v.cam, v.core.width, v.core.height, v.hover.obj);
      this.inventory.update();
      this.shop.update();
      this.charSheet.update(g);
      this.journal.update(g);
      this.heroBook.update(g);
      this.minimap.update(g);
      this.debug?.update(dt, g, v);
    }
    this.numbers.update(dt, v.cam, v.core.width, v.core.height);
    this.messages.update(dt);
    this.unlock.update(dt);
  }
}
