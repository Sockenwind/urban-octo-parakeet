import { Rng, mixSeed } from '../core/rng';
import type { Vec2 } from '../core/math';
import { packLeader, packMembers, type EnemyTypeId, type PackTemplateId } from '../data/enemies';
import type { FloorDef } from '../data/floors';
import { BLOCK, FLOOR, TileMap, WALL, bfsDistances } from './tilemap';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Room extends Rect {
  id: number;
  cx: number;
  cy: number;
  cave: boolean;
}

export type DecorKind = 'beam' | 'crystal' | 'barrel' | 'crate' | 'rail' | 'bones' | 'candles' | 'rubble';

export interface Decor {
  kind: DecorKind;
  x: number;
  y: number;
  rot: number;
  s: number;
  v: number;
}

export interface PackSpawn {
  x: number;
  y: number;
  template: PackTemplateId;
  members: EnemyTypeId[];
  elite: EnemyTypeId | null;
  dist: number;
}

export interface FloorLayout {
  seed: number;
  index: number;
  map: TileMap;
  rooms: Room[];
  start: Vec2;
  startRoom: number;
  exit: Vec2 | null;
  braziers: Vec2[];
  packs: PackSpawn[];
  chests: Vec2[];
  decor: Decor[];
  arena: Room | null;
  arenaBraziers: Vec2[];
  bossSpawn: Vec2 | null;
  /** BFS step distance from the start tile (before props were placed). */
  dist: Int32Array;
}

const MIN_LEAF = 11;

function splitBsp(rng: Rng, r: Rect, out: Rect[], depth = 0): void {
  const canH = r.h >= MIN_LEAF * 2;
  const canV = r.w >= MIN_LEAF * 2;
  const big = r.w > 22 || r.h > 22;
  if ((!canH && !canV) || (!big && depth > 2 && rng.chance(0.25))) {
    out.push(r);
    return;
  }
  let vertical: boolean;
  if (canH && canV) vertical = r.w > r.h ? true : r.h > r.w ? false : rng.chance(0.5);
  else vertical = canV;
  if (vertical) {
    const cut = rng.int(MIN_LEAF, r.w - MIN_LEAF);
    splitBsp(rng, { x: r.x, y: r.y, w: cut, h: r.h }, out, depth + 1);
    splitBsp(rng, { x: r.x + cut, y: r.y, w: r.w - cut, h: r.h }, out, depth + 1);
  } else {
    const cut = rng.int(MIN_LEAF, r.h - MIN_LEAF);
    splitBsp(rng, { x: r.x, y: r.y, w: r.w, h: cut }, out, depth + 1);
    splitBsp(rng, { x: r.x, y: r.y + cut, w: r.w, h: r.h - cut }, out, depth + 1);
  }
}

function carveRect(map: TileMap, r: Rect, roomMask: Int16Array, id: number): void {
  for (let y = r.y; y < r.y + r.h; y++)
    for (let x = r.x; x < r.x + r.w; x++) {
      if (x <= 0 || y <= 0 || x >= map.w - 1 || y >= map.h - 1) continue;
      map.set(x, y, FLOOR);
      roomMask[map.idx(x, y)] = id;
    }
}

/** Cellular-automaton cave inside a leaf; keeps the largest component. */
function carveCave(rng: Rng, map: TileMap, leaf: Rect, roomMask: Int16Array, id: number): Room | null {
  const x0 = leaf.x + 1;
  const y0 = leaf.y + 1;
  const w = leaf.w - 2;
  const h = leaf.h - 2;
  let g = new Uint8Array(w * h);
  for (let i = 0; i < g.length; i++) g[i] = rng.chance(0.44) ? 1 : 0;
  // border of the cave area is solid
  const solid = (x: number, y: number, a: Uint8Array) => (x < 0 || y < 0 || x >= w || y >= h ? 1 : a[y * w + x]);
  for (let it = 0; it < 5; it++) {
    const n = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let c = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) c += solid(x + dx, y + dy, g);
        n[y * w + x] = c >= 5 || (it < 2 && c <= 1) ? 1 : 0;
      }
    g = n;
  }
  // largest open component
  const comp = new Int32Array(w * h).fill(-1);
  let bestId = -1;
  let bestSize = 0;
  let cid = 0;
  for (let i = 0; i < g.length; i++) {
    if (g[i] || comp[i] >= 0) continue;
    const stack = [i];
    comp[i] = cid;
    let size = 0;
    while (stack.length) {
      const c = stack.pop()!;
      size++;
      const cx = c % w;
      const cy = (c - cx) / w;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        if (g[j] || comp[j] >= 0) continue;
        comp[j] = cid;
        stack.push(j);
      }
    }
    if (size > bestSize) {
      bestSize = size;
      bestId = cid;
    }
    cid++;
  }
  if (bestSize < 25) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const lcx = w / 2;
  const lcy = h / 2;
  let cx = 0;
  let cy = 0;
  let cd = Infinity;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (comp[y * w + x] !== bestId) continue;
      map.set(x0 + x, y0 + y, FLOOR);
      roomMask[map.idx(x0 + x, y0 + y)] = id;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
      const d = (x - lcx) ** 2 + (y - lcy) ** 2;
      if (d < cd) {
        cd = d;
        cx = x;
        cy = y;
      }
    }
  return { id, x: x0 + minX, y: y0 + minY, w: maxX - minX + 1, h: maxY - minY + 1, cx: x0 + cx, cy: y0 + cy, cave: true };
}

