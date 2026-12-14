// The local leaderboard of the Glutschächte (V12, KONZEPT 9.3): the deepest runs, at equal depth the fastest.
// Profile-wide like the achievements; the app keeps it in platform storage (app/leaderboardStore.ts).

export interface BoardEntry {
  /** `${seed}:${run}`: one entry per run, updated while it goes deeper */
  id: string;
  /** deepest shaft floor of the run and the seconds spent in the shafts until it was reached */
  depth: number;
  time: number;
  /** hero level on reaching it */
  level: number;
  /** when (ms since 1970) */
  date: number;
}

export const BOARD_SIZE = 10;

/** Deeper first, then faster, then earlier. */
export function boardOrder(a: BoardEntry, b: BoardEntry): number {
  return b.depth - a.depth || a.time - b.time || a.date - b.date;
}

export function runId(seed: number, run: number): string {
  return `${seed}:${run}`;
}

/** The board with this run's entry in place of its older one, ranked, the best `BOARD_SIZE` kept. */
export function recordRun(board: readonly BoardEntry[], e: BoardEntry): BoardEntry[] {
  return [...board.filter((x) => x.id !== e.id), e].sort(boardOrder).slice(0, BOARD_SIZE);
}

/** Rank (0-based) of a run on the board, or -1. */
export function rankOf(board: readonly BoardEntry[], id: string): number {
  return board.findIndex((e) => e.id === id);
}

const num = (v: unknown, min: number): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= min ? v : null);

/** A stored board; anything broken is dropped entry by entry. */
export function parseBoard(raw: unknown): BoardEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: BoardEntry[] = [];
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue;
    const o = r as Record<string, unknown>;
    const depth = num(o.depth, 1);
    const time = num(o.time, 0);
    const level = num(o.level, 1);
    const date = num(o.date, 0);
    if (typeof o.id !== 'string' || depth === null || time === null || level === null || date === null) continue;
    if (out.some((e) => e.id === o.id)) continue;
    out.push({ id: o.id, depth: Math.floor(depth), time, level: Math.floor(level), date });
  }
  return out.sort(boardOrder).slice(0, BOARD_SIZE);
}
