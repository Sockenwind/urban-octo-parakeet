import { describe, expect, it } from 'vitest';
import { buildFigure, holdFigures, releaseFigures } from '../src/art/figures';
import { SPECS, type FigureId } from '../src/art/figureSpecs';
import { decimate, surfaceNets } from '../src/art/mesher';
import { ball, slab } from '../src/art/sdf';

/** Every edge of a closed mesh is used by exactly two triangles, once in each direction. */
function openEdges(tris: number[]): number {
  const seen = new Map<string, number>();
  for (let t = 0; t < tris.length; t += 3)
    for (let k = 0; k < 3; k++) {
      const key = `${tris[t + k]},${tris[t + ((k + 1) % 3)]}`;
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
  let open = 0;
  for (const [key, n] of seen) {
    const [a, b] = key.split(',');
    if (n !== 1 || seen.get(`${b},${a}`) !== 1) open++;
  }
  return open;
}

describe('sculpted figures', () => {
  it('meshes a closed surface and simplifies it without opening it', () => {
    const f = (x: number, y: number, z: number) => Math.min(ball([0, 0, 0], 0.3)(x, y, z), slab([0.3, 0, 0], [0.2, 0.1, 0.15], 0.01)(x, y, z));
    const net = surfaceNets(f, [-0.5, -0.5, -0.5], [0.7, 0.5, 0.5], 0.03);
    expect(openEdges(net.tris)).toBe(0);
    const low = decimate(net.vp, net.tris, 0.004);
    expect(openEdges(low.tris)).toBe(0);
    expect(low.tris.length).toBeLessThan(net.tris.length * 0.5);
    // the flat box faces collapse, the surface stays where it was
    for (let i = 0; i < low.vp.length; i += 3) expect(Math.abs(f(low.vp[i], low.vp[i + 1], low.vp[i + 2]))).toBeLessThan(0.02);
  });

  // triangles per figure: what a crowd of them may cost (the old builds had 500–2500)
  const BUDGET: Partial<Record<FigureId, number>> = { hero: 6000, gefallener: 6500, salzgraeber: 4500, grubenvogt: 9500, brann: 4500, glockentraeger: 7000, wachsheilige: 10000, erloschener: 10000 };

  for (const id of Object.keys(SPECS) as FigureId[])
    it(`builds ${id} as one skinned mesh within the triangle budget`, () => {
      const rig = buildFigure(id);
      expect(rig.meshes).toHaveLength(1);
      const geo = rig.meshes[0].geometry;
      const n = geo.getAttribute('position').count;
      expect(n / 3).toBeLessThan(BUDGET[id] ?? 4000);
      expect(geo.getAttribute('skinIndex').count).toBe(n);
      expect(rig.joints.body).toBeDefined();
    });

  it('builds figures with their body during the hold where no workers run', async () => {
    holdFigures();
    const rig = buildFigure('oswin');
    expect(rig.meshes[0].geometry.getAttribute('position').count).toBeGreaterThan(0);
    await releaseFigures();
  });
});
