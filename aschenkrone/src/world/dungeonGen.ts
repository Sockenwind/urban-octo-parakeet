import { Rng, mixSeed } from '../core/rng';
import type { Vec2 } from '../core/math';
import { packLeader, packMembers } from '../data/packs';
import { ZONES, type FloorDef } from '../data/floors';
import { BLOCK, FLOOR, TileMap, WALL, bfsDistances } from './tilemap';
import { carveCave, carveCorridor, carveRect, clear3x3, orthWalls, splitBsp, wall8, type CorridorLeg } from './carve';
import { placeDecor } from './decor';
import { assignThemes, placePillars, themeCentrepieces } from './rooms';
import { findPageSpot } from './pageSpot';
import { carveCathedralRoom, cathedralDecor, placeCathedralBlocks } from './cathedral';
import { carveBlob, carveCoreChamber, carveTunnel, meltEdges } from './core';
import { coreDecor } from './coreDecor';

export type { Decor, DecorKind, FloorLayout, PackSpawn, Rect, Room } from './layout';
import type { Decor, FloorLayout, PackSpawn, Rect, Room } from './layout';

export function generateFloor(seed: number, def: FloorDef): FloorLayout {
  const rng = new Rng(mixSeed(seed, 'floor', def.index));
  const N = def.size;
  const style = ZONES[def.zone].style;
  const cathedral = style === 'cathedral';
  const core = style === 'core';
  const map = new TileMap(N, N);
  const corridorMask = new Uint8Array(N * N);
  const roomMask = new Int16Array(N * N).fill(-1);

  let region: Rect = { x: 1, y: 1, w: N - 2, h: N - 2 };
  let arena: Room | null = null;
  if (def.boss) {
    const aw = 20;
    const ah = 17;
    const ax = Math.floor((N - aw) / 2) + rng.int(-8, 8);
    const ay = N - ah - 2;
    arena = { id: -2, x: ax, y: ay, w: aw, h: ah, cx: ax + Math.floor(aw / 2), cy: ay + Math.floor(ah / 2), cave: false };
    region = { x: 1, y: 1, w: N - 2, h: ay - 4 };
  }

  const leaves: Rect[] = [];
  splitBsp(rng, region, leaves);

  const rooms: Room[] = [];
  for (const leaf of leaves) {
    const id = rooms.length;
    if (cathedral) {
      rooms.push(carveCathedralRoom(rng, map, leaf, roomMask, id));
      continue;
    }
    if (core) {
      rooms.push(carveCoreChamber(rng, map, leaf, roomMask, id));
      continue;
    }
    if (leaf.w >= 12 && leaf.h >= 12 && rng.chance(ZONES[def.zone].caves)) {
      const cave = carveCave(rng, map, leaf, roomMask, id);
      if (cave) {
        rooms.push(cave);
        continue;
      }
    }
    const rw = rng.int(6, Math.min(14, leaf.w - 2));
    const rh = rng.int(6, Math.min(14, leaf.h - 2));
    const rx = leaf.x + rng.int(1, Math.max(1, leaf.w - rw - 1));
    const ry = leaf.y + rng.int(1, Math.max(1, leaf.h - rh - 1));
    const room: Room = { id, x: rx, y: ry, w: rw, h: rh, cx: rx + Math.floor(rw / 2), cy: ry + Math.floor(rh / 2), cave: false };
    carveRect(map, room, roomMask, id);
    rooms.push(room);
  }

  // Connect rooms: Prim's MST over centres plus a few loops.
  const legs: CorridorLeg[] = [];
  const connected = new Set<number>([0]);
  const edges: [number, number][] = [];
  while (connected.size < rooms.length) {
    let best: [number, number] | null = null;
    let bd = Infinity;
    for (const i of connected)
      for (let j = 0; j < rooms.length; j++) {
        if (connected.has(j)) continue;
        const d = Math.abs(rooms[i].cx - rooms[j].cx) + Math.abs(rooms[i].cy - rooms[j].cy);
        if (d < bd) {
          bd = d;
          best = [i, j];
        }
      }
    if (!best) break;
    edges.push(best);
    connected.add(best[1]);
  }
  const extra = Math.max(1, Math.round(rooms.length / 6));
  for (let k = 0; k < extra * 4 && edges.length < rooms.length - 1 + extra; k++) {
    const i = rng.int(0, rooms.length - 1);
    let j = -1;
    let bd = Infinity;
    for (let m = 0; m < rooms.length; m++) {
      if (m === i || edges.some((e) => (e[0] === i && e[1] === m) || (e[0] === m && e[1] === i))) continue;
      const d = Math.abs(rooms[i].cx - rooms[m].cx) + Math.abs(rooms[i].cy - rooms[m].cy);
      if (d < bd) {
        bd = d;
        j = m;
      }
    }
    if (j >= 0 && bd < N * 0.6) edges.push([i, j]);
  }
  for (const [i, j] of edges) {
    const a = { x: rooms[i].cx, y: rooms[i].cy };
    const b = { x: rooms[j].cx, y: rooms[j].cy };
    if (core) {
      legs.push(...carveTunnel(rng, map, a, b, corridorMask));
      continue;
    }
    // the cathedral's arcades are always three wide
    const w = cathedral ? 3 : rng.pick([2, 2, 3]);
    legs.push(...carveCorridor(map, a, b, w, rng.chance(0.5), corridorMask));
  }

  if (arena) {
    // the core's throne hall is a melted round hollow, the others are halls with straight walls
    if (core) carveBlob(rng, map, arena.x + arena.w / 2, arena.y + arena.h / 2, arena.w / 2 + 0.5, arena.h / 2 + 0.5, roomMask, -2);
    else carveRect(map, arena, roomMask, -2);
    // connect arena top centre to the closest room
    let best = 0;
    let bd = Infinity;
    for (const r of rooms) {
      const d = Math.abs(r.cx - arena.cx) + Math.abs(r.cy - arena.y);
      if (d < bd) {
        bd = d;
        best = r.id;
      }
    }
    legs.push(...carveCorridor(map, { x: arena.cx, y: arena.y + 1 }, { x: rooms[best].cx, y: rooms[best].cy }, 3, false, corridorMask));
  }

  if (core) meltEdges(map);

  // solid border
  for (let i = 0; i < N; i++) {
    map.set(i, 0, WALL);
    map.set(i, N - 1, WALL);
    map.set(0, i, WALL);
    map.set(N - 1, i, WALL);
  }

  // remove lone wall pillars (looks noisy in caves)
  for (let y = 1; y < N - 1; y++)
    for (let x = 1; x < N - 1; x++) if (map.get(x, y) === WALL && orthWalls(map, x, y) === 0 && wall8(map, x, y) === 0) map.set(x, y, FLOOR);

  // connectivity: keep only what is 4-connected to the first room
  const seedRoom = rooms[0];
  const reach = bfsDistances(map, seedRoom.cx, seedRoom.cy);
  for (let i = 0; i < map.t.length; i++) if (map.t[i] === FLOOR && reach[i] < 0) map.t[i] = WALL;

  // ---- start & exit
  let startRoom: Room;
  if (arena) {
    const dArena = bfsDistances(map, arena.cx, arena.cy);
    startRoom = pickFarthestRoom(rooms, dArena, map);
  } else {
    const d0 = bfsDistances(map, seedRoom.cx, seedRoom.cy);
    startRoom = pickFarthestRoom(rooms, d0, map);
  }
  const startTile = centreTile(map, startRoom);
  const dist = bfsDistances(map, startTile.x, startTile.y);
  const start = { x: startTile.x + 0.5, y: startTile.y + 0.5 };

  let exit: Vec2 | null = null;
  if (!arena) {
    let best = -1;
    let bx = 0;
    let by = 0;
    for (let y = 1; y < N - 1; y++)
      for (let x = 1; x < N - 1; x++) {
        const i = map.idx(x, y);
        if (dist[i] <= best || roomMask[i] === startRoom.id) continue;
        if (!clear3x3(map, x, y)) continue;
        best = dist[i];
        bx = x;
        by = y;
      }
    map.set(bx, by, BLOCK);
    exit = { x: bx + 0.5, y: by + 0.5 };
  }

  // ---- room themes (own random stream, so furnishing never shifts the layout rules above)
  const trng = new Rng(mixSeed(seed, 'rooms', def.index));
  const themes = assignThemes(trng, def, rooms, startRoom.id);
  const solid: Decor[] = [];
  const avoid = exit ? [start, exit] : [start];
  const pillars = cathedral ? placeCathedralBlocks(map, rooms, themes, roomMask, avoid, solid) : placePillars(map, rooms, themes, roomMask, avoid);

  // ---- braziers
  const braziers: Vec2[] = [];
  {
    // start brazier: 2–3 tiles from the start, open area
    let placed = false;
    const opts: Vec2[] = [];
    for (let y = startTile.y - 3; y <= startTile.y + 3; y++)
      for (let x = startTile.x - 3; x <= startTile.x + 3; x++) {
        const d = Math.max(Math.abs(x - startTile.x), Math.abs(y - startTile.y));
        if (d < 2) continue;
        if (clear3x3(map, x, y)) opts.push({ x, y });
      }
    if (opts.length) {
      const p = rng.pick(opts);
      map.set(p.x, p.y, BLOCK);
      braziers.push({ x: p.x + 0.5, y: p.y + 0.5 });
      placed = true;
    }
    if (!placed) braziers.push({ x: start.x + 0.01, y: start.y + 0.01 });

    const want = rng.int(def.braziers[0], def.braziers[1]);
    const cands: Vec2[] = [];
    for (const r of rooms) {
      if (r.id === startRoom.id) continue;
      const c = centreTile(map, r);
      if (clear3x3(map, c.x, c.y)) cands.push({ x: c.x, y: c.y });
    }
    while (braziers.length < want && cands.length) {
      let bi = -1;
      let bd = -1;
      for (let i = 0; i < cands.length; i++) {
        let md = Infinity;
        for (const b of braziers) md = Math.min(md, Math.hypot(cands[i].x + 0.5 - b.x, cands[i].y + 0.5 - b.y));
        if (exit) md = Math.min(md, Math.hypot(cands[i].x + 0.5 - exit.x, cands[i].y + 0.5 - exit.y) + 6);
        if (md > bd) {
          bd = md;
          bi = i;
        }
      }
      if (bi < 0 || bd < 13) break;
      const c = cands.splice(bi, 1)[0];
      if (!clear3x3(map, c.x, c.y)) continue;
      map.set(c.x, c.y, BLOCK);
      braziers.push({ x: c.x + 0.5, y: c.y + 0.5 });
    }
  }

  // ---- arena props
  const arenaBraziers: Vec2[] = [];
  let bossSpawn: Vec2 | null = null;
  if (arena) {
    const inset = 4;
    const pts = [
      { x: arena.x + inset, y: arena.y + inset },
      { x: arena.x + arena.w - 1 - inset, y: arena.y + inset },
      { x: arena.x + inset, y: arena.y + arena.h - 1 - inset },
      { x: arena.x + arena.w - 1 - inset, y: arena.y + arena.h - 1 - inset },
    ];
    for (const p of pts) {
      if (core) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) map.set(p.x + dx, p.y + dy, FLOOR);
      map.set(p.x, p.y, BLOCK);
      arenaBraziers.push({ x: p.x + 0.5, y: p.y + 0.5 });
    }
    bossSpawn = { x: arena.cx + 0.5, y: arena.cy + 2.5 };
  }

  // ---- packs
  const walkable = map.countWalkable();
  const nPacks = Math.round(walkable / def.packEvery);
  const packCands: { x: number; y: number; d: number }[] = [];
  for (let y = 1; y < N - 1; y++)
    for (let x = 1; x < N - 1; x++) {
      const i = map.idx(x, y);
      if (map.t[i] !== FLOOR || dist[i] < 14 || roomMask[i] === startRoom.id || roomMask[i] === -2) continue;
      if (!clear3x3(map, x, y)) continue;
      packCands.push({ x, y, d: dist[i] });
    }
  rng.shuffle(packCands);
  const packs: PackSpawn[] = [];
  for (const c of packCands) {
    if (packs.length >= nPacks) break;
    const px = c.x + 0.5;
    const py = c.y + 0.5;
    if (packs.some((p) => Math.hypot(p.x - px, p.y - py) < 7)) continue;
    if (braziers.some((b) => Math.hypot(b.x - px, b.y - py) < 4.5)) continue;
    if (exit && Math.hypot(exit.x - px, exit.y - py) < 4) continue;
    const template = rng.weighted(def.packs, (p) => p.weight).id;
    packs.push({ x: px, y: py, template, members: packMembers(template, rng), elite: null, dist: c.d });
  }
  {
    const byDist = [...packs].sort((a, b) => b.dist - a.dist);
    const pool = byDist.slice(0, Math.max(def.elites, Math.ceil(byDist.length * 0.6)));
    rng.shuffle(pool);
    for (let i = 0; i < Math.min(def.elites, pool.length); i++) pool[i].elite = packLeader(pool[i].template);
  }

  // ---- chests
  const chests: Vec2[] = [];
  {
    const want = rng.int(def.chests[0], def.chests[1]);
    const cands: Vec2[] = [];
    for (let y = 1; y < N - 1; y++)
      for (let x = 1; x < N - 1; x++) {
        const i = map.idx(x, y);
        if (map.t[i] !== FLOOR || roomMask[i] < 0 || roomMask[i] === startRoom.id || dist[i] < 10) continue;
        if (orthWalls(map, x, y) !== 2 || wall8(map, x, y) < 4) continue;
        // the two open neighbours must be perpendicular and the inner diagonal open,
        // so a chest in this corner never disconnects anything
        const ox = map.get(x + 1, y) === FLOOR ? 1 : map.get(x - 1, y) === FLOOR ? -1 : 0;
        const oy = map.get(x, y + 1) === FLOOR ? 1 : map.get(x, y - 1) === FLOOR ? -1 : 0;
        if (!ox || !oy || map.get(x + ox, y + oy) !== FLOOR) continue;
        let ok = true;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) if (map.get(x + dx, y + dy) === BLOCK) ok = false;
        if (ok) cands.push({ x, y });
      }
    rng.shuffle(cands);
    for (const c of cands) {
      if (chests.length >= want) break;
      if (chests.some((h) => Math.hypot(h.x - c.x - 0.5, h.y - c.y - 0.5) < 15)) continue;
      map.set(c.x, c.y, BLOCK);
      chests.push({ x: c.x + 0.5, y: c.y + 0.5 });
    }
  }

  const page = findPageSpot(seed, def.index, map, roomMask, dist, [start, ...braziers, ...chests, ...(exit ? [exit] : [])]);
  const decor: Decor[] = solid;
  themeCentrepieces(trng, map, rooms, themes, roomMask, decor);
  if (cathedral) cathedralDecor(trng, map, rooms, themes, roomMask, corridorMask, startTile, decor);
  else if (core) coreDecor(trng, map, rooms, themes, roomMask, startTile, [start, ...braziers, ...chests, ...packs, ...arenaBraziers, ...(exit ? [exit] : []), ...(page ? [page] : []), ...(bossSpawn ? [bossSpawn] : [])], decor);
  else decor.push(...placeDecor(trng, map, roomMask, corridorMask, legs, startTile, themes, def.zone, decor));
  if (page) for (let i = decor.length - 1; i >= 0; i--) if (decor[i].kind !== 'rail' && decor[i].kind !== 'beam' && Math.hypot(decor[i].x - page.x, decor[i].y - page.y) < 0.9) decor.splice(i, 1);

  return {
    seed,
    index: def.index,
    zone: def.zone,
    map,
    rooms,
    start,
    startRoom: startRoom.id,
    exit,
    braziers,
    packs,
    chests,
    decor,
    themes,
    pillars,
    page,
    arena,
    arenaBraziers,
    bossSpawn,
    dist,
  };
}

function centreTile(map: TileMap, r: Room): Vec2 {
  if (map.get(r.cx, r.cy) === FLOOR) return { x: r.cx, y: r.cy };
  let best = { x: r.cx, y: r.cy };
  let bd = Infinity;
  for (let y = r.y; y < r.y + r.h; y++)
    for (let x = r.x; x < r.x + r.w; x++) {
      if (map.get(x, y) !== FLOOR) continue;
      const d = (x - r.cx) ** 2 + (y - r.cy) ** 2;
      if (d < bd) {
        bd = d;
        best = { x, y };
      }
    }
  return best;
}

function pickFarthestRoom(rooms: Room[], d: Int32Array, map: TileMap): Room {
  let best = rooms[0];
  let bd = -1;
  for (const pass of [false, true]) {
    for (const r of rooms) {
      if (!pass && r.cave) continue;
      const c = centreTile(map, r);
      const v = d[map.idx(c.x, c.y)];
      if (v > bd) {
        bd = v;
        best = r;
      }
    }
    if (bd >= 0) break;
  }
  return best;
}
