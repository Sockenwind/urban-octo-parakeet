import { RUNES, RUNE_BY_ID, RUNE_DROPS, type RuneId, type RuneSkill } from '../data/runes';
import { floorDef } from '../data/floors';
import { skillUnlocked } from '../data/skills';
import { CLASSES } from '../data/classes';
import type { Enemy, Hero, WorldObject } from './entities';
import type { Game } from './game';

// Glutrunen: finding them (rune book) and choosing the active one per skill. Effects: game/runeEffects.ts.

export const hasRune = (h: Hero, id: RuneId): boolean => h.runes[RUNE_BY_ID[id].skill] === id;

/** A rune of the hero's class not found yet (and not lying on the ground): first for skills already learned. */
export function pickNewRune(g: Game): RuneId | null {
  const h = g.hero;
  const lying = new Set(g.objects.filter((o) => o.kind === 'rune' && !o.active).map((o) => o.rune));
  const bar = CLASSES[h.cls].bar;
  const open = RUNES.filter((r) => bar.includes(r.skill) && !h.runesFound.includes(r.id) && !lying.has(r.id));
  if (!open.length) return null;
  const usable = open.filter((r) => skillUnlocked(r.skill, h.level));
  return g.rng.rune.pick(usable.length ? usable : open).id;
}

/** Put a rune into the rune book; it becomes active if its skill has none yet. */
export function addRune(g: Game, id: RuneId): void {
  const h = g.hero;
  if (h.runesFound.includes(id)) return;
  h.runesFound.push(id);
  const skill = RUNE_BY_ID[id].skill;
  const active = !h.runes[skill];
  if (active) h.runes[skill] = id;
  g.bus.emit('runeFound', { rune: id, active });
}

/** Reward of a task: straight into the rune book. */
export function grantRune(g: Game): RuneId | null {
  const id = pickNewRune(g);
  if (id) addRune(g, id);
  return id;
}

/** A rune on the ground where an elite or the pit warden fell. */
export function dropRune(g: Game, x: number, y: number): void {
  const rune = pickNewRune(g);
  if (!rune) return;
  g.objects.push({ id: g.newId(), kind: 'rune', x, y, radius: 0.4, active: false, arena: false, t: 0, rune });
  g.bus.emit('runeDrop', { x, y });
}

export function takeRune(g: Game, o: WorldObject): void {
  if (o.active || !o.rune) return;
  o.active = true;
  addRune(g, o.rune);
}

/** Elites and the pit warden: the boss and the first elite of every zone always leave a rune, other elites sometimes. */
export function runeOnKill(g: Game, e: Enemy): void {
  if (g.inHub || (!e.elite && !e.boss)) return;
  // the victory screen follows right away: the warden's rune goes straight into the book
  if (e.boss) return void grantRune(g);
  const zone = floorDef(g.floor).zone;
  const p = g.progress;
  if (!p.runeZones.includes(zone)) {
    p.runeZones.push(zone);
    return dropRune(g, e.x, e.y);
  }
  if (g.rng.rune.chance(RUNE_DROPS.eliteChance)) dropRune(g, e.x, e.y);
}

/** Choose the active rune of a skill (null: none). Only found runes. */
export function setRune(g: Game, skill: RuneSkill, id: RuneId | null): boolean {
  const h = g.hero;
  if (id && (RUNE_BY_ID[id].skill !== skill || !h.runesFound.includes(id))) return false;
  if (id) h.runes[skill] = id;
  else delete h.runes[skill];
  g.bus.emit('runeSet', { skill, rune: id });
  return true;
}

const COLLECT_R = 1.3;

/** Runes are picked up by walking over them (they lie where an elite fell, right next to the knight). */
export function collectRunes(g: Game): void {
  const h = g.hero;
  for (const o of g.objects) if (o.kind === 'rune' && !o.active && Math.hypot(o.x - h.x, o.y - h.y) < COLLECT_R) takeRune(g, o);
}
