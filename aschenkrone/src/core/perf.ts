/** Tiny start-up profiler: `mark('textures')` … `report()` (printed with ?debug=1). */
const marks: [string, number][] = [];
let last = typeof performance !== 'undefined' ? performance.now() : 0;

export function mark(label: string): void {
  const now = performance.now();
  marks.push([label, now - last]);
  last = now;
}

export function report(): string {
  return marks.map(([l, t]) => `${l} ${t.toFixed(0)} ms`).join(' · ');
}
