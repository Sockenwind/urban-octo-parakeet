import { sculptGeometry, type FigureId } from './figureSpecs';

/** Meshing worker: gets a figure id, sends back the attribute arrays of its geometry (moved, not copied). */
const scope = self as unknown as Worker;

export interface FigureResult {
  id: FigureId;
  attrs?: Record<string, { array: Float32Array | Uint16Array; itemSize: number; normalized: boolean }>;
  sphere?: [number, number, number, number];
  error?: string;
}

scope.onmessage = (e: MessageEvent<FigureId>) => {
  const id = e.data;
  try {
    const geo = sculptGeometry(id);
    const attrs: NonNullable<FigureResult['attrs']> = {};
    const transfer: ArrayBuffer[] = [];
    for (const [name, a] of Object.entries(geo.attributes)) {
      const array = a.array as Float32Array | Uint16Array;
      attrs[name] = { array, itemSize: a.itemSize, normalized: a.normalized };
      transfer.push(array.buffer as ArrayBuffer);
    }
    const s = geo.boundingSphere!;
    const msg: FigureResult = { id, attrs, sphere: [s.center.x, s.center.y, s.center.z, s.radius] };
    scope.postMessage(msg, transfer);
  } catch (err) {
    scope.postMessage({ id, error: String(err) } satisfies FigureResult);
  }
};
