import { floorDef, waypointsUpTo } from '../data/floors';
import type { NpcId } from '../data/hub';
import { LETTER_PAGES, actPages, pageAct } from '../data/pages';
import type { Act } from '../data/floors';
import { deliverPages, undelivered } from '../game/journal';
import { acceptQuest, currentQuest, questComplete, turnInQuest } from '../game/quests';
import { resetTalents } from '../game/talents';
import { shaftsOpen, startShaftRun } from '../game/shafts';
import { shaftDepth, shaftMods } from '../data/shafts';
import { respecCost, spentPoints } from '../data/talents';
import type { Game } from '../game/game';
import { T } from '../i18n/de';
import type { DialogOption } from '../ui/dialog';
import type { Ui } from '../ui/ui';

export interface Traveler {
  /** Fade out, run `go` in the dark, fade in (plays the lift sound). */
  travel(text: string, go: () => void): void;
  /** The leaderboard of the Glutschächte over the game; `back` when it closes. */
  showBoard(back: () => void): void;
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
    // after the broken crown the shafts below the throne: every trip a new run from their first floor
    const shafts = shaftsOpen(g);
    const floors = waypointsUpTo(g.progress.maxFloor)
      .reverse()
      .map((n): DialogOption => ({ label: T.lift.floor(n, T.zones[floorDef(n).zone]), action: () => this.host.travel(T.descend, () => g.useWaypoint(n)) }));
    if (shafts) {
      // the acts' floors move one step back, so that every answer keeps its number key
      opts.push({ label: T.shafts.start, action: () => this.host.travel(T.descend, () => startShaftRun(g)) });
      opts.push({ label: T.shafts.board, action: () => this.host.showBoard(() => this.hubLift(g)) });
      const back = { label: T.shafts.back, keep: true, action: () => this.hubLift(g) };
      opts.push({ label: T.shafts.acts, keep: true, action: () => this.ui.dialog.show({ name: T.lift.name, text: T.lift.hubText, options: [...floors, back] }) });
    } else opts.push(...floors);
    opts.push(this.stay());
    this.ui.dialog.show({ name: T.lift.name, text: shafts ? T.shafts.hubText : T.lift.hubText, options: opts });
  }

  /** Lift at the end of a floor: deeper, or up to the settlement. */
  private mineLift(g: Game): void {
    const opts: DialogOption[] = [];
    const next = g.floor + 1;
    if (next <= g.lastFloor || g.inShaft) opts.push({ label: T.lift.deeper(next), action: () => this.host.travel(T.descend, () => g.startFloor(next)) });
    opts.push({ label: T.lift.up, action: () => this.host.travel(T.ascend, () => g.startHub('lift')) });
    opts.push(this.stay());
    const below = g.inShaft ? shaftMods(g.seed, g.progress.shaft.run, shaftDepth(next)).map((m) => `${T.shafts.mods[m].name} (${T.shafts.mods[m].text})`) : [];
    this.ui.dialog.show({ name: T.lift.name, text: below.length ? T.shafts.below(below.join(', ')) : T.lift.mineText, options: opts });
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
    // every other talk after an act's boss fell, the settlers speak of it (the latest boss)
    const p = g.progress;
    const last = !p.bossKilled || k % 2 ? null : p.kingKilled ? 'king' : p.saintKilled ? 'saint' : 'boss';
    const obj = g.objects.find((o) => o.npc === id);
    const at = obj ? { x: obj.x, y: obj.y } : { x: g.hero.x, y: g.hero.y };
    const bye: DialogOption = { label: T.farewell, action: () => {} };
    switch (id) {
      case 'hedda':
      case 'oswin': {
        const n = T.npcs[id];
        let text: string = last ? n[last] : n.lines[k % n.lines.length];
        if (id === 'hedda' && !this.heddaReadLetter && g.progress.delivered.some((p) => LETTER_PAGES.includes(p))) {
          this.heddaReadLetter = true;
          text = T.npcs.hedda.letter;
        }
        const opts: DialogOption[] = [{ label: n.trade, action: () => this.ui.openShop(id, at) }];
        if (id === 'oswin') opts.push({ label: T.craft.lamp.open, action: () => this.ui.openLamp(at) });
        this.ui.dialog.show({ name: n.name, title: n.title, text, options: [...opts, bye] });
        break;
      }
      case 'brann': {
        const n = T.npcs.brann;
        const forge: DialogOption = { label: T.craft.forge.open, action: () => this.ui.openForge(at) };
        this.ui.dialog.show({ name: n.name, title: n.title, text: last ? n[last] : n.lines[k % n.lines.length], options: [forge, bye] });
        break;
      }
      case 'chronistin':
        // after the king she speaks of what became of his crown
        this.chronicler(g, last === 'king' && p.ending ? T.npcs.chronistin[p.ending] : last ? T.npcs.chronistin[last] : undefined);
        break;
    }
  }

  /**
   * The Chronicler: hands out the task chain, takes finished tasks and journal pages.
   * Rebuilt after every answer, so the options always match the state.
   */
  private chronicler(g: Game, text?: string): void {
    const n = T.npcs.chronistin;
    const Q = T.quests;
    const p = g.progress;
    const q = currentQuest(p);
    const qt = q ? Q.texts[q.id] : null;
    const opts: DialogOption[] = [];
    if (q && qt && questComplete(p))
      opts.push({
        label: Q.turnIn(qt.name),
        action: () => {
          turnInQuest(g);
          this.chronicler(g, qt.done);
        },
      });
    const open = undelivered(p).length;
    if (open)
      opts.push({
        label: n.give(open),
        action: () => {
          const batch = undelivered(p);
          deliverPages(g);
          this.chronicler(g, thanksFor(p.delivered, batch));
        },
      });
    if (q && qt && !p.quest.accepted)
      opts.push({
        label: Q.ask,
        action: () =>
          this.ui.dialog.show({
            name: n.name,
            title: qt.name,
            text: qt.offer,
            options: [
              {
                label: Q.accept,
                action: () => {
                  acceptQuest(g);
                  this.chronicler(g, questComplete(p) ? undefined : Q.acceptedLine);
                },
              },
              { label: Q.later, action: () => this.chronicler(g) },
            ],
          }),
      });
    opts.push({ label: n.ask, keep: true, action: () => this.ui.dialog.say(n.lore[this.lore++ % n.lore.length]) });
    if (spentPoints(g.hero.talents) > 0) {
      const H = T.heroBook;
      const cost = respecCost(g.hero.level);
      opts.push({
        label: H.resetOffer(cost),
        action: () =>
          this.ui.dialog.show({
            name: n.name,
            title: n.title,
            text: H.resetConfirm,
            options: [
              { label: H.resetYes, action: () => (resetTalents(g) ? this.ui.toggleHeroBook(true, 'talents') : this.chronicler(g)) },
              { label: H.resetNo, action: () => this.chronicler(g) },
            ],
          }),
      });
    }
    opts.push({ label: T.farewell, action: () => {} });
    const fallback = q && qt && p.quest.accepted && !questComplete(p) ? Q.pendingLine(qt.goal) : n.byZone[floorDef(p.maxFloor).zone];
    this.ui.dialog.show({ name: n.name, title: n.title, text: text ?? fallback, options: opts });
  }

  private stay(): DialogOption {
    return { label: T.lift.stay, action: () => {} };
  }
}

/** The Chronicler's words for a batch of pages: whose pages they are, and whether an act's set is complete. */
function thanksFor(delivered: number[], batch: number[]): string {
  const n = T.npcs.chronistin;
  const complete = (act: Act) => delivered.filter((id) => pageAct(id) === act).length >= actPages(act).length;
  const has = (act: Act) => batch.some((id) => pageAct(id) === act);
  if (has(3) && complete(3)) return n.thanksAll3;
  if (has(2) && complete(2)) return n.thanksAll2;
  if (has(1) && complete(1)) return n.thanksAll;
  return has(3) ? n.thanks3 : has(2) ? n.thanks2 : n.thanks;
}
