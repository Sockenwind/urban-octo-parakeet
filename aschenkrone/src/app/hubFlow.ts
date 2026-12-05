import { floorDef, waypointsUpTo } from '../data/floors';
import type { NpcId } from '../data/hub';
import { LETTER_PAGES, PAGE_COUNT } from '../data/pages';
import { deliverPages, undelivered } from '../game/journal';
import type { Game } from '../game/game';
import { T } from '../i18n/de';
import type { DialogOption } from '../ui/dialog';
import type { Ui } from '../ui/ui';

export interface Traveler {
  /** Fade out, run `go` in the dark, fade in (plays the lift sound). */
  travel(text: string, go: () => void): void;
}

/** Conversations in the settlement and the travel choices at the lift and at lit braziers. */
export class HubFlow {
  private talks: Record<NpcId, number> = { hedda: 0, brann: 0, oswin: 0, chronistin: 0 };
  private lore = 0;
  private heddaReadLetter = false;

  constructor(
    private readonly ui: Ui,
    private readonly host: Traveler,
  ) {}

  bind(g: Game): void {
    g.bus.on('liftUse', (e) => (e.hub ? this.hubLift(g) : this.mineLift(g)));
    g.bus.on('brazierUse', (e) => this.brazier(g, e.id));
    g.bus.on('npcTalk', (e) => this.talk(g, e.npc));
  }

  /** Lift in the settlement: back to the remembered brazier or down to any reached floor. */
  private hubLift(g: Game): void {
    const opts: DialogOption[] = [];
    const p = g.portal;
    if (p) opts.push({ label: T.lift.portal(p.floor), action: () => this.host.travel(T.descend, () => g.useWaypoint(p.floor, true)) });
    for (const n of waypointsUpTo(g.progress.maxFloor).reverse()) opts.push({ label: T.lift.floor(n, T.zones[floorDef(n).zone]), action: () => this.host.travel(T.descend, () => g.useWaypoint(n)) });
    opts.push(this.stay());
    this.ui.dialog.show({ name: T.lift.name, text: T.lift.hubText, options: opts });
  }

  /** Lift at the end of a floor: deeper, or up to the settlement. */
  private mineLift(g: Game): void {
    const opts: DialogOption[] = [];
    const next = g.floor + 1;
    if (next <= g.lastFloor) opts.push({ label: T.lift.deeper(next), action: () => this.host.travel(T.descend, () => g.startFloor(next)) });
    opts.push({ label: T.lift.up, action: () => this.host.travel(T.ascend, () => g.startHub('lift')) });
    opts.push(this.stay());
    this.ui.dialog.show({ name: T.lift.name, text: T.lift.mineText, options: opts });
  }

  private brazier(g: Game, id: number): void {
    this.ui.dialog.show({
      name: T.brazierReturn.name,
      text: T.brazierReturn.text,
      options: [{ label: T.brazierReturn.go, action: () => this.host.travel(T.toHub, () => g.returnToHub(id)) }, this.stay()],
    });
  }

  private talk(g: Game, id: NpcId): void {
    const k = this.talks[id]++;
    const boss = g.progress.bossKilled && k % 2 === 0;
    const obj = g.objects.find((o) => o.npc === id);
    const at = obj ? { x: obj.x, y: obj.y } : { x: g.hero.x, y: g.hero.y };
    const bye: DialogOption = { label: T.farewell, action: () => {} };
    switch (id) {
      case 'hedda':
      case 'oswin': {
        const n = T.npcs[id];
        let text: string = boss ? n.boss : n.lines[k % n.lines.length];
        if (id === 'hedda' && !this.heddaReadLetter && g.progress.delivered.some((p) => LETTER_PAGES.includes(p))) {
          this.heddaReadLetter = true;
          text = T.npcs.hedda.letter;
        }
        this.ui.dialog.show({ name: n.name, title: n.title, text, options: [{ label: n.trade, action: () => this.ui.openShop(id, at) }, bye] });
        break;
      }
      case 'brann': {
        const n = T.npcs.brann;
        this.ui.dialog.show({ name: n.name, title: n.title, text: boss ? n.boss : n.lines[k % n.lines.length], options: [bye] });
        break;
      }
      case 'chronistin': {
        const n = T.npcs.chronistin;
        const text = boss ? n.boss : n.byZone[floorDef(g.progress.maxFloor).zone];
        const ask: DialogOption = { label: n.ask, keep: true, action: () => this.ui.dialog.say(n.lore[this.lore++ % n.lore.length]) };
        const open = undelivered(g.progress).length;
        const give: DialogOption = {
          label: n.give(open),
          action: () => {
            const r = deliverPages(g);
            const thanks = g.progress.delivered.length >= PAGE_COUNT ? n.thanksAll : n.thanks;
            this.ui.dialog.show({ name: n.name, title: n.title, text: r.pages.length ? thanks : n.byZone[floorDef(g.progress.maxFloor).zone], options: [ask, bye] });
          },
        };
        this.ui.dialog.show({ name: n.name, title: n.title, text, options: open ? [give, ask, bye] : [ask, bye] });
        break;
      }
    }
  }

  private stay(): DialogOption {
    return { label: T.lift.stay, action: () => {} };
  }
}