interface CorridorLeg {
  tiles: Vec2[];
  horizontal: boolean;
}

function carveCorridor(map: TileMap, a: Vec2, b: Vec2, width: number, hFirst: boolean, corridorMask: Uint8Array): CorridorLeg[] {
  const legs: CorridorLeg[] = [];
  const off0 = -Math.floor((width - 1) / 2);
  const carveAt = (x: number, y: number, horizontal: boolean) => {
    for (let k = 0; k < width; k++) {
      const tx = horizontal ? x : x + off0 + k;
      const ty = horizontal ? y + off0 + k : y;
      if (tx <= 0 || ty <= 0 || tx >= map.w - 1 || ty >= map.h - 1) continue;
      if (map.get(tx, ty) === WALL) corridorMask[map.idx(tx, ty)] = 1;
      map.set(tx, ty, FLOOR);
    }
  };
  const corner = hFirst ? { x: b.x, y: a.y } : { x: a.x, y: b.y };
  const segs: [Vec2, Vec2, boolean][] = hFirst
    ? [
        [a, corner, true],
        [corner, b, false],
      ]
    : [
        [a, corner, false],
        [corner, b, true],
      ];
  for (const [p, q, horizontal] of segs) {
    const tiles: Vec2[] = [];
    if (horizontal) {
      const s = Math.sign(q.x - p.x) || 1;
      for (let x = p.x; x !== q.x + s; x += s) {
        carveAt(x, p.y, true);
        tiles.push({ x, y: p.y });
      }
    } else {
      const s = Math.sign(q.y - p.y) || 1;
      for (let y = p.y; y !== q.y + s; y += s) {
        carveAt(p.x, y, false);
        tiles.push({ x: p.x, y });
      }
    }
    legs.push({ tiles, horizontal });
  }
  return legs;
}

function clear3x3(map: TileMap, x: number, y: number): boolean {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (map.get(x + dx, y + dy) !== FLOOR) return false;
  return true;
}

function orthWalls(map: TileMap, x: number, y: number): number {
  let n = 0;
  if (map.get(x + 1, y) === WALL) n++;
  if (map.get(x - 1, y) === WALL) n++;
  if (map.get(x, y + 1) === WALL) n++;
  if (map.get(x, y - 1) === WALL) n++;
  return n;
}

function wall8(map: TileMap, x: number, y: number): number {
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && map.get(x + dx, y + dy) === WALL) n++;
  return n;
}

