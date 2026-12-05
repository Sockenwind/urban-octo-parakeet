declare const process: { argv: string[] };
// Judder probe: walks the hero with a held mouse (same rules as the controller) through the fixed-step loop
// at a given refresh rate and measures how evenly the camera and the hero move on screen.
// Run: npm run judder [-- --hz 144 --jitter 2 --floor 0 --secs 12 --trace]
import { lerp } from '../../src/core/math';
import { Game } from '../../src/game/game';
import { CameraRig } from '../../src/render/cameraRig';
import * as THREE from 'three';

const arg = (k: string, d: number) => {
  const i = process.argv.indexOf('--' + k);
  return i >= 0 ? Number(process.argv[i + 1]) : d;
};
const HZ = arg('hz', 60);
const JIT = arg('jitter', 0) / 1000;
const FLOOR = arg('floor', 0);
const SECS = arg('secs', 12);
const TRACE = process.argv.includes('--trace');
const W = 1280;
const H = 800;
const STEP = 1 / 60;

const g = new Game(7);
if (FLOOR) g.startFloor(FLOOR);
else g.startHub('lift');
g.god = true;
const cam = new CameraRig(new THREE.PerspectiveCamera(35, W / H, 1, 120));
cam.snap(g.hero.x, g.hero.y);

let acc = 0;
let t = 0;
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
interface Row {
  t: number;
  dt: number;
  steps: number;
  hx: number;
  hy: number;
  cx: number;
  cy: number;
  repaths: number;
  moving: boolean;
}
const rows: Row[] = [];
let repaths = 0;
const stepMs: number[] = [];
let a = -0.6;
while (t < SECS) {
  const dt = Math.max(0.002, 1 / HZ + rnd() * JIT);
  t += dt;
  acc += dt;
  let steps = 0;
  while (acc >= STEP && steps < 5) {
    const pg = g.hero.pathGoal;
    const s0 = performance.now();
    g.step(STEP);
    stepMs.push(performance.now() - s0);
    if (g.hero.pathGoal && (!pg || pg.x !== g.hero.pathGoal.x || pg.y !== g.hero.pathGoal.y)) repaths++;
    acc -= STEP;
    steps++;
  }
  const alpha = acc / STEP;
  // held mouse slowly circling around the screen centre (as in a real walk through the village)
  a += dt * 0.6;
  const mx = W / 2 + Math.cos(a) * 300;
  const my = H / 2 + Math.sin(a) * 220;
  const gp = cam.screenToGround(mx, my, W, H);
  if (gp && (g.intent.kind === 'move' || g.intent.kind === 'none')) g.setIntent({ kind: 'move', x: gp.x, y: gp.y });
  const h = g.hero;
  const hx = lerp(h.px, h.x, alpha);
  const hy = lerp(h.py, h.y, alpha);
  cam.update(dt, hx, hy);
  rows.push({ t, dt, steps, hx, hy, cx: cam.target.x, cy: cam.target.z, repaths, moving: h.moving });
}

// screen-space smoothness: the camera's speed should change gently; "jerks" are sudden changes
const sp: number[] = [];
const hsp: number[] = [];
const jerks: { t: number; d: number }[] = [];
for (let i = 2; i < rows.length; i++) {
  const r = rows[i];
  const p = rows[i - 1];
  const q = rows[i - 2];
  const cv = Math.hypot(r.cx - p.cx, r.cy - p.cy) / r.dt;
  const cv0 = Math.hypot(p.cx - q.cx, p.cy - q.cy) / p.dt;
  // hero relative to the camera = movement on screen
  const rx = r.hx - r.cx - (p.hx - p.cx);
  const ry = r.hy - r.cy - (p.hy - p.cy);
  hsp.push(Math.hypot(rx, ry) / r.dt);
  sp.push(cv);
  const d = Math.abs(cv - cv0);
  if (d > 0.6) jerks.push({ t: r.t, d });
  if (TRACE && i % 3 === 0) console.log(r.t.toFixed(3), 'steps', r.steps, 'cam', cv.toFixed(2), 'hero-on-screen', (Math.hypot(rx, ry) / r.dt).toFixed(2), 'repaths', r.repaths, r.moving ? '' : 'STOP');
}
const q = (v: number[], p: number) => [...v].sort((x, y) => x - y)[Math.floor(p * (v.length - 1))];
const dCam = sp.slice(1).map((v, i) => Math.abs(v - sp[i]));
console.log(`hz ${HZ} jitter ${JIT * 1000} ms floor ${FLOOR}: ${rows.length} frames, repaths ${repaths}, stops ${rows.filter((r) => !r.moving).length}`);
console.log(`camera speed p50 ${q(sp, 0.5).toFixed(2)} p95 ${q(sp, 0.95).toFixed(2)} · frame-to-frame change p50 ${q(dCam, 0.5).toFixed(3)} p95 ${q(dCam, 0.95).toFixed(3)} max ${Math.max(...dCam).toFixed(3)}`);
const moveSpeed = g.hero.stats.moveSpeed;
const hs: number[] = [];
for (let i = 1; i < rows.length; i++) if (rows[i].moving && rows[i - 1].moving) hs.push(Math.hypot(rows[i].hx - rows[i - 1].hx, rows[i].hy - rows[i - 1].hy) / rows[i].dt / moveSpeed);
const flips = rows.filter((r, i) => i > 0 && r.moving !== rows[i - 1].moving).length;
console.log(`hero speed / moveSpeed p5 ${q(hs, 0.05).toFixed(2)} p50 ${q(hs, 0.5).toFixed(2)} p95 ${q(hs, 0.95).toFixed(2)} · walk/stand flips ${flips}`);
console.log(`sim step ms p50 ${q(stepMs, 0.5).toFixed(3)} p99 ${q(stepMs, 0.99).toFixed(3)} max ${Math.max(...stepMs.slice(30)).toFixed(3)}`);
console.log(`hero on screen p50 ${q(hsp, 0.5).toFixed(2)} p95 ${q(hsp, 0.95).toFixed(2)} max ${Math.max(...hsp).toFixed(2)} · jerks (>0.6 u/s per frame) ${jerks.length}`);
