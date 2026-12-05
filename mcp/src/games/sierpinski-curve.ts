/*
 * run_game_logic actions + saved-position reader for the Sierpinski Curve.
 * Real core: sierpinski-curve-core.js (global SierpinskiCurveCore), copied to
 * src/generated/cores/ at build time. An eight-symbol word of length 4^d gives
 * approximation d: 4^d pieces on a 2^d x 2^d grid; only the limit fills it.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";
type P = { x: number; y: number };
type G = { size: number; step: number; absMax: number; side: number; x0: number; y0: number; startStep: number };
type S = G & { maxDepth: number; depth: number; probe: P; cursor: number; seen: number[] };
type C0 = {
  geometry(n: number): G; combineWord(d: number): string; vertices(d: number, g: G): P[];
  start(o?: { size?: number }): S; next(s: S): S; cellAt(s: S, p: P): { col: number; row: number };
  stepIndex(s: S): number; result(s: S): string | null; describe(s: S): string;
};
const core = (): C0 => (cores as unknown as Record<string, { SierpinskiCurveCore: C0 }>)["sierpinski-curve"].SierpinskiCurveCore;
const SIZE = 64, CAP = 8;   // page canvas -> maxDepth 5; CAP bounds core word-building
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const whole = (v: number, l: string, lo: number, hi: number) => {
  if (!Number.isFinite(v) || !Number.isInteger(v) || v < lo || v > hi) throw new Error(`${l} must be a whole number ${lo}..${hi}, got ${v}`);
  return v;
};
/* Symbol frequencies in the word; analysis, not construction. */
const tally = (w: string) => { const t: Record<string, number> = {}; for (const c of w) t[c] = (t[c] || 0) + 1; return t; };
export function actions(): GameActions {
  return {
    word: {
      describe: "Build the eight-symbol instruction word and polygonal chain for approximation d (1..maxDepth). The word has 4^d symbols -> 4^d straight pieces on a 2^d x 2^d grid; only the limit fills the square. Vertices are sampled to keep the answer small.",
      args: '{ "depth": 3 }',
      run: (args) => {
        const C = core(), g = C.geometry(SIZE), d = whole(num(args, "depth"), "depth", 1, g.absMax);
        const w = C.combineWord(d), pts = C.vertices(d, g), side = Math.pow(2, d);
        return { depth: d, maxDepth: g.absMax, wordLength: w.length, word: w, symbolCounts: tally(w), pieces: w.length, grid: { side, cells: side * side }, vertexCount: pts.length, firstVertices: pts.slice(0, 6), lastVertex: pts[pts.length - 1], note: `Approximation ${d} has ${w.length} pieces on a ${side}x${side} grid; only the limit fills the square.` };
      },
    },
    counts: {
      describe: "Piece and grid-cell counts for every approximation from 1 to maxDepth, from the core's word and vertices at each level. 4^d pieces equal the 4^d cells of the 2^d x 2^d grid; no finite level visits them all.",
      args: '{}',
      run: () => {
        const C = core(), g = C.geometry(SIZE);
        const levels = Array.from({ length: g.absMax }, (_, i) => {
          const d = i + 1, w = C.combineWord(d), pts = C.vertices(d, g), side = Math.pow(2, d);
          return { depth: d, wordLength: w.length, pieces: w.length, vertices: pts.length, grid: { side, cells: side * side } };
        });
        return { maxDepth: g.absMax, levels, note: "Each level multiplies the pieces by four and doubles the grid in each direction." };
      },
    },
    clickCycle: {
      describe: "Walk the applet's click cycle from a fresh start: each click raises the approximation and halves the step until the step reaches 1, then depth returns to 1 and the cycle repeats. After maxDepth clicks every level has been seen (result 'done').",
      args: '{ "clicks": 5 }',
      run: (args) => {
        const C = core(), g = C.geometry(SIZE), clicks = whole(num(args, "clicks", g.absMax), "clicks", 1, 12);
        let s = C.start({ size: SIZE });
        const steps: Json[] = [{ click: 0, depth: s.depth, step: s.step, seen: s.seen.slice(), done: C.result(s) === "done" }];
        for (let k = 1; k <= clicks; k++) { s = C.next(s); steps.push({ click: k, depth: s.depth, step: s.step, seen: s.seen.slice(), done: C.result(s) === "done" }); }
        return { clicks, maxDepth: g.absMax, returnsToStartAfter: g.absMax, steps, finalStatus: C.describe(s), note: "One click is the applet's Reset(): a deeper picture with a smaller step; the last click restarts the cycle." };
      },
    },
  };
}
/** What Track.state saved: geometry, level, probe, cursor and seen levels. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Sierpinski Curve state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("the saved Sierpinski Curve state must be an object");
  const n = (k: string): number => { const v = state[k]; if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`saved "${k}" must be a finite number`); return v; };
  const probe = state.probe, px = isPlain(probe) ? probe.x : undefined, py = isPlain(probe) ? probe.y : undefined;
  if (typeof px !== "number" || typeof py !== "number") throw new Error('saved "probe" must be a point {x, y}');
  const seen = state.seen;
  if (!Array.isArray(seen) || !seen.every((v) => Number.isFinite(v))) throw new Error('saved "seen" must be a list of levels');
  const C = core();
  // Clamp before any core call so a corrupt but valid state cannot hang the word builder.
  const maxDepth = clamp(Math.round(n("maxDepth")), 1, CAP), depth = clamp(Math.round(n("depth")), 1, maxDepth);
  const safe: S = { size: n("size"), maxDepth, absMax: n("absMax"), depth, step: n("step"), side: Math.max(1, n("side")), x0: n("x0"), y0: n("y0"), startStep: Math.max(1, n("startStep")), probe: { x: px, y: py }, cursor: clamp(n("cursor"), 0, 1), seen: seen.map(Number) };
  const w = C.combineWord(depth), cell = C.cellAt(safe, safe.probe), side = Math.pow(2, depth);
  return { stateVersion, depth, maxDepth, pieces: w.length, grid: { side, cells: side * side }, seen: safe.seen, seenCount: safe.seen.length, allLevelsSeen: C.result(safe) === "done", stepMarker: C.stepIndex(safe), probeCell: cell, status: C.describe(safe), note: "A demonstration with nothing to win: click for a deeper line, drag a probe. Each finite picture has 4^d pieces on a 2^d x 2^d grid; the curve fills the square only in the limit." };
}