export function generateFloor(seed: number, def: FloorDef): FloorLayout {
  const rng = new Rng(mixSeed(seed, 'floor', def.index));
  const N = def.size;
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
    if (leaf.w >= 12 && leaf.h >= 12 && rng.chance(0.24)) {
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
    const w = rng.pick([2, 2, 3]);
    legs.push(
      ...carveCorridor(map, { x: rooms[i].cx, y: rooms[i].cy }, { x: rooms[j].cx, y: rooms[j].cy }, w, rng.chance(0.5), corridorMask),
    );
  }

  if (arena) {
    carveRect(map, arena, roomMask, -2);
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

  const decor = placeDecor(rng, map, roomMask, corridorMask, legs, startTile);

  return {
    seed,
    index: def.index,
    map,
    rooms,
    start,
    startRoom: startRoom.id,
    exit,
    braziers,
    packs,
    chests,
    decor,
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

function placeDecor(rng: Rng, map: TileMap, roomMask: Int16Array, corridorMask: Uint8Array, legs: CorridorLeg[], startTile: Vec2): Decor[] {
  const out: Decor[] = [];
  const N = map.w;
  const near = (kind: DecorKind, x: number, y: number, r: number) =>
    out.some((d) => d.kind === kind && Math.hypot(d.x - x, d.y - y) < r);
  const nearStart = (x: number, y: number) => Math.hypot(x - startTile.x - 0.5, y - startTile.y - 0.5) < 2.2;

  // rails along some corridor legs
  for (const leg of legs) {
    if (leg.tiles.length < 5 || !rng.chance(0.45)) continue;
    for (const t of leg.tiles) {
      const i = map.idx(t.x, t.y);
      if (!corridorMask[i] || roomMask[i] >= 0 || map.t[i] !== FLOOR) continue;
      out.push({ kind: 'rail', x: t.x + 0.5, y: t.y + 0.5, rot: leg.horizontal ? Math.PI / 2 : 0, s: 1, v: 0 });
    }
  }

  const dirs: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (let y = 1; y < N - 1; y++)
    for (let x = 1; x < N - 1; x++) {
      if (map.get(x, y) !== FLOOR) continue;
      const cx = x + 0.5;
      const cy = y + 0.5;
      if (nearStart(cx, cy)) continue;
      const inRoom = roomMask[map.idx(x, y)] >= 0;
      const ow = orthWalls(map, x, y);
      const w8 = wall8(map, x, y);

      // support beams on straight wall runs
      for (const [dx, dy] of dirs) {
        if (map.get(x + dx, y + dy) !== WALL) continue;
        const px = -dy;
        const py = dx;
        const straight =
          map.get(x + px, y + py) === FLOOR &&
          map.get(x - px, y - py) === FLOOR &&
          map.get(x + px + dx, y + py + dy) === WALL &&
          map.get(x - px + dx, y - py + dy) === WALL;
        if (straight && rng.chance(0.2) && !near('beam', cx, cy, 4.2)) {
          out.push({ kind: 'beam', x: cx + dx * 0.42, y: cy + dy * 0.42, rot: Math.atan2(-dx, -dy), s: 1, v: rng.int(0, 2) });
        }
      }

      if (w8 >= 3 && ow >= 1 && rng.chance(0.22) && !near('crystal', cx, cy, 2.5)) {
        let ax = 0;
        let ay = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && map.get(x + dx, y + dy) === WALL) {
            ax += dx;
            ay += dy;
          }
        const l = Math.hypot(ax, ay) || 1;
        out.push({ kind: 'crystal', x: cx + (ax / l) * 0.28, y: cy + (ay / l) * 0.28, rot: rng.range(0, Math.PI * 2), s: rng.range(0.7, 1.25), v: rng.int(0, 3) });
        continue;
      }
      if (ow === 3 && rng.chance(0.6)) {
        out.push({ kind: 'bones', x: cx, y: cy, rot: rng.range(0, Math.PI * 2), s: rng.range(0.8, 1.1), v: rng.int(0, 2) });
        continue;
      }
      if (inRoom && ow >= 1 && rng.chance(0.045)) {
        const [dx, dy] = dirs.find(([dx, dy]) => map.get(x + dx, y + dy) === WALL)!;
        const kind: DecorKind = rng.chance(0.5) ? 'barrel' : 'crate';
        out.push({ kind, x: cx + dx * 0.22, y: cy + dy * 0.22, rot: rng.range(0, Math.PI * 2), s: rng.range(0.85, 1.1), v: rng.int(0, 2) });
        continue;
      }
      if (inRoom && ow >= 1 && rng.chance(0.022) && !near('candles', cx, cy, 6)) {
        const [dx, dy] = dirs.find(([dx, dy]) => map.get(x + dx, y + dy) === WALL)!;
        out.push({ kind: 'candles', x: cx + dx * 0.3, y: cy + dy * 0.3, rot: rng.range(0, Math.PI * 2), s: 1, v: rng.int(2, 4) });
        continue;
      }
      if (rng.chance(roomMask[map.idx(x, y)] >= 0 ? 0.018 : 0.03)) {
        out.push({ kind: 'rubble', x: cx + rng.range(-0.3, 0.3), y: cy + rng.range(-0.3, 0.3), rot: rng.range(0, Math.PI * 2), s: rng.range(0.6, 1.2), v: rng.int(0, 3) });
      }
    }
  return out;
}
