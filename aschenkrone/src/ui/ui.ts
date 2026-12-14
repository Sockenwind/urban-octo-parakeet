import type { Ending, Game } from '../game/game';
import { chooseEnding } from '../game/places';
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
import { ForgePanel } from './forge';
import { LampPanel } from './lamp';
import { NameLabels } from './nameLabels';
import { JournalPanel } from './journal';
import { UnlockCard } from './unlockCard';
import { AchievementToast } from './achievements';
import { HeroBook } from './heroBook';
import { RUNE_BY_ID } from '../data/runes';
import { SKILL_UNLOCK } from '../data/skills';
import type { VendorId } from '../items/shop';
import { actPages, pageAct } from '../data/pages';

export interface UiCallbacks {
  onRespawn?: () => void;
  /** Victory screen: back to the settlement. */
  onHome?: () => void;
  /** Victory screen after act 1: on down to the cathedral. */
  onDescend?: () => void;
  /** "n / m" for the victory screen */
  achievements?: () => string;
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
  readonly achToast = new AchievementToast();
  readonly heroBook = new HeroBook();
  readonly labels = new LootLabels((id) => {
    if (this.game && this.game.mode === 'play') this.game.setIntent({ kind: 'pickup', dropId: id });
  });
  showAllLabels = false;
  readonly minimap = new Minimap();
  readonly dialog = new DialogPanel();
  readonly shop = new ShopPanel(this.tooltip);
  /** Brann's forge and Oswin's workbench: left side like the shop */
  readonly forge = new ForgePanel();
  readonly lamp = new LampPanel();
  readonly names = new NameLabels((id) => {
    if (this.game && this.game.mode === 'play' && !this.dialog.open) this.game.setIntent({ kind: 'interact', objId: id });
  });
  /** World position of the trader, smith or lamp maker whose window is open (closes when the hero walks away). */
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
    this.shop.notify = this.inventory.notify = this.heroBook.notify = this.forge.notify = this.lamp.notify = (t) => this.messages.show(t);
    root.append(this.labels.el, this.names.el, this.minimap.el, this.hud.top, this.numbers.el, this.hud.el, this.unlock.el, this.inventory.el, this.charSheet.el, this.journal.el, this.shop.el, this.forge.el, this.lamp.el, this.heroBook.el, this.dialog.el, this.messages.el, this.screens.el, this.achToast.el, this.tooltip.el);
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

  /** Is a trader, the forge or the lamp maker open? */
  get station(): boolean {
    return this.shop.open || this.forge.open || this.lamp.open;
  }

  private openStation(at: { x: number; y: number }): void {
    this.closeShop();
    this.charSheet.toggle(false);
    this.journal.toggle(false);
    this.shopAt = at;
  }

  /** Open a trader: wares on the left, own inventory on the right (right-click sells). */
  openShop(vendor: VendorId, at: { x: number; y: number }): void {
    this.openStation(at);
    this.shop.show(vendor);
    this.inventory.sellMode = true;
    this.inventory.toggle(true);
  }

  /** Brann's forge: right-click in the inventory puts an item on the anvil. */
  openForge(at: { x: number; y: number }): void {
    this.openStation(at);
    this.forge.show();
    this.inventory.pick = (it) => this.forge.pick(it.uid);
    this.inventory.toggle(true);
  }

  /** Oswin's workbench: fittings for the worn lantern (right-click still equips another lantern). */
  openLamp(at: { x: number; y: number }): void {
    this.openStation(at);
    this.lamp.show();
    this.inventory.toggle(true);
  }

