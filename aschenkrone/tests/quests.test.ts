import { describe, expect, it } from 'vitest';
import { QUESTS } from '../src/data/quests';
import { Game } from '../src/game/game';
import { deliverPages } from '../src/game/journal';
import { acceptQuest, chroniclerHasNews, currentQuest, questComplete, questProgress, turnInQuest } from '../src/game/quests';
import { makeSave, parseSave } from '../src/game/save';
import { T } from '../src/i18n/de';

const death = (g: Game, type: 'aschling' | 'kerzenmoench', elite = false) =>
  g.bus.emit('death', { enemyId: 1, type, x: 0, y: 0, elite, fx: 'ash' });

/** Hand in the current task (it must be done) and accept the next one. */
function next(g: Game): void {
  expect(turnInQuest(g)).not.toBeNull();
  acceptQuest(g);
}

describe('the Chronicler’s tasks', () => {
  it('every task has texts', () => {
    for (const q of QUESTS) expect(T.quests.texts[q.id].name.length).toBeGreaterThan(3);
  });

  it('runs through the chain in order with rewards', () => {
    const g = new Game(11);
    g.startHub();
    const events: string[] = [];
    g.bus.on('questReady', (e) => events.push('ready:' + e.id));
    g.bus.on('questDone', (e) => events.push('done:' + e.id));
    expect(chroniclerHasNews(g.progress)).toBe(true);
    expect(turnInQuest(g)).toBeNull();

    // 1: reach floor 2
    acceptQuest(g);
    expect(chroniclerHasNews(g.progress)).toBe(false);
    g.startFloor(1);
    expect(questComplete(g.progress)).toBe(false);
    g.startFloor(2);
    expect(events).toEqual(['ready:ersteSchicht']);
    const shards = g.hero.shards;
    const r = turnInQuest(g)!;
    expect(r.shards).toBe(20);
    expect(g.hero.shards).toBe(shards + 20);
    expect(currentQuest(g.progress)?.id).toBe('verloreneWorte');

    // 2: two pages handed in (pages handed in before count too)
    g.progress.pages = [0];
    deliverPages(g);
    acceptQuest(g);
    expect(questProgress(g.progress)).toEqual({ n: 1, target: 2 });
    g.progress.pages.push(1);
    deliverPages(g);
    expect(questComplete(g.progress)).toBe(true);
    next(g);

    // 3: candle monks after accepting – other enemies don't count
    death(g, 'aschling');
    for (let i = 0; i < 11; i++) death(g, 'kerzenmoench');
    expect(questProgress(g.progress)).toEqual({ n: 11, target: 12 });
    death(g, 'kerzenmoench');
    expect(questComplete(g.progress)).toBe(true);
    death(g, 'kerzenmoench');
    expect(g.progress.quest.count).toBe(12);
    const items = g.hero.inventory.filter(Boolean).length;
    const r3 = turnInQuest(g)!;
    expect(r3.item?.rarity).toBe('rare');
    expect(g.hero.inventory.filter(Boolean).length).toBe(items + 1);
    acceptQuest(g);

    // 4: floor 5 – already reached counts at once
    g.progress.maxFloor = 5;
    g.startFloor(5);
    next(g);

    // 5: elites
    for (let i = 0; i < 4; i++) death(g, 'aschling', true);
    next(g);

    // 6: the pit warden
    expect(questComplete(g.progress)).toBe(false);
    g.progress.bossKilled = true;
    g.bus.emit('victory', { act: 1 });
    expect(events.at(-1)).toBe('ready:grubenvogt');
    next(g);

    // act 2 – 7: floor 8 (floor 7 opens with the pit warden's death, so it must not count)
    expect(currentQuest(g.progress)?.id).toBe('dieTreppe');
    g.progress.maxFloor = 7;
    expect(questComplete(g.progress)).toBe(false);
    g.startFloor(8);
    next(g);

    // 8, 9: glass angels and bell carriers
    for (let i = 0; i < 15; i++) g.bus.emit('death', { enemyId: 1, type: 'glasengel', x: 0, y: 0, elite: false, fx: 'sparks' });
    next(g);
    for (let i = 0; i < 5; i++) g.bus.emit('death', { enemyId: 1, type: 'glockentraeger', x: 0, y: 0, elite: false, fx: 'ash' });
    expect(questProgress(g.progress)).toEqual({ n: 5, target: 6 });
    g.bus.emit('death', { enemyId: 1, type: 'glockentraeger', x: 0, y: 0, elite: false, fx: 'ash' });
    next(g);

    // 10: the choir
    g.startFloor(11);
    next(g);

    // 11: the wax saint – the pit warden's victory does not count
    expect(currentQuest(g.progress)?.id).toBe('wachsheilige');
    expect(questComplete(g.progress)).toBe(false);
    g.progress.saintKilled = true;
    g.bus.emit('victory', { act: 2 });
    expect(events.at(-1)).toBe('ready:wachsheilige');
    next(g);

    // act 3 – 12: floor 14 (floor 13 opens with the saint's death)
    expect(currentQuest(g.progress)?.id).toBe('schwarzesGlas');
    g.progress.maxFloor = 13;
    expect(questComplete(g.progress)).toBe(false);
    g.startFloor(14);
    next(g);

    // 13, 14: void walkers and fallen bearers
    for (let i = 0; i < 12; i++) g.bus.emit('death', { enemyId: 1, type: 'leerenwandler', x: 0, y: 0, elite: false, fx: 'shadow' });
    next(g);
    for (let i = 0; i < 6; i++) g.bus.emit('death', { enemyId: 1, type: 'gefallener', x: 0, y: 0, elite: false, fx: 'ash' });
    next(g);

    // 15: the heart
    g.startFloor(15);
    next(g);

    // 16: the Extinguished – the saint's victory does not count
    expect(currentQuest(g.progress)?.id).toBe('erloschener');
    expect(questComplete(g.progress)).toBe(false);
    g.progress.kingKilled = true;
    g.bus.emit('victory', { act: 3 });
    expect(events.at(-1)).toBe('ready:erloschener');
    expect(turnInQuest(g)).not.toBeNull();
    expect(currentQuest(g.progress)).toBeNull();
    expect(chroniclerHasNews(g.progress)).toBe(false);
    expect(events.filter((e) => e.startsWith('done:')).length).toBe(QUESTS.length);
  });

  it('nothing counts before the task is accepted', () => {
    const g = new Game(2);
    g.progress.quest.index = 2;
    for (let i = 0; i < 20; i++) death(g, 'kerzenmoench');
    expect(g.progress.quest.count).toBe(0);
    acceptQuest(g);
    expect(questProgress(g.progress).n).toBe(0);
  });

  it('keeps the task state in the save and repairs broken data', () => {
    const g = new Game(4);
    g.progress.quest = { index: 2, accepted: true, count: 7, ready: false };
    const raw = JSON.parse(JSON.stringify(makeSave(g)));
    expect(parseSave(raw)!.progress.quest).toEqual({ index: 2, accepted: true, count: 7, ready: false });
    raw.progress.quest = { index: 99, accepted: 'ja', count: -3 };
    expect(parseSave(raw)!.progress.quest).toEqual({ index: 0, accepted: false, count: 0, ready: false });
    raw.progress.quest = { index: QUESTS.length, accepted: true, count: 5 };
    expect(parseSave(raw)!.progress.quest).toEqual({ index: QUESTS.length, accepted: false, count: 0, ready: false });
  });
});