  closeShop(): void {
    if (!this.station) return;
    this.shop.hide();
    this.forge.hide();
    this.lamp.hide();
    this.shopAt = null;
    this.inventory.sellMode = false;
    this.inventory.pick = null;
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
    this.forge.game = g;
    this.lamp.game = g;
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
      on('heroBlock', () => this.numbers.spawn(g.hero.x, g.hero.y, 2.0, T.blocked, 'block')),
      on('message', (e) => this.messages.show(e.text, e.kind ?? 'info')),
      on('eliteAlert', (e) => this.hud.announce(e.enemyId)),
      on('heroDeath', () => {
        setTimeout(() => {
          if (g.mode === 'dead') this.screens.death(() => this.cb.onRespawn?.());
        }, 1400);
      }),
      on('victory', (e) => {
        const show = (ending?: Ending) =>
          this.screens.victory(g, e.act, { home: () => this.cb.onHome?.(), descend: () => this.cb.onDescend?.() }, this.cb.achievements?.(), ending);
        // the last act ends over the empty throne: first the crown, then what came of it
        if (e.act === 3)
          this.screens.crown((ending) => {
            chooseEnding(g, ending);
            show(ending);
          });
        else show();
      }),
      on('shards', (e) => this.numbers.spawn(e.x, e.y, 1.4, T.shardsGain(e.amount), 'shards')),
      on('floorStart', (e) => {
        this.dialog.hide();
        this.closeShop();
        if (e.floor === 0) this.messages.show(T.hub.arrive, 'big');
        else this.messages.show(g.layout.arena ? T.bossFloor[g.act] : T.floorTitle(T.zones[g.layout.zone], e.floor), 'big');
        for (const m of g.mods) this.messages.show(T.shafts.modLine(T.shafts.mods[m].name, T.shafts.mods[m].text), 'warn');
      }),
      on('shaftBoss', () => this.messages.show(T.shafts.bossDown, 'big')),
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
      on('achievement', (e) => this.achToast.show(e.id)),
      on('skillUnlocked', (e) => {
        this.unlock.show(e.skill);
        this.hud.flash(e.skill);
      }),
      on('pageFound', (e) => {
        const act = pageAct(e.page);
        this.messages.show(T.pages.found(g.progress.pages.filter((id) => pageAct(id) === act).length, actPages(act).length));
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
        const text = { glut: T.notEnoughGlut, life: T.notEnoughLife, cooldown: T.onCooldown, potions: T.noPotions, potionsFull: T.potionsFull, hpFull: T.hpFull, inventory: T.inventoryFull, shards: T.notEnoughShards, materials: T.notEnoughMaterials }[e.reason];
        this.messages.show(text, 'warn');
      }),
    );
  }

  /** Show a journal page in the conversation box (pauses the game while open). */
  readPage(id: number): void {
    const p = T.pages.texts[id];
    const ids = actPages(pageAct(id));
    this.dialog.show({ name: T.pages.name(ids.indexOf(id) + 1, ids.length), title: p.head, text: p.text, options: [{ label: T.pages.keep, action: () => {} }] });
  }

  /** Character and journal share the left side: only one of them is open. */
  toggleLeft(which: 'char' | 'journal'): void {
    if (this.station) this.closeShop();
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
    const any = this.inventory.open || this.charSheet.open || this.journal.open || this.station;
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
      // loot names would shine through the dimmed backdrop of the end and pause screens
      this.labels.el.style.visibility = this.screens.blocking ? 'hidden' : '';
      this.hud.update(g, v.hover.enemy, this.time);
      if (this.station && (!this.inventory.open || !this.shopAt || Math.hypot(g.hero.x - this.shopAt.x, g.hero.y - this.shopAt.y) > 4.5)) this.closeShop();
      this.names.update(g, v.cam, v.core.width, v.core.height, v.hover.obj);
      this.inventory.update();
      this.shop.update();
      this.forge.update();
      this.lamp.update();
      this.charSheet.update(g);
      this.journal.update(g);
      this.heroBook.update(g);
      this.minimap.update(g);
      this.debug?.update(dt, g, v);
    }
    this.numbers.update(dt, v.cam, v.core.width, v.core.height);
    this.messages.update(dt);
    this.unlock.update(dt);
    this.achToast.update(dt);
    this.achToast.el.classList.toggle('low', this.screens.kind !== 'none');
    // the title screen shows the world behind it, but not a half-transparent HUD
    this.root.classList.toggle('on-title', this.screens.kind === 'title');
  }
}
